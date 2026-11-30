import "./support/env.ts"; // debe ir primero: fija JWT_SECRET antes de cargar el servidor
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import type { IGroupRepo } from "../src/core/application/repositories/repos/groups_repo.ts";
import type {
  IActivityGroup,
  IGroup,
  IGroupMember,
} from "../src/core/models/groups.ts";
import { JwtService } from "../src/features/external/services/tokenService.ts";
import { buildServer } from "../src/features/server/fastifiy.ts";
import { stillAdmins } from "./support/fakes.ts";
import { FakeGroupImages } from "./support/groupImages.ts";

// UC-401 · Rutas de grupos con un repositorio en memoria: reglas para unirse,
// privacidad de los integrantes y grupos de actividad. Las consultas SQL se
// prueban en tests/e2e/groups.e2e.test.ts.

const ANA = "11111111-1111-4111-8111-111111111111";
const LUIS = "22222222-2222-4222-8222-222222222222";

// 1 Vicerrectoría (no admite) > 2 Departamento · 3 Departamento
const GROUPS: IGroup[] = [
  { groupID: 1, parentGroupID: null, typeID: 1, name: "Vicerrectoría", description: "", levelName: "Vicerrectoría", isJoinable: false },
  { groupID: 2, parentGroupID: 1, typeID: 1, name: "Campus Virtual", description: "", levelName: "Departamento", isJoinable: true },
  { groupID: 3, parentGroupID: 1, typeID: 1, name: "Biblioteca", description: "", levelName: "Departamento", isJoinable: true },
];

const ACTIVITY_GROUPS: IActivityGroup[] = [
  { activityGroupID: 1, name: "Running", description: "", activityType: "running" },
  { activityGroupID: 2, name: "Caminata", description: "", activityType: "walk" },
];

const totalsOf = (userUUID: string) =>
  userUUID === ANA
    ? {
        walk: {
          week: { steps: 1200, distance: 3400 },
          month: { steps: 1200, distance: 3400 },
          year: { steps: 5200, distance: 9400 },
        },
      }
    : { walk: { week: null, month: null, year: null } };

const effortOf = (userUUID: string) =>
  userUUID === ANA ? { durationMs: 600_000, calories: 50 } : { durationMs: 300_000, calories: 20 };

function fakeRepository() {
  const members = new Map<string, { groupID: number | null; activityGroupID: number | null }>([
    [ANA, { groupID: null, activityGroupID: null }],
    [LUIS, { groupID: null, activityGroupID: null }],
  ]);

  const roster = (
    matches: (member: { groupID: number | null; activityGroupID: number | null }) => boolean,
  ) => ({
    week: { start: "2026-11-23", end: "2026-11-29" },
    month: { start: "2026-11-01", end: "2026-11-30" },
    year: { start: "2026-01-01", end: "2026-12-31" },
    monthlySeries: { walk: [{ date: "2026-11-01", steps: 1200, distance: 3400 }] },
    types: ["walk" as const],
    series: { walk: [{ date: "2026-11-24", steps: 1200, distance: 3400 }] },
    members: [...members]
      .filter(([, member]) => matches(member))
      .map(
        ([userUUID]): IGroupMember => ({
          userUUID,
          userCode: "123456",
          firstname: userUUID === ANA ? "Ana" : "Luis",
          surname: "Prueba",
          lastname: "",
          email: "persona@example.test",
          totals: totalsOf(userUUID),
          effort: { walk: { week: effortOf(userUUID), month: effortOf(userUUID), year: effortOf(userUUID) } },
        }),
      ),
  });

  const repository: IGroupRepo = {
    userExists: async (uuid) => members.has(uuid),
    getGroupsList: async (typeID) => GROUPS.filter((g) => g.typeID === typeID),
    getGroupChain: async (groupID) => {
      const chain: IGroup[] = [];
      let current = GROUPS.find((g) => g.groupID === groupID);
      while (current) {
        chain.unshift(current);
        current = GROUPS.find((g) => g.groupID === current!.parentGroupID);
      }
      return chain;
    },
    getUserGroupID: async (uuid) => members.get(uuid)?.groupID ?? null,
    getLowerLevelGroups: async () => [],
    addMember: async (groupID, uuid) => {
      const member = members.get(uuid);
      if (!member || member.groupID !== null) return false;
      member.groupID = groupID;
      return true;
    },
    getGroupRoster: async (groupID) => roster((m) => m.groupID === groupID),
    getActivityGroups: async () => ACTIVITY_GROUPS,
    getActivityGroup: async (id) => ACTIVITY_GROUPS.find((g) => g.activityGroupID === id) ?? null,
    getUserActivityGroupID: async (uuid) => members.get(uuid)?.activityGroupID ?? null,
    setActivityGroup: async (uuid, id) => {
      const member = members.get(uuid);
      if (!member) return false;
      member.activityGroupID = id;
      return true;
    },
    getActivityGroupRoster: async (group) => roster((m) => m.activityGroupID === group.activityGroupID),
  };
  return { repository, members };
}

