"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mssql_1 = __importDefault(require("mssql"));
const config_ts_1 = require("../config.js");
// UC web "Consultar usuarios": solo lectura, con columnas que ya existen.
class UserSummaryRepo {
    async listAll() {
        // Abre (o reutiliza) la conexión compartida.
        await config_ts_1.database.connect();
        // OUTER APPLY: una fila por cuenta aunque Members tuviera repetidos o ninguno.
        const result = await config_ts_1.database.request().query(`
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
    async findByCode(userCode) {
        await config_ts_1.database.connect();
        const result = await config_ts_1.database.request()
            .input("UserCode", mssql_1.default.NVarChar(10), userCode)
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
        const row = result.recordset[0];
        return row ? { ...toSummary(row), email: row.Email ?? "", isAdmin: row.IsAdmin === 1 } : null;
    }
}
exports.default = UserSummaryRepo;
function toSummary(row) {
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
//# sourceMappingURL=userSummary_repo.js.map