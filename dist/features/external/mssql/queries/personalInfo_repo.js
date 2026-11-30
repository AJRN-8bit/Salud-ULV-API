"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mssql_1 = __importDefault(require("mssql"));
const personalInfo_ts_1 = require("../../../../core/models/personalInfo.js");
const config_ts_1 = require("../config.js");
// UC-502: usa las columnas que ya existen en SaludULV.Members (no hay migración).
class PersonalInfoRepo {
    async save(userUUID, info, age) {
        await config_ts_1.database.connect();
        await config_ts_1.database
            .request()
            .input("UserUUID", mssql_1.default.UniqueIdentifier, userUUID)
            .input("Gender", mssql_1.default.NVarChar(15), info.gender)
            // Como texto: es un día de calendario y no debe moverse por la zona horaria.
            .input("DateOfBirth", mssql_1.default.Char(10), info.dateOfBirth)
            .input("Age", mssql_1.default.TinyInt, age)
            // Una cuenta sin fila de miembro (registro a medias) la recibe aquí.
            .query(`
        SET XACT_ABORT ON;
        BEGIN TRANSACTION;
        UPDATE SaludULV.Members WITH (UPDLOCK, HOLDLOCK)
        SET Gender = @Gender, DateOfBirth = CONVERT(DATE, @DateOfBirth, 23), Age = @Age
        WHERE UserUUID = @UserUUID;
        IF @@ROWCOUNT = 0
          INSERT INTO SaludULV.Members (UserUUID, Gender, DateOfBirth, Age)
          VALUES (@UserUUID, @Gender, CONVERT(DATE, @DateOfBirth, 23), @Age);
        COMMIT TRANSACTION;
      `);
    }
    async find(userUUID) {
        await config_ts_1.database.connect();
        const result = await config_ts_1.database
            .request()
            .input("UserUUID", mssql_1.default.UniqueIdentifier, userUUID)
            .query(`
        SELECT TOP 1 Gender, CONVERT(CHAR(10), DateOfBirth, 23) AS DateOfBirth
        FROM SaludULV.Members WHERE UserUUID = @UserUUID;
      `);
        const row = result.recordset[0];
        // Un valor antiguo que la app no conoce se trata como no ingresado.
        const gender = personalInfo_ts_1.GENDERS.includes(row?.Gender) ? row.Gender : null;
        return { gender, dateOfBirth: row?.DateOfBirth ?? null };
    }
}
exports.default = PersonalInfoRepo;
//# sourceMappingURL=personalInfo_repo.js.map