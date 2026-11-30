import "./support/env.ts"; // debe ir primero: fija JWT_SECRET y OTP_* antes de cargar el servidor
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import jwt from "jsonwebtoken";
import AuthUseCase, {
  normalizeIdentifier,
} from "../src/core/application/usecases/auth/auth_use-case.ts";
import { FieldTooLongError } from "../src/core/application/usecases/auth/authErrors.ts";
import type { IAuthRepo } from "../src/core/application/repositories/repos/auth_repo.ts";
import { User, type IUser } from "../src/core/models/user.ts";
import { registerUserController } from "../src/features/server/controllers/authController.ts";
import { OtpService } from "../src/features/external/services/otpService.ts";
import { JwtService } from "../src/features/external/services/tokenService.ts";

// Inicio de sesión / registro / OTP: los fallos que solo aparecían con usuarios
// reales (cuentas a medias, textos que no caben, proveedor de OTP inestable).

const UUID = "D522DD16-097D-49F9-B982-6C18D3A4D400";
const aUser = new User(UUID, "090019", "Ana", "Pérez", "López", "ana@ulv.edu.mx", new Date());

class FakeRepo implements Partial<IAuthRepo> {
  calls: string[] = [];
  roles: string[] | null = ["Member"];
  limits = { firstname: 15, surname: 25, lastname: 25, email: 50, userCode: 10 };
  lookedUp: string[] = [];
  existing = false;

  async login(input: string) {
    this.lookedUp.push(input);
    return { user: aUser as IUser, passwordHash: "h" };
  }
  async ensureMemberAccess() {
    this.calls.push("ensureMemberAccess");
    // una cuenta a medias queda reparada
    this.roles ??= ["Member"];
  }
  async getUserRoles() {
    this.calls.push("getUserRoles");
    return this.roles;
  }
  async getMemberType() { return null; }
  async getMemberGroupID() { return null; }
  async findByEmail(email: string) { this.lookedUp.push(email); return this.existing; }
  async findByCode(code: string) { this.lookedUp.push(code); return this.existing; }
  async getUserFieldLimits() { return this.limits; }
  async registerAccount() { this.calls.push("registerAccount"); }
  async registerMember() { this.calls.push("registerMember"); }
  async setUserRole() { this.calls.push("setUserRole"); }
  async setMemberTypeID() { this.calls.push("setMemberTypeID"); }
}

const useCase = (repo: FakeRepo) =>
  new AuthUseCase(
    repo as unknown as IAuthRepo,
    { hash: async (v: string) => `hash:${v}`, compare: async () => true },
    new JwtService(),
  );

describe("inicio de sesión", () => {
  it("una cuenta sin roles se repara ANTES de leer los roles (el token no lleva roles=null)", async () => {
    const repo = new FakeRepo();
    repo.roles = null;
    const token = await useCase(repo).login("090019", "x");
    assert.deepEqual(repo.calls.slice(0, 2), ["ensureMemberAccess", "getUserRoles"]);
    const claims = jwt.decode(token!) as { roles: string[] };
    assert.deepEqual(claims.roles, ["Member"]);
  });

  it("se ignoran espacios y caracteres invisibles al copiar/pegar", async () => {
    for (const pasted of [" 090019 ", "090019​", "﻿090019", "09 0019‎"]) {
      const repo = new FakeRepo();
      await useCase(repo).login(pasted, "x");
      assert.equal(repo.lookedUp[0], "090019", JSON.stringify(pasted));
    }
    assert.equal(normalizeIdentifier(" Juan@Ulv.edu.mx​ "), "Juan@Ulv.edu.mx");
  });

  it("/user/exists también normaliza", async () => {
    const repo = new FakeRepo();
    await useCase(repo).userExists("090019​", " a@b.co ");
    assert.deepEqual(repo.lookedUp, ["a@b.co", "090019"]);
  });
});

