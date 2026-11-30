import sql from "mssql";
import type { IPersonalInfoRepo } from "../../../../core/application/repositories/repos/personalInfo_repo.ts";
import { GENDERS, type Gender, type IPersonalInfo, type IStoredPersonalInfo } from "../../../../core/models/personalInfo.ts";
import { database } from "../config.ts";

// UC-502: usa las columnas que ya existen en SaludULV.Members (no hay migración).
export default class PersonalInfoRepo implements IPersonalInfoRepo {
  async save(userUUID: string, info: IPersonalInfo, age: number): Promise<void> {
    await database.connect();
    await database
      .request()
      .input("UserUUID", sql.UniqueIdentifier, userUUID)
      .input("Gender", sql.NVarChar(15), info.gender)
      // Como texto: es un día de calendario y no debe moverse por la zona horaria.
      .input("DateOfBirth", sql.Char(10), info.dateOfBirth)
      .input("Age", sql.TinyInt, age)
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

  async find(userUUID: string): Promise<IStoredPersonalInfo> {
    await database.connect();
    const result = await database
      .request()
      .input("UserUUID", sql.UniqueIdentifier, userUUID)
      .query(`
        SELECT TOP 1 Gender, CONVERT(CHAR(10), DateOfBirth, 23) AS DateOfBirth
        FROM SaludULV.Members WHERE UserUUID = @UserUUID;
      `);
    const row = result.recordset[0];
    // Un valor antiguo que la app no conoce se trata como no ingresado.
    const gender = GENDERS.includes(row?.Gender) ? (row.Gender as Gender) : null;
    return { gender, dateOfBirth: row?.DateOfBirth ?? null };
  }
}
