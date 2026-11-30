import "./support/env.ts"; // debe ir primero: fija JWT_SECRET antes de cargar el servidor
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import type { IActivityRecordsRepo } from "../src/core/application/repositories/repos/activityRecords_repo.ts";
import { GetActivityRecordsUseCase } from "../src/core/application/usecases/admin/getActivityRecords.ts";
import type { ActivityType } from "../src/core/models/activities.ts";
import type { IActivityRecord } from "../src/core/models/activityRecord.ts";
import { JwtService } from "../src/features/external/services/tokenService.ts";
import { buildServer } from "../src/features/server/fastifiy.ts";
import { MEMBER_UUID, stillAdmins } from "./support/fakes.ts";

// GET /admin/activities/:type (panel web). La base se sustituye por memoria.

const run: IActivityRecord = {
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
  registeredAt: "2026-11-20T07:15:00.000-06:00",
  durationMs: 1_694_000,
  caloriesBurned: 356,
  distance: 5020,
  avgPace: 5.62,
  elevationGain: 41,
  avgCadence: 164,
  heartRate: null,
  speed: 4.1,
  avgSpeed: 2.96,
};

describe("GET /admin/activities/:type", () => {
  let failing = false;
  const reads: ActivityType[] = [];
  const repository: IActivityRecordsRepo = {
    async listByType(type) {
      reads.push(type);
      if (failing) throw new Error("database down: secret detail");
      return [run];
    },
  };
  let server: FastifyInstance;
  let admin: string;
  let member: string;

  const get = (type: string, token?: string) =>
    server.inject({
      method: "GET",
      url: `/admin/activities/${type}`,
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });

  before(async () => {
    server = buildServer({ adminRoles: stillAdmins, adminActivities: { repository } });
    const user = { userUUID: MEMBER_UUID, userCode: "123456", email: "ana@example.test" };
    admin = await new JwtService().generate({ user, roles: ["Admin"] });
    member = await new JwtService().generate({ user, roles: ["Member"] });
  });
  beforeEach(() => {
    failing = false;
    reads.length = 0;
  });
  after(() => server.close());

  it("exige sesión y rol Admin sin leer la base", async () => {
    assert.equal((await get("walk")).statusCode, 401);
    assert.equal((await get("walk", member)).statusCode, 403);
    assert.deepEqual(reads, []);
  });

  it("entrega las actividades del tipo pedido", async () => {
    for (const type of ["walk", "running", "cycling"]) {
      const response = await get(type, admin);
      assert.equal(response.statusCode, 200);
      const [record] = response.json().data;
      assert.equal(record.registeredAt, run.registeredAt);
      assert.equal(record.heartRate, null);
      assert.ok(!("userUUID" in record));
    }
    assert.deepEqual(reads, ["walk", "running", "cycling"]);
  });

  it("rechaza un tipo que no existe", async () => {
    assert.equal((await get("swimming", admin)).statusCode, 400);
    assert.deepEqual(reads, []);
  });

  it("un fallo no revela detalles", async () => {
    failing = true;
    const response = await get("walk", admin);
    assert.equal(response.statusCode, 500);
    assert.ok(!response.body.includes("secret detail"));
  });

  it("calcula la edad al día de la consulta", async () => {
    const [record] = await new GetActivityRecordsUseCase(repository, () => "2026-11-27").execute("walk");
    assert.equal(record.age, 26);
  });
});
