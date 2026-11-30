import "./support/env.ts"; // debe ir primero: fija JWT_SECRET antes de cargar el servidor
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import type { IPersonalInfoRepo } from "../src/core/application/repositories/repos/personalInfo_repo.ts";
import { ageOn } from "../src/core/application/usecases/profile/personalInfo_usecases.ts";
import type { IStoredPersonalInfo } from "../src/core/models/personalInfo.ts";
import { JwtService } from "../src/features/external/services/tokenService.ts";
import { buildServer } from "../src/features/server/fastifiy.ts";
import { MEMBER_UUID } from "./support/fakes.ts";

// UC-502 · GET y PUT /user/personal-info. La base se sustituye por memoria.

const body = { gender: "female", dateOfBirth: "2000-05-17" };

describe("UC-502 · /user/personal-info", () => {
  const stored = new Map<string, IStoredPersonalInfo>();
  let failing = false;
  const repository: IPersonalInfoRepo = {
    async save(userUUID, info) {
      if (failing) throw new Error("database down");
      stored.set(userUUID, info);
    },
    async find(userUUID) {
      return stored.get(userUUID) ?? { gender: null, dateOfBirth: null };
    },
  };
  let server: FastifyInstance;
  let member: string;
  let outsider: string;

  const put = (payload: object, token = member) =>
    server.inject({
      method: "PUT",
      url: "/user/personal-info",
      headers: { authorization: `Bearer ${token}` },
      payload,
    });
  const get = (token = member) =>
    server.inject({ method: "GET", url: "/user/personal-info", headers: { authorization: `Bearer ${token}` } });

  before(async () => {
    server = buildServer({ personalInfo: { repository } });
    const user = { userUUID: MEMBER_UUID, userCode: "123456", email: "ana@example.test" };
    member = await new JwtService().generate({ user, roles: ["Member"] });
    outsider = await new JwtService().generate({ user, roles: [] });
  });
  beforeEach(() => {
    stored.clear();
    failing = false;
  });
  after(() => server.close());

  it("sin datos devuelve null", async () => {
    assert.deepEqual((await get()).json().data, { gender: null, dateOfBirth: null, age: null });
  });

  it("guarda para el usuario de la sesión, permite cambiar y consulta", async () => {
    // Un userUUID en el cuerpo se descarta.
    const saved = await put({ ...body, userUUID: "00000000-0000-0000-0000-000000000000" });
    assert.equal(saved.statusCode, 200);
    assert.deepEqual([...stored.keys()], [MEMBER_UUID]);

    assert.equal((await put({ gender: "male", dateOfBirth: "1999-01-02" })).statusCode, 200);
    const data = (await get()).json().data;
    assert.equal(data.gender, "male");
    assert.equal(data.dateOfBirth, "1999-01-02");
    assert.ok(data.age >= 27);
  });

  it("rechaza datos inválidos sin guardar", async () => {
    for (const payload of [
      {},
      { gender: "female" },
      { ...body, gender: "otro" },
      { ...body, dateOfBirth: "17/05/2000" },
      { ...body, dateOfBirth: "2001-02-30" },
    ]) {
      assert.equal((await put(payload)).statusCode, 400, JSON.stringify(payload));
    }
    for (const dateOfBirth of ["2999-01-01", "1800-01-01"]) {
      const response = await put({ ...body, dateOfBirth });
      assert.equal(response.statusCode, 422);
      assert.equal(response.json().code, "INVALID_BIRTH_DATE");
    }
    assert.equal(stored.size, 0);
  });

  it("exige sesión y rol de miembro", async () => {
    const anonymous = await server.inject({ method: "PUT", url: "/user/personal-info", payload: body });
    assert.equal(anonymous.statusCode, 401);
    assert.equal((await put(body, outsider)).statusCode, 403);
    assert.equal((await get(outsider)).statusCode, 403);
    assert.equal(stored.size, 0);
  });

  it("un fallo al guardar responde 500 sin detalles internos", async () => {
    failing = true;
    const response = await put(body);
    assert.equal(response.statusCode, 500);
    assert.deepEqual(response.json(), { error: "Internal Server Error" });
  });

  it("la edad cuenta solo cumpleaños ya pasados", () => {
    assert.equal(ageOn("2000-05-17", "2026-05-16"), 25);
    assert.equal(ageOn("2000-05-17", "2026-05-17"), 26);
  });
});
