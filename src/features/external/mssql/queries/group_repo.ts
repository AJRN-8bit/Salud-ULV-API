import type { IGroupRepo } from "../../../../core/application/repositories/repos/groups_repo.ts";
import {
  Group,
  type ActivityType,
  type IActivityGroup,
  type IGroup,
  type IRoster,
} from "../../../../core/models/groups.ts";
import {
  currentPeriods,
  progressSeries,
  memberEffort,
  memberTotals,
  type IActivityDay,
} from "../../../../core/application/usecases/group/progressPeriods.ts";
import { groupsForType } from "../../../../core/application/usecases/group/groupsForType.ts";
import { ACTIVITY_TYPES } from "../../../../core/models/activities.ts";
import { GroupDTO } from "../../../DTOs/groupDTO.ts";
import { UserDTO } from "../../../DTOs/userDTO.ts";
import { database } from "../config.ts";
import sql from "mssql";

// UC-401 (cambios): consultas recursivas del árbol (SaludULV.Groups), unión de
// una sola vez, integrantes con su sumatoria semanal y grupos de actividad.
// Ver db_groups.sql.

// UC-402: las cifras salen de las actividades individuales. Nombres constantes
// de este archivo (nunca datos de la petición), así que pueden ir en la consulta.
const ACTIVITY_TABLES: Record<ActivityType, { table: string; steps: string }> = {
  walk: { table: "SaludULV.WalkActivities", steps: "SUM(CAST(A.Steps AS BIGINT))" },
  running: { table: "SaludULV.RunningActivities", steps: "0" },
  cycling: { table: "SaludULV.CyclingActivities", steps: "0" },
};

// La semana, el mes y el año en curso son los de la universidad, no los del servidor.
const TIME_ZONE = "Central Standard Time (Mexico)";

function toActivityGroup(row: Record<string, any>): IActivityGroup {
  return {
    activityGroupID: row.ActivityGroupID,
    name: row.Name,
    description: row.Description ?? "",
    activityType: row.ActivityType,
  };
}

export default class GroupRepo implements IGroupRepo {
  private async run<T>(work: () => Promise<T>): Promise<T> {
    try {
      await database.connect();
      return await work();
    } catch (error) {
      throw new Error(`${error}`);
    } finally {
      await database.close();
    }
  }

  async userExists(userUUID: string): Promise<boolean> {
    return this.run(async () => {
      const result = await database
        .request()
        .input("userUUID", sql.UniqueIdentifier, userUUID).query(`
                    SELECT CASE WHEN EXISTS
                    (SELECT 1 FROM SaludULV.Users WHERE UserUUID = @userUUID)
                    THEN 1
                    ELSE 0
                    END AS userExists
                `);
      return result.recordset[0].userExists === 1;
    });
  }

  async getGroupTree(): Promise<IGroup[]> {
    return this.run(async () => {
      // Recorre el árbol desde las raíces activas: lo que cuelga de un grupo
      // desactivado no aparece. IsJoinable ya no depende de ser el último nivel.
      const result = await database.request().query(`
          WITH Tree AS (
            SELECT GroupID, ParentGroupID, TypeID, Name, Description,
                   LevelName, IsJoinable, 0 AS Depth
            FROM SaludULV.Groups
            WHERE ParentGroupID IS NULL AND IsActive = 1
            UNION ALL
            SELECT g.GroupID, g.ParentGroupID, g.TypeID, g.Name, g.Description,
                   g.LevelName, g.IsJoinable, t.Depth + 1
            FROM SaludULV.Groups g
            INNER JOIN Tree t ON g.ParentGroupID = t.GroupID
            WHERE g.IsActive = 1
          )
          SELECT GroupID, ParentGroupID, TypeID, Name, Description,
                 LevelName, IsJoinable
          FROM Tree
          ORDER BY Depth, Name;
        `);

      return result.recordset.map(
        (row: any): Group => GroupDTO.fromMap(row).toDomain(),
      );
    });
  }

  async getGroupsList(typeID: number): Promise<IGroup[] | null> {
    if (typeID !== 1 && typeID !== 2) return null;
    return groupsForType(await this.getGroupTree(), typeID);
  }

