import type { IUserSummaryRepo } from "../../../../core/application/repositories/repos/userSummary_repo.ts";
import type { IUserProfileRepo } from "../../../../core/application/repositories/repos/userProfile_repo.ts";
import type { IUserProfile } from "../../../../core/models/userDetail.ts";
import type { IUserSummary } from "../../../../core/models/userSummary.ts";
import sql from "mssql";
import { database } from "../config.ts";

// UC web "Consultar usuarios": solo lectura, con columnas que ya existen.
export default class UserSummaryRepo implements IUserSummaryRepo, IUserProfileRepo {
  async listAll(): Promise<IUserSummary[]> {
    // Abre (o reutiliza) la conexión compartida.
    await database.connect();
    // OUTER APPLY: una fila por cuenta aunque Members tuviera repetidos o ninguno.
    const result = await database.request().query(`
      SELECT u.UserCode, u.Firstname, u.Surname, u.Lastname, u.CreatedAt,
             m.Gender, CONVERT(CHAR(10), m.DateOfBirth, 23) AS DateOfBirth, m.Age,
             t.Name AS MemberType, m.GroupID, g.Name AS GroupName
      FROM SaludULV.Users u
      OUTER APPLY (
        SELECT TOP 1 Gender, DateOfBirth, Age, TypeID, GroupID
        FROM SaludULV.Members WHERE UserUUID = u.UserUUID
      ) m
      LEFT JOIN SaludULV.MemberType t ON t.TypeID = m.TypeID
      LEFT JOIN SaludULV.Groups g ON g.GroupID = m.GroupID
      ORDER BY u.UserCode;
    `);

    // Cada fila de SQL se convierte al modelo; lo vacío queda como null o "".
    return result.recordset.map(toSummary);
  }

  // UC-202 (web): una sola cuenta, con su correo.
  async findByCode(userCode: string): Promise<IUserProfile | null> {
    await database.connect();
    const result = await database.request()
      .input("UserCode", sql.NVarChar(10), userCode)
      .query(`
        SELECT u.UserCode, u.Firstname, u.Surname, u.Lastname, u.CreatedAt, u.Email,
               m.Gender, CONVERT(CHAR(10), m.DateOfBirth, 23) AS DateOfBirth, m.Age,
               t.Name AS MemberType, m.GroupID, g.Name AS GroupName,
               CASE WHEN EXISTS (
                 SELECT 1 FROM SaludULV.UserRoles ur
                 INNER JOIN SaludULV.Roles r ON r.RoleID = ur.RoleID
                 WHERE ur.UserUUID = u.UserUUID AND r.Name = N'Admin'
               ) THEN 1 ELSE 0 END AS IsAdmin
        FROM SaludULV.Users u
        OUTER APPLY (
          SELECT TOP 1 Gender, DateOfBirth, Age, TypeID, GroupID
          FROM SaludULV.Members WHERE UserUUID = u.UserUUID
        ) m
        LEFT JOIN SaludULV.MemberType t ON t.TypeID = m.TypeID
        LEFT JOIN SaludULV.Groups g ON g.GroupID = m.GroupID
        WHERE u.UserCode = @UserCode;
      `);

    const row = result.recordset[0] as Record<string, any> | undefined;
    return row ? { ...toSummary(row), email: row.Email ?? "", isAdmin: row.IsAdmin === 1 } : null;
  }
}

function toSummary(row: Record<string, any>): IUserSummary {
  return {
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
    registeredAt: row.CreatedAt ? new Date(row.CreatedAt).toISOString() : null,
  };
}
