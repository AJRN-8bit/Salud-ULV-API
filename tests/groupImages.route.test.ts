import "./support/env.ts"; // debe ir primero: fija JWT_SECRET antes de cargar el servidor
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import { currentPeriods, progressSeries } from "../src/core/application/usecases/group/progressPeriods.ts";
import { cleanJpeg } from "../src/core/application/usecases/group/jpeg.ts";
import { JwtService } from "../src/features/external/services/tokenService.ts";
import { buildServer } from "../src/features/server/fastifiy.ts";
import { stillAdmins } from "./support/fakes.ts";
import { FakeGroupImages } from "./support/groupImages.ts";

// UC-403 · Imagen de los grupos (rutas con un repositorio en memoria) y UC-402
// periodo año.

const segment = (marker: number, body: Buffer) => {
  const head = Buffer.from([0xff, marker, 0, 0]);
  head.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([head, body]);
};

/** Un JPG mínimo con las medidas pedidas, con EXIF y un comentario. */
function jpeg(width: number, height: number, extra = 0) {
  const frame = Buffer.from([8, 0, 0, 0, 0, 1, 1, 0x11, 0]);
  frame.writeUInt16BE(height, 1);
  frame.writeUInt16BE(width, 3);
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    segment(0xe0, Buffer.from("JFIF\0")),
    segment(0xe1, Buffer.from("Exif\0\0ubicacion-secreta")),
    segment(0xfe, Buffer.from("comentario-privado")),
    segment(0xc0, frame),
    segment(0xda, Buffer.from([1, 1, 0, 0, 63, 0])),
    Buffer.alloc(extra, 1),
    Buffer.from([0xff, 0xd9]),
  ]);
}

async function bearer(roles = ["Member"]) {
  const token = await new JwtService().generate({
    user: {
      userUUID: "11111111-1111-4111-8111-111111111111",
      userCode: "123456",
      email: "member@example.test",
    },
    roles,
    groupID: null,
    typeID: 1,
  });
  return { authorization: `Bearer ${token}` };
}

describe("UC-403 · imagen de los grupos", () => {
  let server: FastifyInstance;
  let images: FakeGroupImages;

  beforeEach(async () => {
    images = new FakeGroupImages({ 2: 1 }); // el grupo 2 cuelga del 1
    server = buildServer({ adminRoles: stillAdmins, admin: { images }, groups: { images } });
    await server.ready();
  });
  afterEach(async () => {
    await server.close();
  });

  const upload = async (
    url: string,
    payload: Buffer,
    roles = ["Admin"],
    type = "image/jpeg",
  ) =>
    server.inject({
      method: "PUT",
      url,
      headers: { ...(await bearer(roles)), "content-type": type },
      payload,
    });

  const view = async (url: string, roles = ["Member"]) =>
    server.inject({ method: "GET", url, headers: await bearer(roles) });

  const url = "/admin/groups/images/ulv/1";

  it("solo el administrador guarda o quita imágenes", async () => {
    assert.equal((await upload(url, jpeg(1280, 720), ["Member"])).statusCode, 403);
    assert.equal(
      (await server.inject({ method: "PUT", url, payload: jpeg(1280, 720), headers: { "content-type": "image/jpeg" } }))
        .statusCode,
      401,
    );
    const remove = await server.inject({ method: "DELETE", url, headers: await bearer() });
    assert.equal(remove.statusCode, 403);
    assert.equal(images.stored.size, 0);
  });

  it("guarda sin metadatos, la entrega y la hereda el grupo de abajo", async () => {
    const saved = await upload(url, jpeg(1280, 720));
    assert.equal(saved.statusCode, 200, saved.body);
    assert.match(saved.json().data.version, /^[0-9a-f]{16}$/);

    const stored = images.stored.get("ulv:1")!.data;
    assert.ok(!stored.includes("ubicacion-secreta"));
    assert.ok(!stored.includes("comentario-privado"));
    assert.deepEqual(
      [cleanJpeg(stored)!.width, cleanJpeg(stored)!.height],
      [1280, 720],
    );

    for (const path of ["/groups/images/ulv/1", "/groups/images/ulv/2"]) {
      const response = await view(path);
      assert.equal(response.statusCode, 200, path);
      assert.equal(response.headers["content-type"], "image/jpeg");
      assert.deepEqual(response.rawPayload, stored);
    }
    assert.equal((await view("/groups/images/activity/1")).statusCode, 404);

    const list = await view("/admin/groups/images", ["Admin"]);
    assert.deepEqual(list.json().data, [{ kind: "ulv", id: 1, version: saved.json().data.version }]);
  });

  it("sin sesión no entrega la imagen", async () => {
    assert.equal((await server.inject({ method: "GET", url: "/groups/images/ulv/1" })).statusCode, 401);
  });

  it("rechaza lo que no es un JPG 16:9 o pesa demasiado", async () => {
    const png = await upload(url, Buffer.from("PNG"), ["Admin"], "image/png");
    assert.equal(png.statusCode, 415);

    for (const bad of [Buffer.from("no soy una imagen"), jpeg(720, 1280), jpeg(200, 113), jpeg(1920, 1080)]) {
      const response = await upload(url, bad);
      assert.equal(response.statusCode, 422);
      assert.equal(response.json().code, "INVALID_IMAGE");
    }

    const big = await upload(url, jpeg(1280, 720, 410 * 1024));
    assert.equal(big.statusCode, 413);
    // Entre el límite general (256 KB) y el de esta ruta sí se acepta.
    assert.equal((await upload(url, jpeg(1280, 720, 300 * 1024))).statusCode, 200);
  });

  it("grupo inexistente, parámetros inválidos y quitar", async () => {
    assert.equal((await upload("/admin/groups/images/ulv/500", jpeg(1280, 720))).statusCode, 404);
    assert.equal((await upload("/admin/groups/images/otro/1", jpeg(1280, 720))).statusCode, 400);

    await upload("/admin/groups/images/activity/1", jpeg(640, 360));
    const remove = async () =>
      server.inject({
        method: "DELETE",
        url: "/admin/groups/images/activity/1",
        headers: await bearer(["Admin"]),
      });
    assert.equal((await remove()).statusCode, 200);
    assert.equal((await remove()).statusCode, 404);
  });
});

describe("UC-402 · semana, mes y año", () => {
  const row = (date: string, distance: number) => ({
    userUUID: "a",
    type: "running" as const,
    date,
    distance,
    steps: 0,
    durationMs: 1,
    calories: 1,
  });

  it("agrupa el año por mes y deja las series diarias solo con la semana y el mes", () => {
    const periods = currentPeriods("2026-11-29");
    assert.deepEqual(periods.year, { start: "2026-01-01", end: "2026-12-31" });

    const rows = [row("2026-03-02", 100), row("2026-03-20", 50), row("2026-11-24", 30)];
    const { series, monthlySeries } = progressSeries(rows, ["running"], periods);
    assert.deepEqual(series.running!.map((day) => day.date), ["2026-11-24"]);
    assert.deepEqual(monthlySeries.running, [
      { date: "2026-03-01", steps: null, distance: 150 },
      { date: "2026-11-01", steps: null, distance: 30 },
    ]);
  });

  it("a inicios de enero la semana trae días del año anterior sin sumarlos al año", () => {
    const periods = currentPeriods("2027-01-01");
    const { series, monthlySeries } = progressSeries([row("2026-12-29", 10)], ["running"], periods);
    assert.equal(series.running!.length, 1);
    assert.deepEqual(monthlySeries.running, []);
  });
});
