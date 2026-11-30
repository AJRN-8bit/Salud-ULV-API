import "./support/env.ts"; // debe ir primero: fija JWT_SECRET antes de cargar el servidor
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import type { IAnthroRecordRepo } from "../src/core/application/repositories/repos/anthroRecords_repo.ts";
import { GetAllAnthroRecordsUseCase } from "../src/core/application/usecases/admin/getAllAnthroRecords.ts";
import type { IAnthroRecord } from "../src/core/models/anthroRecord.ts";
import { JwtService } from "../src/features/external/services/tokenService.ts";
import { buildServer } from "../src/features/server/fastifiy.ts";
import { MEMBER_UUID, stillAdmins } from "./support/fakes.ts";

// UC-301: GET /admin/anthropometrics. La base se sustituye por memoria.

const record: IAnthroRecord = {
  anthropometricID: "11111111-1111-4111-8111-111111111111",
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
  height: 162,
  weight: 58.4,
  smm: 25.1,
  fatMass: 9.2,
  bodyFatPercentage: 23.8,
  bmi: 22.3,
  whr: 0.74,
  registeredAt: "2026-11-24T15:00:00.000Z",
};

describe("GET /admin/anthropometrics", () => {
  let failing = false;
  let reads = 0;
  const repository: IAnthroRecordRepo = {
    async listAll() {
      reads += 1;
      if (failing) throw new Error("database down: secret detail");
      return [record, { ...record, userCode: "654321", dateOfBirth: null, age: null }];
    },
  };
  let server: FastifyInstance;
  let admin: string;
  let member: string;

  const get = (token?: string) =>
    server.inject({
      method: "GET",
      url: "/admin/anthropometrics",
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });

  before(async () => {
    server = buildServer({ adminRoles: stillAdmins, admin: { anthropometrics: repository } });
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

  it("el administrador recibe los registros sin identificadores de usuario", async () => {
    const response = await get(admin);
    assert.equal(response.statusCode, 200);
    const [first] = response.json().data;
    assert.equal(first.userCode, "123456");
    assert.equal(first.bmi, 22.3);
    assert.equal("userUUID" in first, false);
    assert.equal("email" in first, false);
  });

  it("calcula la edad al consultar y deja null lo no ingresado", async () => {
    const records = await new GetAllAnthroRecordsUseCase(repository, () => "2026-05-16").execute();
    assert.equal(records[0]?.age, 25);
    assert.equal(records[1]?.age, null);
  });

  it("un fallo del repositorio responde 500 sin detalles internos", async () => {
    failing = true;
    const response = await get(admin);
    assert.equal(response.statusCode, 500);
    assert.deepEqual(response.json(), { error: "Internal Server Error" });
  });
});
