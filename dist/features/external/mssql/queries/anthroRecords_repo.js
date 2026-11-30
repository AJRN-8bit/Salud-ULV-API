"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mssql_1 = __importDefault(require("mssql"));
const config_ts_1 = require("../config.js");
// UC-301 (web): solo lectura, con columnas que ya existen.
class AnthroRecordRepo {
    async listAll(userCode) {
        // Abre (o reutiliza) la conexión compartida.
        await config_ts_1.database.connect();
        // OUTER APPLY: una fila por registro aunque Members tuviera repetidos o ninguno.
        const request = config_ts_1.database.request();
        // UC-202: la matrícula va como parámetro, nunca dentro del texto de la consulta.
        // Se compara contra undefined: un texto vacío no debe devolver los de todos.
        const onlyUser = userCode !== undefined;
        if (onlyUser)
            request.input("UserCode", mssql_1.default.NVarChar(10), userCode);
        const result = await request.query(`
      SELECT a.AnthropometricID, u.UserCode, u.Firstname, u.Surname, u.Lastname,
             m.Gender, CONVERT(CHAR(10), m.DateOfBirth, 23) AS DateOfBirth, m.Age,
             t.Name AS MemberType, m.GroupID, g.Name AS GroupName,
             a.Height, a.Weight, a.SMM, a.FatMass, a.BodyFatPercentage, a.BMI, a.WHR,
             a.RegisteredAt
      FROM SaludULV.Anthropometrics a
      INNER JOIN SaludULV.Users u ON u.UserUUID = a.UserUUID
      OUTER APPLY (
        SELECT TOP 1 Gender, DateOfBirth, Age, TypeID, GroupID
        FROM SaludULV.Members WHERE UserUUID = u.UserUUID
      ) m
      LEFT JOIN SaludULV.MemberType t ON t.TypeID = m.TypeID
      LEFT JOIN SaludULV.Groups g ON g.GroupID = m.GroupID
      ${onlyUser ? "WHERE u.UserCode = @UserCode" : ""}
      ORDER BY a.RegisteredAt DESC;
    `);
        return result.recordset.map((row) => ({
            anthropometricID: row.AnthropometricID,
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
            height: Number(row.Height),
            weight: Number(row.Weight),
            smm: Number(row.SMM),
            fatMass: Number(row.FatMass),
            bodyFatPercentage: Number(row.BodyFatPercentage),
            bmi: Number(row.BMI),
            whr: Number(row.WHR),
            registeredAt: new Date(row.RegisteredAt).toISOString(),
        }));
    }
}
exports.default = AnthroRecordRepo;
//# sourceMappingURL=anthroRecords_repo.js.map