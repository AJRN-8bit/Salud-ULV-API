import "./support/env.ts"; // debe ir primero: fija JWT_SECRET antes de cargar el servidor
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import type { IUserSummaryRepo } from "../src/core/application/repositories/repos/userSummary_repo.ts";
import { GetAllUsersUseCase } from "../src/core/application/usecases/admin/getAllUsers.ts";
import type { IUserSummary } from "../src/core/models/userSummary.ts";
import { JwtService } from "../src/features/external/services/tokenService.ts";
import { buildServer } from "../src/features/server/fastifiy.ts";
import { MEMBER_UUID, stillAdmins } from "./support/fakes.ts";

// GET /admin/users (panel web). La base se sustituye por memoria.

const ana: IUserSummary = {
  userCode: "123456",
  firstname: "Ana",
  surname: "Prueba",
  lastname: "",
  gender: "female",
  dateOfBirth: "2000-05-17",
  age: 1, // guardada y ya vieja
  memberType: "Student",
  groupID: 5,
  groupName: "Escuela de prueba",
  registeredAt: "2026-01-10T12:00:00.000Z",
};

describe("GET /admin/users", () => {
  let failing = false;
  let reads = 0;
  const repository: IUserSummaryRepo = {
    async listAll() {
      reads += 1;
      if (failing) throw new Error("database down: secret detail");
      return [ana, { ...ana, userCode: "654321", dateOfBirth: null, age: null }];
    },
  };
  let server: FastifyInstance;
  let admin: string;
  let member: string;

  const get = (token?: string) =>
    server.inject({
      method: "GET",
      url: "/admin/users",
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });

  before(async () => {
    server = buildServer({ adminRoles: stillAdmins, admin: { users: repository } });
    const user = { userUUID: MEMBER_UUID, userCode: "123456", email: "ana@example.test" };
    admin = await new JwtService().generate({ user, roles: ["Admin"] });
    member = await new JwtService().generate({ user, roles: ["Member"] });
  });
  beforeEach(() => {
    failing = false;
    reads = 0;
  });
  after(() => server.close());

  it("sin sesión responde 401 y sin rol Admin 403, sin leer la base", async () => {
    assert.equal((await get()).statusCode, 401);
    assert.equal((await get("no-es-un-token")).statusCode, 401);
    assert.equal((await get(member)).statusCode, 403);
    assert.equal(reads, 0);
  });

  it("el administrador recibe la lista", async () => {
    const response = await get(admin);
    assert.equal(response.statusCode, 200);
    assert.deepEqual(
      response.json().data.map((item: IUserSummary) => item.userCode),
      ["123456", "654321"],
    );
  });

  it("calcula la edad al consultar y deja null lo no ingresado", async () => {
    const users = await new GetAllUsersUseCase(repository, () => "2026-05-16").execute();
    assert.equal(users[0]?.age, 25);
    assert.equal(users[1]?.age, null);
  });

  it("un fallo del repositorio responde 500 sin detalles internos", async () => {
    failing = true;
    const response = await get(admin);
    assert.equal(response.statusCode, 500);
    assert.deepEqual(response.json(), { error: "Internal Server Error" });
  });
});