  async getGroupChain(groupID: number): Promise<IGroup[]> {
    return this.run(async () => {
      // Sube del grupo pedido hasta la raíz.
      const result = await database
        .request()
        .input("groupID", sql.Int, groupID).query(`
          WITH Chain AS (
            SELECT GroupID, ParentGroupID, TypeID, Name, Description,
                   LevelName, 0 AS Depth
            FROM SaludULV.Groups
            WHERE GroupID = @groupID
            UNION ALL
            SELECT p.GroupID, p.ParentGroupID, p.TypeID, p.Name, p.Description,
                   p.LevelName, c.Depth + 1
            FROM SaludULV.Groups p
            INNER JOIN Chain c ON c.ParentGroupID = p.GroupID
          )
          SELECT GroupID, ParentGroupID, TypeID, Name, Description, LevelName
          FROM Chain
          ORDER BY Depth DESC;
        `);

      return result.recordset.map(
        (row: any): Group => GroupDTO.fromMap(row).toDomain(),
      );
    });
  }

  async addMember(groupID: number, userUUID: string): Promise<boolean> {
    return this.run(async () => {
      // "AND GroupID IS NULL": una persona se une una sola vez, incluso si
      // llegan dos peticiones a la vez.
      const result = await database
        .request()
        .input("userUUID", sql.UniqueIdentifier, userUUID)
        .input("groupID", sql.Int, groupID).query(`
          UPDATE SaludULV.Members
          SET GroupID = @groupID, GroupSince = SYSDATETIMEOFFSET()
          WHERE UserUUID = @userUUID AND GroupID IS NULL;
        `);
      return (result.rowsAffected[0] ?? 0) > 0;
    });
  }

  async getUserGroupID(userUUID: string): Promise<number | null> {
    return this.run(async () => {
      const result = await database
        .request()
        .input("userUUID", sql.UniqueIdentifier, userUUID).query(`
          SELECT GroupID FROM SaludULV.Members WHERE UserUUID = @userUUID;
        `);
      return result.recordset[0]?.GroupID ?? null;
    });
  }

  async getGroupRoster(groupID: number): Promise<IRoster> {
    return this.roster("GroupID", groupID, ACTIVITY_TYPES);
  }

  async getLowerLevelGroups(groupID: number): Promise<IGroup[] | null> {
    return this.run(async () => {
      const result = await database.request().input("groupID", sql.Int, groupID)
        .query(`
          SELECT child.GroupID, child.Name, child.Description
          FROM SaludULV.Groups child
          WHERE child.ParentGroupID = @groupID AND child.IsActive = 1
          ORDER BY child.Name;
        `);

      return result.recordset.map(
        (row: any): Group => GroupDTO.fromMap(row).toDomain(),
      );
    });
  }

  async getActivityGroups(): Promise<IActivityGroup[]> {
    return this.run(async () => {
      const result = await database.request().query(`
          SELECT ActivityGroupID, Name, Description, ActivityType
          FROM SaludULV.ActivityGroups
          WHERE IsActive = 1
          ORDER BY ActivityGroupID;
        `);
      return result.recordset.map(toActivityGroup);
    });
  }

  async getActivityGroup(
    activityGroupID: number,
  ): Promise<IActivityGroup | null> {
    return this.run(async () => {
      const result = await database
        .request()
        .input("id", sql.Int, activityGroupID).query(`
          SELECT ActivityGroupID, Name, Description, ActivityType
          FROM SaludULV.ActivityGroups
          WHERE ActivityGroupID = @id;
        `);
      const row = result.recordset[0];
      return row ? toActivityGroup(row) : null;
    });
  }

  async getUserActivityGroupID(userUUID: string): Promise<number | null> {
    return this.run(async () => {
      const result = await database
        .request()
        .input("userUUID", sql.UniqueIdentifier, userUUID).query(`
          SELECT ActivityGroupID FROM SaludULV.Members
          WHERE UserUUID = @userUUID;
        `);
      return result.recordset[0]?.ActivityGroupID ?? null;
    });
  }