describe("registro", () => {
  const long = (field: keyof typeof aUser, value: string) =>
    new User(
      UUID, "090019",
      field === "firstname" ? value : "Ana",
      field === "surname" ? value : "Pérez",
      field === "lastname" ? value : "López",
      field === "email" ? value : "ana@ulv.edu.mx",
      new Date(),
    );

  it("crea usuario, rol y tipo en UNA sola operación (nunca por separado)", async () => {
    const repo = new FakeRepo();
    await useCase(repo).registerMember(aUser, "Passw0rd!", 2);
    assert.deepEqual(repo.calls, ["registerAccount"]);
  });

  for (const [field, tooLong, max] of [
    ["firstname", "x".repeat(16), 15],
    ["surname", "x".repeat(26), 25],
    ["lastname", "x".repeat(26), 25],
    ["email", `${"x".repeat(46)}@u.mx`, 50],
  ] as const) {
    it(`${field} más largo que la columna (${max}) se rechaza antes de tocar la base`, async () => {
      const repo = new FakeRepo();
      await assert.rejects(
        useCase(repo).registerMember(long(field, tooLong), "Passw0rd!", 2),
        (e: unknown) =>
          e instanceof FieldTooLongError && e.field === field && e.maxLength === max,
      );
      assert.deepEqual(repo.calls, []);
    });
  }

  it("usa las medidas REALES de la base (si se ampliaron, ya no rechaza)", async () => {
    const repo = new FakeRepo();
    repo.limits = { firstname: 50, surname: 80, lastname: 80, email: 254, userCode: 10 };
    await useCase(repo).registerMember(long("firstname", "Juan Francisco Javier"), "Passw0rd!", 2);
    assert.deepEqual(repo.calls, ["registerAccount"]);
  });

  it("el controlador responde 400 con el campo y la medida (no 500)", async () => {
    const repo = new FakeRepo();
    const uc = useCase(repo);
    const otp = { verifyReceipt: () => true } as unknown as OtpService;
    const handler = registerUserController(uc, otp);
    let status = 0;
    let body: unknown;
    const reply = {
      status(code: number) { status = code; return this; },
      send(payload: unknown) { body = payload; return this; },
    };
    await handler(
      {
        body: {
          user: {
            userUUID: UUID, userCode: "090019", firstname: "Juan Francisco Javier",
            surname: "Pérez", lastname: "", email: "juan@ulv.edu.mx",
            createdAt: new Date().toISOString(),
          },
          password: "Passw0rd!", typeID: 2, verificationToken: "t",
        },
        log: { error() {} },
      } as never,
      reply as never,
    );
    assert.equal(status, 400);
    assert.deepEqual(body, { error: "Field too long", field: "firstname", maxLength: 15 });
  });
});

describe("OTP: proveedor inestable", () => {
  const provider = {
    logins: 0, sends: 0, sendStatuses: [] as number[], loginDelay: 0,
    reset() { this.logins = 0; this.sends = 0; this.sendStatuses = []; this.loginDelay = 0; },
  };
  let server: Server;

  before(async () => {
    server = createServer(async (req, res) => {
      for await (const _ of req) { /* consume */ }
      if (req.url === "/api/v1/user/login") {
        provider.logins++;
        await new Promise((r) => setTimeout(r, provider.loginDelay));
        res.writeHead(200, { "content-type": "application/json" });
        return res.end(JSON.stringify({ token: `tok-${provider.logins}` }));
      }
      if (req.url === "/api/v1/otp_app") {
        provider.sends++;
        res.writeHead(provider.sendStatuses.shift() ?? 200);
        return res.end("{}");
      }
      res.writeHead(404); res.end();
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    process.env.OTP_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  after(() => server.close());

  it("reutiliza el token del proveedor: 20 envíos = 1 solo inicio de sesión", async () => {
    provider.reset();
    const otp = new OtpService();
    await Promise.all(Array.from({ length: 20 }, (_, i) => otp.send(`u${i}@ulv.edu.mx`)));
    assert.equal(provider.logins, 1);
    assert.equal(provider.sends, 20);
    await otp.send("otro@ulv.edu.mx");
    assert.equal(provider.logins, 1, "sigue usando el mismo token");
  });

  it("token vencido (401): inicia sesión de nuevo y reintenta una vez", async () => {
    provider.reset();
    const otp = new OtpService();
    await otp.send("a@ulv.edu.mx"); // token 1
    provider.sendStatuses = [401];
    await otp.send("b@ulv.edu.mx");
    assert.equal(provider.logins, 2);
    assert.equal(provider.sends, 3);
  });

  it("fallo pasajero del proveedor (503): reintenta y el código sale", async () => {
    provider.reset();
    provider.sendStatuses = [503];
    await new OtpService().send("a@ulv.edu.mx");
    assert.equal(provider.sends, 2);
  });

  it("rechazo definitivo (400): no reintenta", async () => {
    provider.reset();
    provider.sendStatuses = [400];
    await assert.rejects(new OtpService().send("a@ulv.edu.mx"), /400/);
    assert.equal(provider.sends, 1);
  });

  it("proveedor caído siempre (503, 503): falla tras dos intentos, no se queda colgado", async () => {
    provider.reset();
    provider.sendStatuses = [503, 503];
    await assert.rejects(new OtpService().send("a@ulv.edu.mx"), /503/);
    assert.equal(provider.sends, 2);
  });
});
