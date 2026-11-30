import "./support/env.ts"; // debe ir primero: fija JWT_SECRET antes de cargar el servidor
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import type {
  AdminRoleResult,
  IAdminRoleChange,
} from "../src/core/application/repositories/repos/adminRoles_repo.ts";
import { LastAdminError } from "../src/core/application/usecases/auth/authErrors.ts";
import { JwtService } from "../src/features/external/services/tokenService.ts";
import { deleteAccountController } from "../src/features/server/controllers/authController.ts";
import { buildServer } from "../src/features/server/fastifiy.ts";
import { MEMBER_UUID } from "./support/fakes.ts";

// UC-003. POST /admin/users/role y la comprobación del rol en cada petición.
// La base se sustituye por memoria.

describe("UC-003 · rol de administrador", () => {
  let server: FastifyInstance;
  let admin: string;
  let member: string;
  const state = {
    admin: true, // lo que dice la base sobre quien hace la petición
    down: false,
    result: "changed" as AdminRoleResult,
    changes: [] as IAdminRoleChange[],
    lookups: 0,
  };

  const bearer = (token?: string) => (token ? { authorization: `Bearer ${token}` } : {});
  const change = (payload: object, token?: string) =>
    server.inject({ method: "POST", url: "/admin/users/role", payload, headers: bearer(token) });
  const users = (token: string) =>
    server.inject({ method: "GET", url: "/admin/users", headers: bearer(token) });

  before(async () => {
    server = buildServer({
      adminRoles: {
        async isAdmin() {
          state.lookups++;
          if (state.down) throw new Error("database down: secret detail");
          return state.admin;
        },
        async changeRole(request) {
          if (state.down) throw new Error("database down: secret detail");
          state.changes.push(request);
          return state.result;
        },
      },
      admin: { users: { listAll: async () => [] } },
    });
    const sign = (roles: string[]) =>
      new JwtService().generate({
        user: { userUUID: MEMBER_UUID, userCode: "100000", email: "admin@example.test" },
        roles,
      });
    admin = await sign(["Admin", "Member"]);
    member = await sign(["Member"]);
  });

  after(async () => {
    await server.close();
  });

  beforeEach(() => {
    Object.assign(state, { admin: true, down: false, result: "changed", changes: [], lookups: 0 });
  });

  it("exige sesión y rol de administrador", async () => {
    assert.equal((await change({ userCode: "123456", admin: true })).statusCode, 401);
    assert.equal((await change({ userCode: "123456", admin: true }, member)).statusCode, 403);
    assert.deepEqual(state.changes, []);
    assert.equal(state.lookups, 0, "un token sin Admin no consulta la base");
  });

  it("a quien se le quitó el rol pierde el acceso aunque su token diga Admin", async () => {
    assert.equal((await users(admin)).statusCode, 200);

    state.admin = false;
    assert.equal((await users(admin)).statusCode, 403);
    assert.equal((await change({ userCode: "123456", admin: true }, admin)).statusCode, 403);
    assert.deepEqual(state.changes, []);
  });

  it("si no se puede comprobar el rol no se da por bueno", async () => {
    state.down = true;
    const response = await users(admin);
    assert.equal(response.statusCode, 500);
    assert.ok(!response.body.includes("secret detail"));
  });

  it("quien hace el cambio sale del token, no del cuerpo", async () => {
    const response = await change({ userCode: "123456", admin: false, actorUUID: "otro" }, admin);
    // El campo extra se descarta o se rechaza; nunca se usa.
    if (response.statusCode === 200) assert.equal(state.changes[0]!.actorUUID, MEMBER_UUID);
    else assert.deepEqual(state.changes, []);

    state.changes = [];
    const ok = await change({ userCode: "123456", admin: true }, admin);
    assert.equal(ok.statusCode, 200);
    assert.deepEqual(ok.json().data, { userCode: "123456", isAdmin: true });
    assert.deepEqual(state.changes, [{ actorUUID: MEMBER_UUID, userCode: "123456", grant: true }]);
  });

  it("traduce cada regla a su respuesta", async () => {
    const cases: [AdminRoleResult, number][] = [
      ["unchanged", 200],
      ["not-found", 404],
      ["actor-not-admin", 403],
      ["self", 409],
      ["last-admin", 409],
    ];
    for (const [result, status] of cases) {
      state.result = result;
      assert.equal((await change({ userCode: "123456", admin: false }, admin)).statusCode, status, result);
    }
  });

  it("rechaza datos incompletos", async () => {
    for (const payload of [{}, { userCode: "123456" }, { admin: true }, { userCode: "", admin: true }]) {
      assert.equal((await change(payload, admin)).statusCode, 400);
    }
    assert.deepEqual(state.changes, []);
  });

  it("no se puede eliminar la cuenta del único administrador", async () => {
    const replies: [number, unknown][] = [];
    const reply = {
      code: 0,
      status(code: number) { this.code = code; return this; },
      send(body: unknown) { replies.push([this.code, body]); return this; },
    };
    const handler = deleteAccountController(
      { deleteAccount: async () => { throw new LastAdminError(); } } as never,
      { verify: async () => ({ user: { email: "admin@example.test" } }) } as never,
    );
    await handler(
      { body: { email: "admin@example.test" }, headers: { authorization: "Bearer x" } } as never,
      reply as never,
    );
    assert.deepEqual(replies, [[409, { error: "Last administrator" }]]);
  });
});
