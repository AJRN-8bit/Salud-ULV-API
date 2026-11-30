import "./support/env.ts"; // debe ir primero: fija JWT_SECRET antes de cargar el servidor
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import { groupsForType } from "../src/core/application/usecases/group/groupsForType.ts";
import type { IGroup } from "../src/core/models/groups.ts";
import { JwtService } from "../src/features/external/services/tokenService.ts";
import { buildServer } from "../src/features/server/fastifiy.ts";
import { MEMBER_UUID, stillAdmins } from "./support/fakes.ts";

// Organigrama: árbol con tipos mezclados y GET /admin/groups.

const group = (groupID: number, parentGroupID: number | null, typeID: number, name: string, isJoinable = true): IGroup =>
  ({ groupID, parentGroupID, typeID, name, levelName: "", isJoinable });

// Rectoría > Vicerrectoría > Secretaría > (Escuela de estudiantes, Laboratorio)
const tree = [
  group(1, null, 1, "Rectoría", false),
  group(2, 1, 1, "Vicerrectoría Académica", false),
  group(3, 2, 1, "Secretaría Académica"),
  group(4, 3, 2, "Escuela de Enfermería"),
  group(5, 3, 1, "Laboratorio Escolar"),
];

describe("grupos según el organigrama", () => {
  let server: FastifyInstance;
  let admin: string;
  let member: string;

  before(async () => {
    server = buildServer({ adminRoles: stillAdmins, admin: { groups: { getGroupTree: async () => tree } } });
    const user = { userUUID: MEMBER_UUID, userCode: "123456", email: "ana@example.test" };
    admin = await new JwtService().generate({ user, roles: ["Admin"] });
    member = await new JwtService().generate({ user, roles: ["Member"] });
  });
  after(() => server.close());

  const get = (token: string) =>
    server.inject({ method: "GET", url: "/admin/groups", headers: { authorization: `Bearer ${token}` } });

  it("el estudiante recibe solo las escuelas, como raíces", () => {
    assert.deepEqual(
      groupsForType(tree, 2).map((item) => [item.name, item.parentGroupID]),
      [["Escuela de Enfermería", null]],
    );
  });

  it("el empleado conserva su jerarquía sin las escuelas", () => {
    assert.deepEqual(
      groupsForType(tree, 1).map((item) => [item.groupID, item.parentGroupID]),
      [[1, null], [2, 1], [3, 2], [5, 3]],
    );
  });

  it("el administrador recibe el árbol completo y un miembro no", async () => {
    assert.equal((await get(member)).statusCode, 403);
    const response = await get(admin);
    assert.equal(response.statusCode, 200);
    const school = response.json().data.find((item: IGroup) => item.groupID === 4);
    assert.equal(school.parentGroupID, 3);
    assert.equal(school.typeID, 2);
  });
});
