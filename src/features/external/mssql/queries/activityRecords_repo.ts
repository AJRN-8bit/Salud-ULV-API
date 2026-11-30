import type { IActivityRecordsRepo } from "../../../../core/application/repositories/repos/activityRecords_repo.ts";
import type { ActivityType } from "../../../../core/models/activities.ts";
import type { IActivityRecord } from "../../../../core/models/activityRecord.ts";
import sql from "mssql";
import { database } from "../config.ts";

// Nombres constantes de este archivo (nunca datos de la petición).
const TABLES: Record<ActivityType, { table: string; columns: string }> = {
  walk: { table: "SaludULV.WalkActivities", columns: "a.Steps, a.AvgSteps, a.RecordingMode" },
  running: { table: "SaludULV.RunningActivities", columns: "a.Speed, a.AvgSpeed" },
  cycling: { table: "SaludULV.CyclingActivities", columns: "a.Speed, a.AvgSpeed, a.AvgElevationGain" },
};

// UC web "Consultar actividades físicas": solo lectura.
export default class ActivityRecordsRepo implements IActivityRecordsRepo {
  async listByType(type: ActivityType, userCode?: string): Promise<IActivityRecord[]> {
    const { table, columns } = TABLES[type];
    await database.connect();
    // Estilo 126: conserva el desfase con el que el teléfono registró la actividad.
    const request = database.request();
    // UC-202: la matrícula va como parámetro, nunca dentro del texto de la consulta.
    // Se compara contra undefined: un texto vacío no debe devolver las de todos.
    const onlyUser = userCode !== undefined;
    if (onlyUser) request.input("UserCode", sql.NVarChar(10), userCode);
    const result = await request.query(`
      SELECT u.UserCode, u.Firstname, u.Surname, u.Lastname,
             m.Gender, CONVERT(CHAR(10), m.DateOfBirth, 23) AS DateOfBirth, m.Age,
             t.Name AS MemberType, m.GroupID, g.Name AS GroupName,
             CONVERT(VARCHAR(33), a.RegisteredAt, 126) AS RegisteredAt,
             a.DurationMs, a.CaloriesBurned, a.Distance, a.AvgPace, a.ElevationGain,
             a.AvgCadence, a.HeartRate, ${columns}
      FROM ${table} a
      INNER JOIN SaludULV.Users u ON u.UserUUID = a.UserUUID
      OUTER APPLY (
        SELECT TOP 1 Gender, DateOfBirth, Age, TypeID, GroupID
        FROM SaludULV.Members WHERE UserUUID = u.UserUUID
      ) m
      LEFT JOIN SaludULV.MemberType t ON t.TypeID = m.TypeID
      LEFT JOIN SaludULV.Groups g ON g.GroupID = m.GroupID
      ${onlyUser ? "WHERE u.UserCode = @UserCode" : ""}
      ORDER BY a.RegisteredAt DESC, u.UserCode;
    `);

    return result.recordset.map((row: Record<string, any>) => toRecord(type, row));
  }
}

function toRecord(type: ActivityType, row: Record<string, any>): IActivityRecord {
  const record: IActivityRecord = {
    userCode: row.UserCode,
    firstname: row.Firstname ?? "",
    surname: row.Surname ?? "",
    lastname: row.Lastname ?? "",
    gender: row.Gender ?? null,
    dateOfBirth: row.DateOfBirth ?? null,
    age: row.Age ?? null,
    memberType: row.MemberType ?? null,
    groupID: row.GroupID ?? null,
    groupName: row.GroupName ?? null,
    registeredAt: row.RegisteredAt,
    // BIGINT llega como texto.
    durationMs: Number(row.DurationMs),
    caloriesBurned: Number(row.CaloriesBurned),
    distance: Number(row.Distance),
    avgPace: Number(row.AvgPace),
    elevationGain: Number(row.ElevationGain),
    avgCadence: Number(row.AvgCadence),
    heartRate: row.HeartRate == null ? null : Number(row.HeartRate),
  };

  if (type === "walk") {
    return {
      ...record,
      steps: Number(row.Steps),
      avgSteps: Number(row.AvgSteps),
      recordingMode: row.RecordingMode,
    };
  }

  const speeds = { ...record, speed: Number(row.Speed), avgSpeed: Number(row.AvgSpeed) };
  return type === "running" ? speeds : { ...speeds, avgElevationGain: Number(row.AvgElevationGain) };
}
