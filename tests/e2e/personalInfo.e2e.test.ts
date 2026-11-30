import "../support/env.ts"; // debe ir primero: fija JWT_SECRET antes de cargar el servidor
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import dotenv from "dotenv";
import sql from "mssql";
import { openTestPool } from "./support/testDatabase.ts";

// UC-502 · API → SQL Server (base de PRUEBA). Requiere el esquema ya cargado:
// crea su propio usuario y solo borra ese al terminar.
//
//   E2E_DB_NAME=SaludULV_Test npm run test:e2e

dotenv.config({ quiet: true });
const dbName = process.env.E2E_DB_NAME;

describe(
  "UC-502 · datos personales → SQL Server",
  { skip: dbName ? false : "Define E2E_DB_NAME (p. ej. SaludULV_Test)" },
  () => {
    const userUUID = randomUUID();
    const suffix = userUUID.slice(0, 8);
    let server: import("fastify").FastifyInstance;
    let pool: sql.ConnectionPool;
    let database: typeof import("../../src/features/external/mssql/config.ts").database;
    let token = "";

    const stored = async () =>
      (
        await pool.request().input("id", sql.UniqueIdentifier, userUUID).query(`
          SELECT Gender, CONVERT(CHAR(10), DateOfBirth, 23) AS DateOfBirth, Age
          FROM SaludULV.Members WHERE UserUUID = @id`)
      ).recordset;

    before(async () => {
      pool = await openTestPool(dbName!);
      process.env.DB_NAME = dbName; // antes de cargar el servidor
      const { buildServer } = await import("../../src/features/server/fastifiy.ts");
      ({ database } = await import("../../src/features/external/mssql/config.ts"));
      const { JwtService } = await import("../../src/features/external/services/tokenService.ts");

      await pool
        .request()
        .input("id", sql.UniqueIdentifier, userUUID)
        .input("code", sql.NVarChar, suffix)
        .input("email", sql.NVarChar, `${suffix}@example.test`)
        .query(`
          INSERT INTO SaludULV.Users (UserUUID, UserCode, Firstname, Email, PasswordHash, CreatedAt)
          VALUES (@id, @code, N'Prueba', @email, N'-', SYSUTCDATETIME())`);

      server = buildServer();
      token = await new JwtService().generate({
        user: { userUUID, userCode: suffix, email: `${suffix}@example.test` },
        roles: ["Member"],
      });
    });

    after(async () => {
      // Members se borra en cascada.
      await pool
        .request()
        .input("id", sql.UniqueIdentifier, userUUID)
        .query("DELETE FROM SaludULV.Users WHERE UserUUID = @id");
      await server?.close();
      await database?.shutdown();
      await pool.close();
    });

    const call = (method: "GET" | "PUT", payload?: object) =>
      server.inject({
        method,
        url: "/user/personal-info",
        headers: { authorization: `Bearer ${token}` },
        ...(payload ? { payload } : {}),
      });

    it("crea la fila de miembro si falta, la modifica y la devuelve igual", async () => {
      assert.deepEqual((await call("GET")).json().data, { gender: null, dateOfBirth: null, age: null });

      assert.equal((await call("PUT", { gender: "female", dateOfBirth: "2000-02-29" })).statusCode, 200);
      let rows = await stored();
      assert.equal(rows.length, 1);
      assert.equal(rows[0].Gender, "female");
      assert.equal(rows[0].DateOfBirth, "2000-02-29");
      assert.ok(rows[0].Age >= 26);

      assert.equal((await call("PUT", { gender: "male", dateOfBirth: "1990-01-01" })).statusCode, 200);
      rows = await stored();
      assert.equal(rows.length, 1);
      assert.equal(rows[0].Gender, "male");

      const data = (await call("GET")).json().data;
      assert.equal(data.gender, "male");
      assert.equal(data.dateOfBirth, "1990-01-01");
    });
  },
);
