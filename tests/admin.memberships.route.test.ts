import "./support/env.ts"; // debe ir primero: fija JWT_SECRET antes de cargar el servidor
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import type { IGroupMembershipRepo } from "../src/core/application/repositories/repos/groupMemberships_repo.ts";
import type { IGroupMembership } from "../src/core/models/groupMembership.ts";
import { JwtService } from "../src/features/external/services/tokenService.ts";
import { buildServer } from "../src/features/server/fastifiy.ts";
import { MEMBER_UUID, stillAdmins } from "./support/fakes.ts";

// UC-501. GET /admin/groups/memberships (panel web). La base se sustituye por memoria.

const ana: IGroupMembership = {
  userCode: "123456",
  groupID: 5,
  groupSince: "2026-03-02T09:00:00.000-06:00",
  activityGroupID: null,
  activityGroupSince: null,
};

describe("GET /admin/groups/memberships", () => {
  let failing = false;
  let reads = 0;
  const repository: IGroupMembershipRepo = {
    async listMemberships() {
      reads += 1;
      if (failing) throw new Error("database down: secret detail");
      return [ana, { ...ana, userCode: "654321", groupSince: null, activityGroupID: 2 }];
    },
  };
  let server: FastifyInstance;
  let admin: string;
  let member: string;

  const get = (token?: string) =>
    server.inject({
      method: "GET",
      url: "/admin/groups/memberships",
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });

  before(async () => {
    server = buildServer({ adminRoles: stillAdmins, admin: { memberships: repository } });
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

  it("el administrador recibe los grupos de cada persona y desde cuándo", async () => {
    const response = await get(admin);
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), {
      message: "Group memberships",
      data: [ana, { ...ana, userCode: "654321", groupSince: null, activityGroupID: 2 }],
    });
  });

  it("un fallo del repositorio responde 500 sin detalles internos", async () => {
    failing = true;
    const response = await get(admin);
    assert.equal(response.statusCode, 500);
    assert.deepEqual(response.json(), { error: "Internal Server Error" });
  });
});
