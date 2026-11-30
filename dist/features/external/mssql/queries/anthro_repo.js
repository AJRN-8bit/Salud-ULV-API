"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mssql_1 = __importDefault(require("mssql"));
const config_ts_1 = require("../config.js");
const anthropometicDto_ts_1 = require("../../../DTOs/anthropometicDto.js");
class AnthroRepo {
    async save(data) {
        try {
            await config_ts_1.database.connect();
            await config_ts_1.database
                .request()
                .input("anthroID", mssql_1.default.UniqueIdentifier, data.anthropometricID)
                .input("userUUID", mssql_1.default.UniqueIdentifier, data.userUUID)
                .input("height", mssql_1.default.Decimal(5, 2), data.height)
                .input("weight", mssql_1.default.Decimal(5, 2), data.weight)
                .input("smm", mssql_1.default.Decimal(5, 2), data.smm)
                .input("fatMass", mssql_1.default.Decimal(5, 2), data.fatMass)
                .input("bodyFatPercentage", mssql_1.default.Decimal(5, 2), data.bodyFatPercentage)
                .input("bmi", mssql_1.default.Decimal(5, 2), data.bmi)
                .input("whr", mssql_1.default.Decimal(5, 2), data.whr)
                .input("registeredAt", mssql_1.default.DateTime2, data.registeredAt).query(`
              -- Si el registro ya había llegado solo con los datos básicos
              -- (avanzados en 0), se completan. Un registro que ya tiene
              -- datos avanzados no se modifica.
              UPDATE SaludULV.Anthropometrics
              SET SMM = @smm, FatMass = @fatMass,
                  BodyFatPercentage = @bodyFatPercentage, WHR = @whr
              WHERE AnthropometricID = @anthroID AND UserUUID = @userUUID
                AND SMM = 0 AND FatMass = 0
                AND BodyFatPercentage = 0 AND WHR = 0;

              IF NOT EXISTS (
                SELECT 1 FROM SaludULV.Anthropometrics
                WHERE AnthropometricID = @anthroID AND UserUUID = @userUUID
              )
              INSERT INTO SaludULV.Anthropometrics
                (AnthropometricID, UserUUID, Height, Weight, SMM, FatMass,
                 BodyFatPercentage, BMI, WHR, RegisteredAt)
              VALUES
                (@anthroID, @userUUID, @height, @weight, @smm, @fatMass,
                 @bodyFatPercentage, @bmi, @whr, @registeredAt);
            `);
            // console.log("Data saved");
        }
        catch (error) {
            throw new Error(`${error}`);
        }
        finally {
            await config_ts_1.database.close();
        }
    }
    async getAllData() {
        try {
            await config_ts_1.database.connect();
            const results = await config_ts_1.database.query("SELECT u.UserCode, a.Height, a.Weight, a.SMM, a.FatMass, a.BodyFatPercentage, a.BMI, a.WHR, a.RegisteredAt FROM SaludULV.Anthropometrics a INNER JOIN SaludULV.Users u ON u.UserUUID = a.UserUUID");
            const rows = results.recordset || results;
            if (!rows || rows.length === 0) {
                return null;
            }
            const data = rows.map((row) => anthropometicDto_ts_1.AnthropometricDto.fromMap(row).toDomain());
            // console.log(`In db: ${data?.toString()}`);
            return data;
        }
        catch (error) {
            throw new Error(`${error}`);
        }
        finally {
            await config_ts_1.database.close();
        }
    }
    async getAllByUserCode(userID) {
        try {
            await config_ts_1.database.connect();
            const results = await config_ts_1.database
                .request()
                .input("userCode", mssql_1.default.NVarChar, userID)
                .query(`SELECT u.UserCode, a.Height, a.Weight, a.SMM, a.FatMass, a.BodyFatPercentage, a.BMI, a.WHR, a.RegisteredAt
                FROM SaludULV.Anthropometrics a
                INNER JOIN SaludULV.Users u ON u.UserUUID = a.UserUUID
                WHERE u.UserCode = @userCode`);
            const rows = results.recordset || results;
            if (!rows || rows.length === 0) {
                return null;
            }
            const data = rows.map((row) => anthropometicDto_ts_1.AnthropometricDto.fromMap(row).toDomain());
            // console.log(`In db: ${data?.toString()}`);
            return data;
        }
        catch (error) {
            throw new Error(`${error}`);
        }
        finally {
            await config_ts_1.database.close();
        }
    }
    async getAllByCodeAndField(userCode, field) {
        return null;
    }
}
exports.default = AnthroRepo;
//# sourceMappingURL=anthro_repo.js.map