async function bearer(userUUID: string, roles = ["Member"], typeID: number | null = 1) {
  const token = await new JwtService().generate({
    user: { userUUID, userCode: "123456", email: "member@example.test" },
    roles,
    groupID: null,
    typeID,
  });
  return { authorization: `Bearer ${token}` };
}

describe("UC-401 · /groups", () => {
  let server: FastifyInstance;
  let fake: ReturnType<typeof fakeRepository>;

  beforeEach(async () => {
    fake = fakeRepository();
    server = buildServer({
      adminRoles: stillAdmins,
      groups: { repository: fake.repository, images: new FakeGroupImages() },
    });
    await server.ready();
  });
  afterEach(async () => {
    await server.close();
  });

  const join = async (userUUID: string, groupID: number, typeID: number | null = 1) =>
    server.inject({
      method: "POST",
      url: "/groups/add",
      headers: await bearer(userUUID, ["Member"], typeID),
      payload: { groupID },
    });

  const mine = async (userUUID: string) =>
    server.inject({ method: "GET", url: "/groups/me", headers: await bearer(userUUID) });

  it("sin sesión responde 401 en las rutas nuevas", async () => {
    for (const [method, url] of [
      ["GET", "/groups/me"],
      ["GET", "/groups/activity"],
      ["DELETE", "/groups/activity"],
    ] as const) {
      const response = await server.inject({ method, url });
      assert.equal(response.statusCode, 401, `${method} ${url}`);
    }
  });

  it("el listado entrega el árbol con padre, nivel y si admite integrantes", async () => {
    const response = await server.inject({
      method: "GET",
      url: "/groups/get/1",
      headers: await bearer(ANA),
    });
    assert.equal(response.statusCode, 200);
    const [root, child] = response.json().data;
    assert.equal(root.parentGroupID, null);
    assert.equal(root.isJoinable, false);
    assert.equal(child.parentGroupID, 1);
    assert.equal(child.levelName, "Departamento");
    assert.equal(child.isJoinable, true);
  });

  it("se une una sola vez; un segundo intento responde 409 y no cambia nada", async () => {
    assert.equal((await join(ANA, 2)).statusCode, 201);
    for (const groupID of [2, 3]) {
      const again = await join(ANA, groupID);
      assert.equal(again.statusCode, 409);
      assert.equal(again.json().code, "ALREADY_IN_GROUP");
    }
    assert.equal(fake.members.get(ANA)!.groupID, 2);
  });

  it("no se une a un nivel superior, a un grupo de otro tipo ni sin tipo", async () => {
    const upper = await join(ANA, 1);
    assert.equal(upper.statusCode, 409);
    assert.equal(upper.json().code, "GROUP_NOT_JOINABLE");

    const otherType = await join(ANA, 2, 2);
    assert.equal(otherType.statusCode, 404);
    assert.equal(otherType.json().code, "GROUP_NOT_FOUND");

    const untyped = await join(ANA, 2, null);
    assert.equal(untyped.statusCode, 409);
    assert.equal(untyped.json().code, "MEMBER_TYPE_MISSING");
    assert.equal(fake.members.get(ANA)!.groupID, null);
  });

  it("un fallo del repositorio responde 500 sin detalles internos", async () => {
    fake.repository.getGroupsList = async () => {
      throw new Error("Invalid object name 'SaludULV.Groups'");
    };
    const response = await join(ANA, 2);
    assert.equal(response.statusCode, 500);
    assert.deepEqual(response.json(), { error: "Internal Server Error" });
  });

  it("mis grupos: sin grupo son null; con grupo trae ruta, periodos, series y solo nombres con sus cifras", async () => {
    assert.deepEqual((await mine(ANA)).json().data, { group: null, activityGroup: null });

    await join(ANA, 2);
    await join(LUIS, 2);
    const { group } = (await mine(ANA)).json().data;
    assert.equal(group.name, "Campus Virtual");
    assert.deepEqual(group.path, ["Vicerrectoría"]);
    assert.deepEqual(group.week, { start: "2026-11-23", end: "2026-11-29" });
    assert.equal(group.series.walk.length, 1);
    // UC-402: año en curso; UC-403: sin imagen.
    assert.deepEqual(group.year, { start: "2026-01-01", end: "2026-12-31" });
    assert.equal(group.monthlySeries.walk.length, 1);
    assert.deepEqual(group.effort.walk.year.mine, { durationMs: 600_000, calories: 50 });
    assert.equal(group.image, null);
    // Tiempo y calorías: solo la suma del grupo y la propia.
    assert.deepEqual(group.effort.walk.week, {
      group: { durationMs: 900_000, calories: 70 },
      mine: { durationMs: 600_000, calories: 50 },
    });
    assert.deepEqual(group.members, [
      { firstname: "Ana", surname: "Prueba", lastname: "", isMe: true, totals: totalsOf(ANA) },
      { firstname: "Luis", surname: "Prueba", lastname: "", isMe: false, totals: totalsOf(LUIS) },
    ]);
  });

  it("los datos de cuenta de los integrantes solo los ve el administrador", async () => {
    await join(ANA, 2);
    const url = "/groups/get/members/2";

    const member = await server.inject({ method: "GET", url, headers: await bearer(ANA) });
    assert.equal(member.statusCode, 200);
    assert.equal(member.json().data.members[0].email, undefined);
    assert.equal(member.json().data.members[0].userCode, undefined);

    const outsider = await server.inject({ method: "GET", url, headers: await bearer(LUIS) });
    assert.equal(outsider.statusCode, 403);

    const admin = await server.inject({
      method: "GET",
      url,
      headers: await bearer(LUIS, ["Admin"]),
    });
    assert.equal(admin.statusCode, 200);
    assert.equal(admin.json().data.members[0].email, "persona@example.test");
  });

  it("grupo de actividad: unirse, cambiar y salir, sin depender del tipo de miembro", async () => {
    const set = async (activityGroupID: number) =>
      server.inject({
        method: "PUT",
        url: "/groups/activity",
        headers: await bearer(ANA, ["Member"], null),
        payload: { activityGroupID },
      });

    assert.equal((await set(1)).statusCode, 200);
    assert.equal((await mine(ANA)).json().data.activityGroup.name, "Running");

    assert.equal((await set(2)).statusCode, 200);
    assert.equal((await mine(ANA)).json().data.activityGroup.activityType, "walk");

    const unknown = await set(99);
    assert.equal(unknown.statusCode, 404);
    assert.equal(unknown.json().code, "GROUP_NOT_FOUND");
    assert.equal(fake.members.get(ANA)!.activityGroupID, 2);

    const left = await server.inject({
      method: "DELETE",
      url: "/groups/activity",
      headers: await bearer(ANA),
    });
    assert.equal(left.statusCode, 200);
    assert.equal((await mine(ANA)).json().data.activityGroup, null);
  });

  it("valida el cuerpo al unirse a un grupo de actividad", async () => {
    const response = await server.inject({
      method: "PUT",
      url: "/groups/activity",
      headers: await bearer(ANA),
      payload: { activityGroupID: 0 },
    });
    assert.equal(response.statusCode, 400);
  });
});
