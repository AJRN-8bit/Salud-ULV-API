import "./support/env.ts"; // debe ir primero: fija JWT_SECRET antes de cargar el servidor
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import type { IUserProfile } from "../src/core/models/userDetail.ts";
import { JwtService } from "../src/features/external/services/tokenService.ts";
import { buildServer } from "../src/features/server/fastifiy.ts";
import { MEMBER_UUID, stillAdmins } from "./support/fakes.ts";

// UC-202. POST /admin/users/detail (panel web). La base se sustituye por memoria.

const ana: IUserProfile = {
  userCode: "123456",
  firstname: "Ana",
  surname: "Prueba",
  lastname: "",
  email: "ana@example.test",
  gender: "female",
  dateOfBirth: "2000-05-17",
  age: 1, // guardada y ya vieja
  memberType: "Student",
  groupID: 5,
  groupName: "Escuela de prueba",
  registeredAt: "2026-01-10T12:00:00.000Z",
};

describe("POST /admin/users/detail", () => {
  let failing = false;
  // Qué se pidió a cada repositorio y con qué matrícula.
  let reads: string[] = [];
  let server: FastifyInstance;
  let admin: string;
  let member: string;

  const post = (payload: object, token?: string) =>
    server.inject({
      method: "POST",
      url: "/admin/users/detail",
      payload,
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });

  before(async () => {
    server = buildServer({
      adminRoles: stillAdmins,
      admin: {
        profiles: {
          async findByCode(userCode) {
            reads.push(`profile:${userCode}`);
            if (failing) throw new Error("database down: secret detail");
            return userCode === ana.userCode ? ana : null;
          },
        },
        anthropometrics: {
          async listAll(userCode) {
            reads.push(`anthro:${userCode}`);
            return [];
          },
        },
        activities: {
          async listByType(type, userCode) {
            reads.push(`${type}:${userCode}`);
            return [];
          },
        },
      },
    });
    const user = { userUUID: MEMBER_UUID, userCode: "123456", email: "ana@example.test" };
    admin = await new JwtService().generate({ user, roles: ["Admin"] });
    member = await new JwtService().generate({ user, roles: ["Member"] });
  });
  beforeEach(() => {
    failing = false;
    reads = [];
  });
  after(() => server.close());

  it("sin sesión responde 401 y sin rol Admin 403, sin leer la base", async () => {
    const body = { userCode: "123456" };
    assert.equal((await post(body)).statusCode, 401);
    assert.equal((await post(body, member)).statusCode, 403);
    assert.deepEqual(reads, []);
  });

  it("entrega los datos de esa persona, con correo y la edad de hoy", async () => {
    const response = await post({ userCode: "123456" }, admin);
    assert.equal(response.statusCode, 200);
    const { data } = response.json();
    assert.equal(data.user.email, "ana@example.test");
    assert.ok(data.user.age >= 26);
    assert.deepEqual(data.anthropometrics, []);
    assert.deepEqual(data.activities, { walk: [], running: [], cycling: [] });
    // Todas las consultas se limitan a su matrícula.
    assert.deepEqual(reads.sort(), [
      "anthro:123456", "cycling:123456", "profile:123456", "running:123456", "walk:123456",
    ]);
  });

  it("una matrícula que no existe responde 404 y no consulta nada más", async () => {
    const response = await post({ userCode: "999999" }, admin);
    assert.equal(response.statusCode, 404);
    assert.deepEqual(reads, ["profile:999999"]);
  });

  it("sin matrícula o demasiado larga responde 400, sin leer la base", async () => {
    for (const body of [{}, { userCode: "" }, { userCode: "12345678901" }]) {
      assert.equal((await post(body, admin)).statusCode, 400);
    }
    assert.deepEqual(reads, []);
  });

  it("un fallo del repositorio responde 500 sin detalles internos", async () => {
    failing = true;
    const response = await post({ userCode: "123456" }, admin);
    assert.equal(response.statusCode, 500);
    assert.deepEqual(response.json(), { error: "Internal Server Error" });
  });
});
