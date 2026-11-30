import "../support/env.ts"; // debe ir primero: fija JWT_SECRET antes de cargar el servidor
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { after, before, describe, it } from "node:test";
import dotenv from "dotenv";
import sql from "mssql";
import {
  assertTestDatabaseName,
  openTestPool,
  prepareTestDatabase,
} from "./support/testDatabase.ts";
import { stillAdmins } from "../support/fakes.ts";

// UC-401 · API → SQL Server (base de PRUEBA): árbol recursivo, unirse una sola
// vez, integrantes con su sumatoria semanal y grupos de actividad.
//
// Crea sus propios usuarios y grupos (con un sufijo único) y solo borra esos al
// terminar: no depende de lo que ya haya en la base ni lo modifica.
//
//   E2E_DB_NAME=SaludULV_Test npm run test:e2e

dotenv.config({ quiet: true });
const dbName = process.env.E2E_DB_NAME;
const suffix = randomUUID().slice(0, 8);
// La app es la carpeta hermana de la API.
const appDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../salud_ulv_app",
);

describe(
  "UC-401 · grupos → SQL Server",
  { skip: dbName ? false : "Define E2E_DB_NAME (p. ej. SaludULV_Test)" },
  () => {
    let server: import("fastify").FastifyInstance;
    let baseUrl: string;
    let pool: sql.ConnectionPool;

    const people = {
      ana: { id: randomUUID(), type: 1, name: "Ana" },
      beto: { id: randomUUID(), type: 1, name: "Beto" },
      carla: { id: randomUUID(), type: 2, name: "Carla" },
      dario: { id: randomUUID(), type: 1, name: "Dario" }, // lo usa la app
    };
    const tokens: Record<string, string> = {};
    let root = 0;
    let department = 0;
    let area = 0;
    let otherArea = 0;
    const activity = { running: 0, walk: 0, cycling: 0 };


    async function request(
      method: string,
      url: string,
      who?: keyof typeof people | "admin",
      body?: unknown,
    ) {
      return fetch(`${baseUrl}${url}`, {
        method,
        headers: {
          ...(body === undefined ? {} : { "content-type": "application/json" }),
          ...(who ? { authorization: `Bearer ${tokens[who]}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    }

    async function insertGroup(
      parent: number | null,
      name: string,
      level: string,
      joinable: boolean,
    ): Promise<number> {
      const result = await pool
        .request()
        .input("parent", sql.Int, parent)
        .input("name", sql.NVarChar, `${name} ${suffix}`)
        .input("level", sql.NVarChar, level)
        .input("joinable", sql.Bit, joinable).query(`
          INSERT INTO SaludULV.Groups (ParentGroupID, TypeID, Name, LevelName, IsJoinable)
          OUTPUT INSERTED.GroupID AS id
          VALUES (@parent, 1, @name, @level, @joinable);`);
      return result.recordset[0].id;
    }

    // Actividad directa en la base; daysAgo cuenta desde hoy.
    async function insertActivity(
      table: "Walk" | "Running" | "Cycling",
      userUUID: string,
      daysAgo: number,
      distance: number,
      steps = 0,
    ) {
      const extra =
        table === "Walk"
          ? { columns: "Steps, AvgSteps, RecordingMode", values: "@steps, @steps, N'manual'" }
          : table === "Running"
            ? { columns: "Speed, AvgSpeed", values: "3, 2" }
            : { columns: "Speed, AvgSpeed, AvgElevationGain", values: "8, 5, 1" };
      await pool
        .request()
        .input("id", sql.UniqueIdentifier, userUUID)
        .input("days", sql.Int, daysAgo)
        .input("distance", sql.Decimal(12, 3), distance)
        .input("steps", sql.Int, steps).query(`
          INSERT INTO SaludULV.${table}Activities
            (ActivityID, UserUUID, RegisteredAt, DurationMs, CaloriesBurned, Distance,
             AvgPace, ElevationGain, AvgCadence, ${extra.columns})
          VALUES (NEWID(), @id,
                  DATEADD(DAY, -@days, SYSDATETIMEOFFSET() AT TIME ZONE 'Central Standard Time (Mexico)'),
                  3600000, 10, @distance, 0, 0, 0, ${extra.values});`);
    }

    before(async () => {
      const name = assertTestDatabaseName(dbName);
      process.env.DB_NAME = name; // la API usa la base de prueba, no la del .env
      await prepareTestDatabase(name);
      pool = await openTestPool(name);

      for (const [key, person] of Object.entries(people)) {
        await pool
          .request()
          .input("id", sql.UniqueIdentifier, person.id)
          .input("code", sql.NVarChar, `G${suffix}${key[0]}`.slice(0, 10))
          .input("name", sql.NVarChar, person.name)
          .input("email", sql.NVarChar, `${key}-${suffix}@example.test`)
          .input("type", sql.SmallInt, person.type).query(`
            INSERT INTO SaludULV.Users
              (UserUUID, UserCode, Firstname, Surname, Lastname, Email, PasswordHash, CreatedAt)
            VALUES (@id, @code, @name, N'Prueba', N'', @email, N'x', SYSUTCDATETIME());
            INSERT INTO SaludULV.Members (UserUUID, TypeID) VALUES (@id, @type);`);
      }

      root = await insertGroup(null, "Vice", "Vicerrectoría", false);
      department = await insertGroup(root, "Depto", "Departamento", true);
      area = await insertGroup(department, "Área A", "Área", true);
      otherArea = await insertGroup(department, "Área B", "Área", true);

      for (const type of ["running", "walk", "cycling"] as const) {
        const result = await pool
          .request()
          .input("name", sql.NVarChar, `${type} ${suffix}`)
          .input("type", sql.NVarChar, type).query(`
            INSERT INTO SaludULV.ActivityGroups (Name, ActivityType)
            OUTPUT INSERTED.ActivityGroupID AS id VALUES (@name, @type);`);
        activity[type] = result.recordset[0].id;
      }

      // Ana hoy con los tres tipos y una actividad vieja que no entra en la
      // semana ni en el mes. Beto no tiene registros.
      await insertActivity("Walk", people.ana.id, 0, 1500.5, 2100);
      await insertActivity("Running", people.ana.id, 0, 3000);
      await insertActivity("Cycling", people.ana.id, 0, 20000);
      await insertActivity("Walk", people.ana.id, 70, 99999, 99999);
      await insertActivity("Running", people.carla.id, 0, 4200);

      const { buildServer } = await import(
        "../../src/features/server/fastifiy.ts"
      );
      const { JwtService } = await import(
        "../../src/features/external/services/tokenService.ts"
      );
      const sign = (userUUID: string, typeID: number, roles = ["Member"]) =>
        new JwtService().generate({
          user: { userUUID, userCode: "000000", email: "e2e@example.test" },
          roles,
          groupID: null,
          typeID,
        });
      for (const [key, person] of Object.entries(people)) {
        tokens[key] = await sign(person.id, person.type);
      }
      tokens.admin = await sign(randomUUID(), 1, ["Admin"]);

      server = buildServer({ adminRoles: stillAdmins });
      await server.listen({ port: 0, host: "127.0.0.1" });
      baseUrl = `http://127.0.0.1:${(server.server.address() as AddressInfo).port}`;
    });

    after(async () => {
      if (pool?.connected) {
        for (const person of Object.values(people)) {
          // En cascada se van su rol, su fila de miembro y sus sumatorias.
          await pool
            .request()
            .input("id", sql.UniqueIdentifier, person.id)
            .query("DELETE FROM SaludULV.Users WHERE UserUUID = @id");
        }
        for (const groupID of [otherArea, area, department, root]) {
          await pool
            .request()
            .input("id", sql.Int, groupID)
            .query("DELETE FROM SaludULV.Groups WHERE GroupID = @id");
        }
        for (const id of Object.values(activity)) {
          await pool
            .request()
            .input("id", sql.Int, id)
            .query("DELETE FROM SaludULV.ActivityGroups WHERE ActivityGroupID = @id");
        }
        await pool.close();
      }
      await server?.close();
      // Cierra de verdad el pool compartido para que la prueba termine.
      const { database } = await import(
        "../../src/features/external/mssql/config.ts"
      );
      await database.shutdown();
    });

    it("entrega el árbol en menos de 3 segundos; admite desde la dirección hacia abajo", async () => {
      const started = performance.now();
      const response = await request("GET", "/groups/get/1", "ana");
      const body = await response.json();
      assert.ok(performance.now() - started < 3000);
      assert.equal(response.status, 200);

      const byID = new Map<number, any>(
        body.data.map((group: any) => [group.groupID, group]),
      );
      assert.equal(byID.get(area).parentGroupID, department);
      assert.equal(byID.get(department).parentGroupID, root);
      assert.equal(byID.get(root).isJoinable, false);
      // Tiene áreas, pero también admite integrantes.
      assert.equal(byID.get(department).isJoinable, true);
      assert.equal(byID.get(area).isJoinable, true);
      // Los datos iniciales siguen ahí: el empleado ve los de empleado.
      assert.ok(body.data.some((g: any) => g.name === "Vicerrectoría Académica"));
      assert.ok(!body.data.some((g: any) => g.levelName === "Escuela"));
      // El estudiante recibe solo las escuelas, como raíces.
      const schools = await (await request("GET", "/groups/get/2", "carla")).json();
      assert.ok(schools.data.some((g: any) => g.name === "Escuela de Enfermería" && g.parentGroupID === null));
      assert.ok(schools.data.every((g: any) => g.levelName === "Escuela"));
    });

    it("lo que cuelga de un grupo desactivado no se ofrece", async () => {
      const toggle = (active: number) =>
        pool
          .request()
          .input("id", sql.Int, department)
          .query(`UPDATE SaludULV.Groups SET IsActive = ${active} WHERE GroupID = @id`);
      await toggle(0);
      try {
        const body = await (await request("GET", "/groups/get/1", "ana")).json();
        const ids = body.data.map((group: any) => group.groupID);
        assert.ok(!ids.includes(department));
        assert.ok(!ids.includes(area));
        const join = await request("POST", "/groups/add", "ana", { groupID: area });
        assert.equal(join.status, 404);
      } finally {
        await toggle(1);
      }
    });

    it("aplica las reglas al unirse y no deja cambiar de grupo", async () => {
      const upper = await request("POST", "/groups/add", "ana", { groupID: root });
      assert.equal(upper.status, 409);
      const otherType = await request("POST", "/groups/add", "carla", { groupID: area });
      assert.equal(otherType.status, 404);

      assert.equal((await request("POST", "/groups/add", "ana", { groupID: area })).status, 201);
      const change = await request("POST", "/groups/add", "ana", { groupID: otherArea });
      assert.equal(change.status, 409);
      assert.equal((await change.json()).code, "ALREADY_IN_GROUP");
    });

    it("dos envíos a la vez unen una sola vez", async () => {
      const statuses = await Promise.all(
        [area, otherArea].map(async (groupID) =>
          (await request("POST", "/groups/add", "beto", { groupID })).status,
        ),
      );
      assert.deepEqual(statuses.sort(), [201, 409]);
      // Se deja a Beto en la misma área que Ana para las pruebas siguientes.
      await pool
        .request()
        .input("id", sql.UniqueIdentifier, people.beto.id)
        .input("group", sql.Int, area)
        .query("UPDATE SaludULV.Members SET GroupID = @group WHERE UserUUID = @id");
    });

    it("la base impide que un estudiante quede en un grupo de empleados", async () => {
      await assert.rejects(
        pool
          .request()
          .input("id", sql.UniqueIdentifier, people.carla.id)
          .input("group", sql.Int, area)
          .query("UPDATE SaludULV.Members SET GroupID = @group WHERE UserUUID = @id"),
        /FK_Members_Groups/,
      );
    });

    it("mi grupo: ruta, semana y mes con los tres tipos por separado", async () => {
      // Al unirse empieza a contar desde ese momento: aquí se cuenta todo.
      await pool
        .request()
        .input("group", sql.Int, area)
        .query("UPDATE SaludULV.Members SET GroupSince = NULL WHERE GroupID = @group");
      const started = performance.now();
      const response = await request("GET", "/groups/me", "ana");
      const { group, activityGroup } = (await response.json()).data;
      assert.ok(performance.now() - started < 3000);
      assert.equal(response.status, 200);
      assert.equal(activityGroup, null);
      assert.deepEqual(group.path, [`Vice ${suffix}`, `Depto ${suffix}`]);
      assert.deepEqual(group.types, ["walk", "running", "cycling"]);
      const [ana, beto] = group.members;
      assert.equal(ana.isMe, true);
      assert.deepEqual(ana.totals.walk.week, { steps: 2100, distance: 1500.5 });
      assert.deepEqual(ana.totals.walk.month, { steps: 2100, distance: 1500.5 });
      assert.deepEqual(ana.totals.running.week, { steps: null, distance: 3000 });
      assert.deepEqual(ana.totals.cycling.month, { steps: null, distance: 20000 });
      assert.equal(beto.isMe, false);
      assert.equal(beto.totals.walk.month, null);
      assert.equal(group.series.walk.length, 1);
      assert.equal(group.series.walk[0].steps, 2100);
      // Solo Ana tiene caminatas, cada una de una hora y 10 kcal.
      const effort = group.effort.walk.week;
      assert.deepEqual(effort.group, effort.mine);
      assert.ok(effort.mine.durationMs >= 3_600_000);
      assert.equal(effort.mine.durationMs % 3_600_000, 0);
      assert.equal(effort.mine.calories, (effort.mine.durationMs / 3_600_000) * 10);
      assert.equal(ana.effort, undefined);
    });

    it("otra persona no puede ver el grupo; el administrador sí, con datos de cuenta", async () => {
      const url = `/groups/get/members/${area}`;
      assert.equal((await request("GET", url, "carla")).status, 403);
      const admin = await request("GET", url, "admin");
      assert.equal(admin.status, 200);
      assert.equal((await admin.json()).data.members[0].email, `ana-${suffix}@example.test`);
    });

    it("grupo de actividad: solo cuenta lo hecho desde que se entra, sin borrar historial", async () => {
      const join = (who: "ana" | "carla", activityGroupID: number) =>
        request("PUT", "/groups/activity", who, { activityGroupID });
      const mine = async () =>
        (await (await request("GET", "/groups/me", "ana")).json()).data.activityGroup;
      const figures = (group: any) =>
        group.members.map((m: any) => [m.firstname, m.totals[group.activityType].week?.distance ?? null]);

      assert.equal((await join("ana", activity.running)).status, 200);
      assert.equal((await join("carla", activity.running)).status, 200);
      // Lo anterior a entrar no cuenta.
      assert.deepEqual(figures(await mine()), [["Ana", null], ["Carla", null]]);

      // Sin fecha de ingreso (miembros anteriores) cuenta todo.
      await pool
        .request()
        .input("id", sql.Int, activity.running)
        .query("UPDATE SaludULV.Members SET ActivityGroupSince = NULL WHERE ActivityGroupID = @id");
      assert.deepEqual(figures(await mine()), [["Ana", 3000], ["Carla", 4200]]);
      // Repetir el mismo grupo no reinicia la cuenta.
      assert.equal((await join("ana", activity.running)).status, 200);
      assert.deepEqual(figures(await mine())[0], ["Ana", 3000]);

      // Cambiar de grupo y volver: la cuenta empieza de nuevo.
      assert.equal((await join("ana", activity.walk)).status, 200);
      assert.deepEqual(figures(await mine()), [["Ana", null]]);
      assert.equal((await join("ana", activity.running)).status, 200);
      assert.deepEqual(figures(await mine())[0], ["Ana", null]);
      const history = await pool
        .request()
        .input("id", sql.UniqueIdentifier, people.ana.id)
        .query("SELECT COUNT(*) AS n FROM SaludULV.RunningActivities WHERE UserUUID = @id");
      assert.equal(history.recordset[0].n, 1);

      assert.equal((await request("DELETE", "/groups/activity", "ana")).status, 200);
      assert.equal(await mine(), null);
      const data = (await (await request("GET", "/groups/me", "ana")).json()).data;
      assert.equal(data.group.groupID, area);
    });

    it("actividades: se guardan una vez, rechazan velocidades imposibles y solo las borra su dueño", async () => {
      const activityID = randomUUID();
      const body = {
        activityID,
        registeredAt: "2026-11-02T23:30:00.000-06:00",
        durationMs: 1_800_000,
        caloriesBurned: 120,
        distance: 2400,
        avgPace: 12.5,
        elevationGain: 10,
        avgCadence: 105,
        heartRate: null,
        steps: 3100,
        avgSteps: 3100,
        recordingMode: "manual",
      };
      const stored = async () =>
        (
          await pool
            .request()
            .input("id", sql.UniqueIdentifier, activityID)
            .query(
              "SELECT CONVERT(CHAR(10), CAST(RegisteredAt AS DATE), 23) AS Day, Steps FROM SaludULV.WalkActivities WHERE ActivityID = @id",
            )
        ).recordset;

      assert.equal((await request("POST", "/exercise/walk", undefined, body)).status, 401);
      const first = await request("POST", "/exercise/walk", "carla", body);
      assert.equal(first.status, 200, await first.clone().text());
      assert.equal((await first.json()).created, true);
      const again = await request("POST", "/exercise/walk", "carla", body);
      assert.equal((await again.json()).created, false);
      // La fecha local se conserva aunque en UTC ya sea el día siguiente.
      assert.deepEqual(await stored(), [{ Day: "2026-11-02", Steps: 3100 }]);

      assert.equal((await request("POST", "/exercise/walk", "ana", body)).status, 409);
      const tooFast = await request("POST", "/exercise/walk", "carla", {
        ...body,
        activityID: randomUUID(),
        distance: 50_000,
      });
      assert.equal(tooFast.status, 422);

      assert.equal((await request("DELETE", `/exercise/walk/${activityID}`, "ana")).status, 200);
      assert.equal((await stored()).length, 1);
      assert.equal((await request("DELETE", `/exercise/walk/${activityID}`, "carla")).status, 200);
      assert.equal((await stored()).length, 0);

      const { steps, avgSteps, recordingMode, ...aerobic } = body;
      const speeds = { speed: 4, avgSpeed: 3 };
      const running = await request("POST", "/exercise/running", "carla", {
        ...aerobic, ...speeds, activityID: randomUUID(),
      });
      assert.equal(running.status, 200, await running.clone().text());
      const cycling = await request("POST", "/exercise/cycling", "carla", {
        ...aerobic, ...speeds, activityID: randomUUID(), avgElevationGain: 2,
      });
      assert.equal(cycling.status, 200, await cycling.clone().text());
    });

    it("un grupo sin ninguna actividad no tiene cifras", async () => {
      assert.equal(
        (await request("PUT", "/groups/activity", "beto", { activityGroupID: activity.cycling })).status,
        200,
      );
      const data = (await (await request("GET", "/groups/me", "beto")).json()).data;
      assert.equal(data.activityGroup.members[0].totals.cycling.week, null);
      assert.deepEqual(data.activityGroup.series.cycling, []);
    });

    it(
      "la app real contra la API real: unirse y grupo de actividad",
      { skip: existsSync(appDir) ? false : `No se encontró la app en ${appDir}` },
      async () => {
        const exitCode = await new Promise<number>((resolve, reject) => {
          const child = spawn("flutter", ["test", "test/e2e/groups_e2e_test.dart"], {
            cwd: appDir,
            env: {
              ...process.env,
              E2E_API_URL: baseUrl,
              E2E_TOKEN: tokens.dario,
              E2E_GROUP_ID: String(otherArea),
              E2E_ACTIVITY_ID: String(activity.walk),
            },
          });
          let output = "";
          child.stdout.on("data", (chunk) => (output += chunk));
          child.stderr.on("data", (chunk) => (output += chunk));
          child.on("error", reject);
          child.on("close", (code) => {
            if (code !== 0) console.log(output.slice(-4000));
            resolve(code ?? 1);
          });
        });
        assert.equal(exitCode, 0);

        // Lo que la app hizo quedó en SQL Server.
        const stored = await pool
          .request()
          .input("id", sql.UniqueIdentifier, people.dario.id)
          .query("SELECT GroupID, ActivityGroupID FROM SaludULV.Members WHERE UserUUID = @id");
        assert.deepEqual(stored.recordset[0], { GroupID: otherArea, ActivityGroupID: null });
      },
    );

    it("hay tres grupos de actividad iniciales", async () => {
      const body = await (await request("GET", "/groups/activity", "carla")).json();
      const names = body.data.map((group: any) => group.name);
      for (const name of ["Running", "Caminata", "Ciclismo"]) {
        assert.ok(names.includes(name), name);
      }
    });
  },
);
