"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mssql_1 = __importDefault(require("mssql"));
const config_ts_1 = require("../config.js");
const COMMON = [
    ["DurationMs", mssql_1.default.BigInt, (a) => a.durationMs],
    ["CaloriesBurned", mssql_1.default.Decimal(10, 2), (a) => a.caloriesBurned],
    ["Distance", mssql_1.default.Decimal(12, 3), (a) => a.distance],
    ["AvgPace", mssql_1.default.Decimal(12, 3), (a) => a.avgPace],
    ["ElevationGain", mssql_1.default.Decimal(12, 3), (a) => a.elevationGain],
    ["AvgCadence", mssql_1.default.Decimal(12, 3), (a) => a.avgCadence],
    ["HeartRate", mssql_1.default.Decimal(8, 2), (a) => a.heartRate],
];
const SPEEDS = [
    ["Speed", mssql_1.default.Decimal(10, 3), (a) => a.speed],
    ["AvgSpeed", mssql_1.default.Decimal(10, 3), (a) => a.avgSpeed],
];
// Nombres constantes de este archivo (nunca datos de la petición).
const TABLES = {
    walk: {
        table: "SaludULV.WalkActivities",
        columns: [
            ...COMMON,
            ["Steps", mssql_1.default.Int, (a) => a.steps],
            ["AvgSteps", mssql_1.default.Decimal(12, 3), (a) => a.avgSteps],
            ["RecordingMode", mssql_1.default.NVarChar(10), (a) => a.recordingMode ?? "manual"],
        ],
    },
    running: { table: "SaludULV.RunningActivities", columns: [...COMMON, ...SPEEDS] },
    cycling: {
        table: "SaludULV.CyclingActivities",
        columns: [...COMMON, ...SPEEDS, ["AvgElevationGain", mssql_1.default.Decimal(12, 3), (a) => a.avgElevationGain]],
    },
};
class ActivityRepo {
    async save(type, activity) {
        const { table, columns } = TABLES[type];
        await config_ts_1.database.connect();
        const request = config_ts_1.database
            .request()
            .input("ActivityID", mssql_1.default.UniqueIdentifier, activity.activityID)
            .input("UserUUID", mssql_1.default.UniqueIdentifier, activity.userUUID)
            // Como texto para conservar el desfase del teléfono.
            .input("RegisteredAt", mssql_1.default.NVarChar(40), activity.registeredAt);
        for (const [name, columnType, value] of columns) {
            request.input(name, columnType, value(activity));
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
    async delete(type, activityID, userUUID) {
        await config_ts_1.database.connect();
        await config_ts_1.database
            .request()
            .input("ActivityID", mssql_1.default.UniqueIdentifier, activityID)
            .input("UserUUID", mssql_1.default.UniqueIdentifier, userUUID)
            .query(`DELETE FROM ${TABLES[type].table} WHERE ActivityID = @ActivityID AND UserUUID = @UserUUID;`);
    }
}
exports.default = ActivityRepo;
//# sourceMappingURL=activity_repo.js.map