import type { IGroupMembershipRepo } from "../../../../core/application/repositories/repos/groupMemberships_repo.ts";
import type { IGroupMembership } from "../../../../core/models/groupMembership.ts";
import { database } from "../config.ts";

// UC-501 (web): solo lectura, con columnas que ya existen (db_groups.sql y
// db_activities.sql). Sin datos personales: el panel los une por matrícula con
// los que ya recibe en /admin/users.
export default class GroupMembershipRepo implements IGroupMembershipRepo {
  async listMemberships(): Promise<IGroupMembership[]> {
    // Abre (o reutiliza) la conexión compartida.
    await database.connect();
    // CROSS APPLY: una fila por cuenta aunque Members tuviera repetidos.
    // Estilo 126: la fecha viaja en ISO 8601 con su desfase.
    const result = await database.request().query(`
      SELECT u.UserCode, m.GroupID, CONVERT(VARCHAR(33), m.GroupSince, 126) AS GroupSince,
             m.ActivityGroupID, CONVERT(VARCHAR(33), m.ActivityGroupSince, 126) AS ActivityGroupSince
      FROM SaludULV.Users u
      CROSS APPLY (
        SELECT TOP 1 GroupID, GroupSince, ActivityGroupID, ActivityGroupSince
        FROM SaludULV.Members WHERE UserUUID = u.UserUUID
      ) m
      WHERE m.GroupID IS NOT NULL OR m.ActivityGroupID IS NOT NULL
      ORDER BY u.UserCode;
    `);

    return result.recordset.map((row: Record<string, any>): IGroupMembership => ({
      userCode: row.UserCode,
      groupID: row.GroupID ?? null,
      groupSince: row.GroupSince ?? null,
      activityGroupID: row.ActivityGroupID ?? null,
      activityGroupSince: row.ActivityGroupSince ?? null,
    }));
  }
}
