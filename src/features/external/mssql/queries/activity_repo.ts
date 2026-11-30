import sql from "mssql";
import type { ActivitySaveOutcome, IActivityRepo } from "../../../../core/application/repositories/repos/activity_repo.ts";
import type { ActivityType, IActivity } from "../../../../core/models/activities.ts";
import { database } from "../config.ts";

type Column = [name: string, type: sql.ISqlType | (() => sql.ISqlType), value: (a: IActivity) => unknown];

const COMMON: Column[] = [
  ["DurationMs", sql.BigInt, (a) => a.durationMs],
  ["CaloriesBurned", sql.Decimal(10, 2), (a) => a.caloriesBurned],
  ["Distance", sql.Decimal(12, 3), (a) => a.distance],
  ["AvgPace", sql.Decimal(12, 3), (a) => a.avgPace],
  ["ElevationGain", sql.Decimal(12, 3), (a) => a.elevationGain],
  ["AvgCadence", sql.Decimal(12, 3), (a) => a.avgCadence],
  ["HeartRate", sql.Decimal(8, 2), (a) => a.heartRate],
];

const SPEEDS: Column[] = [
  ["Speed", sql.Decimal(10, 3), (a) => a.speed],
  ["AvgSpeed", sql.Decimal(10, 3), (a) => a.avgSpeed],
];

// Nombres constantes de este archivo (nunca datos de la petición).
const TABLES: Record<ActivityType, { table: string; columns: Column[] }> = {
  walk: {
    table: "SaludULV.WalkActivities",
    columns: [
      ...COMMON,
      ["Steps", sql.Int, (a) => a.steps],
      ["AvgSteps", sql.Decimal(12, 3), (a) => a.avgSteps],
      ["RecordingMode", sql.NVarChar(10), (a) => a.recordingMode ?? "manual"],
    ],
  },
  running: { table: "SaludULV.RunningActivities", columns: [...COMMON, ...SPEEDS] },
  cycling: {
    table: "SaludULV.CyclingActivities",
    columns: [...COMMON, ...SPEEDS, ["AvgElevationGain", sql.Decimal(12, 3), (a) => a.avgElevationGain]],
  },
};

export default class ActivityRepo implements IActivityRepo {
  async save(type: ActivityType, activity: IActivity): Promise<ActivitySaveOutcome> {
    const { table, columns } = TABLES[type];
    await database.connect();
    const request = database
      .request()
      .input("ActivityID", sql.UniqueIdentifier, activity.activityID)
      .input("UserUUID", sql.UniqueIdentifier, activity.userUUID)
      // Como texto para conservar el desfase del teléfono.
      .input("RegisteredAt", sql.NVarChar(40), activity.registeredAt);
    for (const [name, columnType, value] of columns) {
      request.input(name, columnType as sql.ISqlType, value(activity));
    }
    const names = columns.map(([name]) => name);

    // UPDLOCK + HOLDLOCK: dos envíos a la vez de la misma actividad no chocan.
    const result = await request.query(`
      SET XACT_ABORT ON;
      BEGIN TRANSACTION;
      DECLARE @owner UNIQUEIDENTIFIER =
        (SELECT UserUUID FROM ${table} WITH (UPDLOCK, HOLDLOCK) WHERE ActivityID = @ActivityID);
      IF @owner IS NULL
        INSERT INTO ${table} (ActivityID, UserUUID, RegisteredAt, ${names.join(", ")})
        VALUES (@ActivityID, @UserUUID, CAST(@RegisteredAt AS DATETIMEOFFSET(3)), ${names.map((n) => `@${n}`).join(", ")});
      COMMIT TRANSACTION;
      SELECT CASE WHEN @owner IS NULL THEN 'created'
                  WHEN @owner = @UserUUID THEN 'duplicate'
                  ELSE 'taken' END AS outcome;
    `);
    return result.recordset[0].outcome;
  }

  async delete(type: ActivityType, activityID: string, userUUID: string): Promise<void> {
    await database.connect();
    await database
      .request()
      .input("ActivityID", sql.UniqueIdentifier, activityID)
      .input("UserUUID", sql.UniqueIdentifier, userUUID)
      .query(`DELETE FROM ${TABLES[type].table} WHERE ActivityID = @ActivityID AND UserUUID = @UserUUID;`);
  }
}