  async setActivityGroup(
    userUUID: string,
    activityGroupID: number | null,
  ): Promise<boolean> {
    return this.run(async () => {
      const result = await database
        .request()
        .input("userUUID", sql.UniqueIdentifier, userUUID)
        .input("activityGroupID", sql.Int, activityGroupID).query(`
          UPDATE SaludULV.Members
          SET ActivityGroupSince = CASE
                WHEN @activityGroupID IS NULL THEN NULL
                WHEN ActivityGroupID = @activityGroupID THEN ActivityGroupSince
                ELSE SYSDATETIMEOFFSET() END,
              ActivityGroupID = @activityGroupID
          WHERE UserUUID = @userUUID;
        `);
      return (result.rowsAffected[0] ?? 0) > 0;
    });
  }

  async getActivityGroupRoster(
    activityGroup: IActivityGroup,
  ): Promise<IRoster> {
    return this.roster("ActivityGroupID", activityGroup.activityGroupID, [
      activityGroup.activityType,
    ]);
  }

  // Integrantes de un grupo con sus cifras de la semana, el mes y el año en
  // curso. Solo cuenta lo hecho desde que cada quien está en el grupo.
  private async roster(
    membership: "GroupID" | "ActivityGroupID",
    id: number,
    types: readonly ActivityType[],
  ): Promise<IRoster> {
    const since = membership === "GroupID" ? "GroupSince" : "ActivityGroupSince";

    return this.run(async () => {
      const people = await database.request().input("id", sql.Int, id).query(`
          SELECT U.UserUUID, U.UserCode, U.Firstname, U.Surname, U.Lastname,
                 U.Email, U.CreatedAt
          FROM SaludULV.Users U
          INNER JOIN SaludULV.Members M ON M.UserUUID = U.UserUUID
          WHERE M.${membership} = @id
          ORDER BY U.Firstname, U.Surname, U.Lastname;

          SELECT CONVERT(CHAR(10), CAST(SYSDATETIMEOFFSET() AT TIME ZONE '${TIME_ZONE}' AS DATE), 23) AS Today;
        `);
      const [users = [], todayRows = []] = people.recordsets as unknown as Record<string, any>[][];
      const periods = currentPeriods(todayRows[0]!.Today);
      // El año cubre al mes; solo la semana puede salirse por un extremo.
      const from = periods.week.start < periods.year.start ? periods.week.start : periods.year.start;
      const to = periods.week.end > periods.year.end ? periods.week.end : periods.year.end;

      const queries = types.map((type) => `
          SELECT '${type}' AS Type, A.UserUUID,
                 CONVERT(CHAR(10), CAST(A.RegisteredAt AS DATE), 23) AS Day,
                 SUM(A.Distance) AS Distance, ${ACTIVITY_TABLES[type].steps} AS Steps,
                 SUM(A.DurationMs) AS DurationMs, SUM(A.CaloriesBurned) AS Calories
          FROM ${ACTIVITY_TABLES[type].table} A
          INNER JOIN SaludULV.Members M ON M.UserUUID = A.UserUUID
          WHERE M.${membership} = @id
            AND CAST(A.RegisteredAt AS DATE) BETWEEN @from AND @to
            AND (M.${since} IS NULL OR A.RegisteredAt >= M.${since})
          GROUP BY A.UserUUID, CAST(A.RegisteredAt AS DATE)`);
      const result = await database
        .request()
        .input("id", sql.Int, id)
        .input("from", sql.NVarChar(10), from)
        .input("to", sql.NVarChar(10), to)
        .query(queries.join(" UNION ALL "));

      const rows: IActivityDay[] = result.recordset.map((row: any) => ({
        userUUID: row.UserUUID,
        type: row.Type,
        date: row.Day,
        distance: Number(row.Distance),
        // BIGINT llega como texto desde el controlador de SQL Server.
        steps: Number(row.Steps),
        durationMs: Number(row.DurationMs),
        calories: Number(row.Calories),
      }));

      return {
        ...periods,
        types,
        members: users.map((user) => ({
          ...UserDTO.fromMap(user).toDomain(),
          totals: memberTotals(user.UserUUID, rows, types, periods),
          effort: memberEffort(user.UserUUID, rows, types, periods),
        })),
        ...progressSeries(rows, types, periods),
      };
    });
  }
}
