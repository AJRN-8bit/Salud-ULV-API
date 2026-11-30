import "./support/env.ts"; // debe ir primero: fija JWT_SECRET antes de cargar el servidor
import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import type { Anthropometric } from "../src/core/models/antropometric.ts";
import AnthroRepo from "../src/features/external/mssql/queries/anthro_repo.ts";
import { JwtService } from "../src/features/external/services/tokenService.ts";
import { buildServer } from "../src/features/server/fastifiy.ts";
import { MEMBER_UUID, stillAdmins } from "./support/fakes.ts";

// POST /anthropometric/save: solo se aceptan registros con datos avanzados.
// La base de datos se sustituye por una lista en memoria.

const complete = {
  anthropometricID: "A3EEBC99-9C0B-4EF8-BB6D-6BB9BD380A11",
  height: 170,
  weight: 70,
  smm: 30,
  fatMass: 12,
  bodyFatPercentage: 20,
  bmi: 24.2,
  whr: 0.9,
  registeredAt: "2026-11-26T12:00:00.000Z",
};

describe("POST /anthropometric/save", () => {
  const originalSave = AnthroRepo.prototype.save;
  const saved: Anthropometric[] = [];
  let server: FastifyInstance;
  let token: string;

  before(async () => {
    AnthroRepo.prototype.save = async (data: Anthropometric) => {
      saved.push(data);
    };
    server = buildServer({ adminRoles: stillAdmins });
    token = await new JwtService().generate({
      user: { userUUID: MEMBER_UUID, userCode: "123456", email: "ana@example.test" },
      roles: ["Member"],
    });
  });

  afterEach(() => {
    saved.length = 0;
  });

  after(async () => {
    AnthroRepo.prototype.save = originalSave;
    await server.close();
  });

  const post = (payload: object) =>
    server.inject({
      method: "POST",
      url: "/anthropometric/save",
      headers: { authorization: `Bearer ${token}` },
      payload,
    });

  it("guarda un registro con datos avanzados, asociado al usuario del token", async () => {
    const response = await post(complete);

    assert.equal(response.statusCode, 200);
    assert.equal(saved.length, 1);
    assert.equal(saved[0]?.userUUID, MEMBER_UUID);
    assert.equal(saved[0]?.smm, 30);
  });

  it("acepta una masa de grasa de 0, que es un valor válido", async () => {
    const response = await post({ ...complete, fatMass: 0 });

    assert.equal(response.statusCode, 200);
    assert.equal(saved.length, 1);
  });

  it("rechaza un registro que solo tiene datos básicos", async () => {
    const response = await post({
      ...complete,
      smm: 0,
      fatMass: 0,
      bodyFatPercentage: 0,
      whr: 0,
    });

    assert.equal(response.statusCode, 400);
    assert.equal(saved.length, 0);
  });

  for (const field of ["smm", "bodyFatPercentage", "whr"]) {
    it(`rechaza un registro sin ${field}`, async () => {
      const response = await post({ ...complete, [field]: 0 });

      assert.equal(response.statusCode, 400);
      assert.equal(saved.length, 0);
    });
  }
});
