import "../support/env.ts"; // debe ir primero: fija JWT_SECRET antes de cargar el servidor
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import dotenv from "dotenv";
import jwt from "jsonwebtoken";
import sql from "mssql";
import {
  assertTestDatabaseName,
  openTestPool,
  prepareTestDatabase,
} from "./support/testDatabase.ts";

// Registro e inicio de sesión contra SQL Server REAL (base de PRUEBA): lo que
// fallaba con varios usuarios a la vez, con cuentas a medias y con textos que no
// caben en las columnas. Es opcional y repetible en bases de distinta colación:
//
//   E2E_DB_NAME=SaludULV_Test npm run test:e2e
//   E2E_DB_NAME=SaludULV_Test_CS npm run test:e2e   (BD que distingue mayúsculas)
//
// (el nombre debe contener "Test"; nunca se usa la base del .env)

dotenv.config({ quiet: true });
const dbName = process.env.E2E_DB_NAME;
const skipReason = dbName
  ? false
  : "Define E2E_DB_NAME (p. ej. SaludULV_Test) para correr las pruebas contra SQL Server";

describe("registro e inicio de sesión · API → SQL Server", { skip: skipReason }, () => {
  let server: import("fastify").FastifyInstance;
  let baseUrl: string;
  let pool: sql.ConnectionPool;
  let otp: import("../../src/features/external/services/otpService.ts").OtpService;
  let hasher: import("../../src/features/external/services/hashService.ts").BcryptService;
  const tag = randomUUID().slice(0, 6).toUpperCase();
  const PASSWORD = "Passw0rd!";

  async function post(path: string, body: unknown, bearer?: string) {
    const response = await fetch(baseUrl + path, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
      },
      body: JSON.stringify(body),
    });
    let json: any = null;
    try { json = await response.json(); } catch { /* sin cuerpo */ }
    return { status: response.status, json };
  }

  type Account = { code: string; email: string; first?: string; sur?: string; last?: string };
  const register = (a: Account) =>
    post("/auth/register", {
      user: {
        userUUID: randomUUID().toUpperCase(), userCode: a.code,
        firstname: a.first ?? "Ana", surname: a.sur ?? "Pérez", lastname: a.last ?? "López",
        email: a.email, createdAt: new Date().toISOString(),
      },
      password: PASSWORD, typeID: 2,
      // Recibo de correo verificado, firmado con el mismo secreto que la API.
      verificationToken: otp.issueVerificationReceipt(a.email),
    });
  const login = (input: string) => post("/auth/login", { input, password: PASSWORD });
  const claims = (token: string) => jwt.decode(token) as any;
  const mail = (name: string) => `${name}.${tag}@ulv.edu.mx`.toLowerCase();

  before(async () => {
    const name = assertTestDatabaseName(dbName);
    process.env.DB_NAME = name;
    await prepareTestDatabase(name);
    pool = await openTestPool(name);

    ({ OtpService: otp } = {
      OtpService: new (await import("../../src/features/external/services/otpService.ts")).OtpService(),
    });
    hasher = new (await import("../../src/features/external/services/hashService.ts")).BcryptService();

    const { buildServer } = await import("../../src/features/server/fastifiy.ts");
    server = buildServer();
    await server.listen({ port: 0, host: "127.0.0.1" });
    baseUrl = `http://127.0.0.1:${(server.server.address() as AddressInfo).port}`;
  });

  after(async () => {
    if (pool?.connected) {
      await pool.request().query(
        `DELETE FROM SaludULV.Users WHERE Email LIKE '%.${tag.toLowerCase()}@ulv.edu.mx' OR UserCode LIKE '%${tag}%'`,
      );
      await pool.close();
    }
    await server?.close();
  });

  it("registro normal y login por correo y por matrícula", async () => {
    const code = `1${tag}`.slice(0, 6);
    assert.equal((await register({ code, email: mail("ok") })).status, 201);
    assert.equal((await login(mail("ok"))).status, 200);
    assert.equal((await login(code)).status, 200);
  });

  it("no distingue mayúsculas/minúsculas en correo ni matrícula (aunque la BD sí)", async () => {
    const code = `ab${tag}`.slice(0, 6);
    const email = `Case.${tag}@ulv.edu.mx`;
    assert.equal((await register({ code, email })).status, 201);
    for (const input of [email, email.toLowerCase(), email.toUpperCase(), code, code.toUpperCase()]) {
      assert.equal((await login(input)).status, 200, input);
    }
  });

  it("matrícula/correo pegados con espacios o caracteres invisibles", async () => {
    const code = `2${tag}`.slice(0, 6);
    await register({ code, email: mail("paste") });
    assert.equal((await login(` ${code}​`)).status, 200);
    assert.equal((await login(`﻿${mail("paste")} `)).status, 200);
  });

  it("30 inicios de sesión simultáneos: ninguno falla (antes fallaban ~25)", async () => {
    const codes: string[] = [];
    for (let i = 0; i < 6; i++) {
      const code = `C${i}${tag}`.slice(0, 7);
      codes.push(code);
      assert.equal((await register({ code, email: mail(`cc${i}`) })).status, 201);
    }
    const results = await Promise.all(
      Array.from({ length: 30 }, (_, i) => (i % 2 ? login(mail(`cc${i % 6}`)) : login(codes[i % 6]!))),
    );
    assert.deepEqual(results.map((r) => r.status).filter((s) => s !== 200), []);
  });

  it("peticiones mezcladas a la vez (login + exists + registro) sin errores 500", async () => {
    const batch = await Promise.all([
      ...Array.from({ length: 10 }, () => login(mail("cc0"))),
      ...Array.from({ length: 10 }, (_, i) =>
        post("/auth/user/exists", { userCode: "999999", email: mail(`nobody${i}`) })),
      ...Array.from({ length: 5 }, (_, i) =>
        register({ code: `M${i}${tag}`.slice(0, 7), email: mail(`mix${i}`) })),
    ]);
    assert.deepEqual(batch.map((r) => r.status).filter((s) => s >= 500), []);
    assert.equal(batch.filter((r) => r.status === 201).length, 5);
  });

  it("registro que falla a medias NO deja la cuenta a medias y se puede reintentar", async () => {
    const account = { code: `P${tag}`.slice(0, 6), email: mail("partial") };
    // La tabla de roles "desaparece" un instante: el alta falla en su segundo paso.
    await pool.request().query("EXEC sp_rename 'SaludULV.UserRoles', 'UserRoles_x'");
    let first;
    try {
      first = await register(account);
    } finally {
      await pool.request().query("EXEC sp_rename 'SaludULV.UserRoles_x', 'UserRoles'");
    }
    assert.equal(first.status, 500);

    const left = await pool.request().input("e", sql.NVarChar, account.email)
      .query("SELECT COUNT(*) AS n FROM SaludULV.Users WHERE Email = @e");
    assert.equal(left.recordset[0].n, 0, "la transacción deshizo el usuario");

    const retry = await register(account);
    assert.equal(retry.status, 201, "antes: 409 'ya existe' y login sin roles");
    const token = (await login(account.email)).json.token as string;
    assert.deepEqual(claims(token).roles, ["Member"]);
    assert.equal(claims(token).typeID, 2);
  });

  it("cuenta que YA quedó a medias (sin roles ni miembro) se repara al iniciar sesión", async () => {
    const id = randomUUID();
    await pool.request()
      .input("id", sql.UniqueIdentifier, id)
      .input("code", sql.NVarChar, `O${tag}`.slice(0, 7))
      .input("email", sql.NVarChar, mail("orphan"))
      .input("hash", sql.NVarChar, await hasher.hash(PASSWORD))
      .query(`INSERT INTO SaludULV.Users VALUES (@id, @code, N'A', N'B', N'C', @email, @hash, GETDATE())`);

    const first = await login(mail("orphan"));
    assert.equal(first.status, 200);
    assert.deepEqual(claims(first.json.token).roles, ["Member"]);

    const rows = await pool.request().input("id", sql.UniqueIdentifier, id).query(`
      SELECT (SELECT COUNT(*) FROM SaludULV.UserRoles WHERE UserUUID = @id) AS roles,
             (SELECT COUNT(*) FROM SaludULV.Members WHERE UserUUID = @id) AS members`);
    assert.deepEqual(rows.recordset[0], { roles: 1, members: 1 });

    // idempotente: otro inicio de sesión no duplica nada ni falla
    assert.equal((await login(mail("orphan"))).status, 200);
    const again = await pool.request().input("id", sql.UniqueIdentifier, id)
      .query("SELECT COUNT(*) AS n FROM SaludULV.UserRoles WHERE UserUUID = @id");
    assert.equal(again.recordset[0].n, 1);
  });

  it("la reparación nunca otorga Admin ni toca a quien ya tiene un rol", async () => {
    const id = randomUUID();
    await pool.request()
      .input("id", sql.UniqueIdentifier, id)
      .input("code", sql.NVarChar, `A${tag}`.slice(0, 7))
      .input("email", sql.NVarChar, mail("adminonly"))
      .input("hash", sql.NVarChar, await hasher.hash(PASSWORD))
      .query(`INSERT INTO SaludULV.Users VALUES (@id, @code, N'A', N'B', N'C', @email, @hash, GETDATE());
              INSERT INTO SaludULV.UserRoles (UserUUID, RoleID)
              SELECT @id, RoleID FROM SaludULV.Roles WHERE Name = N'Admin';`);
    const token = (await login(mail("adminonly"))).json.token as string;
    assert.deepEqual(claims(token).roles, ["Admin"], "no se le agrega Member");
  });

  it("nombre/apellido/correo que no caben: 400 con campo y medida (antes 500)", async () => {
    const cases: [Account, string, number][] = [
      [{ code: `L1${tag}`.slice(0, 7), email: mail("l1"), first: "Juan Francisco Javier" }, "firstname", 15],
      [{ code: `L2${tag}`.slice(0, 7), email: mail("l2"), sur: "x".repeat(26) }, "surname", 25],
      [{ code: `L3${tag}`.slice(0, 7), email: mail("l3"), last: "y".repeat(26) }, "lastname", 25],
      [{ code: `L4${tag}`.slice(0, 7), email: `${"e".repeat(40)}.${tag.toLowerCase()}@ulv.edu.mx` }, "email", 50],
    ];
    for (const [account, field, max] of cases) {
      const response = await register(account);
      assert.equal(response.status, 400, field);
      assert.deepEqual(response.json, { error: "Field too long", field, maxLength: max });
    }
    // y justo en el límite sí se registra
    assert.equal(
      (await register({ code: `L5${tag}`.slice(0, 7), email: mail("l5"), first: "x".repeat(15), sur: "y".repeat(25) })).status,
      201,
    );
  });

  it("segundo apellido vacío se guarda como texto vacío, no NULL", async () => {
    assert.equal((await register({ code: `E${tag}`.slice(0, 7), email: mail("nolast"), last: "" })).status, 201);
    const token = (await login(mail("nolast"))).json.token as string;
    assert.equal(claims(token).user.lastname, "");
  });

  it("acentos, ñ y apóstrofos viajan completos hasta el token", async () => {
    await register({ code: `U${tag}`.slice(0, 7), email: mail("unic"), first: "María José", sur: "Núñez", last: "O'Brien" });
    const user = claims((await login(mail("unic"))).json.token).user;
    assert.deepEqual([user.firstname, user.surname, user.lastname], ["María José", "Núñez", "O'Brien"]);
  });

  it("matrícula de hasta 10 caracteres alfanuméricos sigue aceptada por la API", async () => {
    const code = `12${tag}34`.slice(0, 10);
    assert.equal((await register({ code, email: mail("ten") })).status, 201);
    assert.equal((await login(code)).status, 200);
  });

  it("credenciales incorrectas siguen siendo 401 (no se confunden con errores del servidor)", async () => {
    const wrongPassword = await post("/auth/login", { input: mail("ok"), password: "otra-Clave1" });
    assert.equal(wrongPassword.status, 401);
    assert.equal((await login(`NOEXISTE${tag}`)).status, 401);
  });
});
