import sql from "mssql";
import { database } from "../config.ts";
import { User, type IUser } from "../../../../core/models/user.ts";
import type { IAuthRepo } from "../../../../core/application/repositories/repos/auth_repo.ts";
import type { MemberInfo } from "../../../../core/models/member.ts";
import {
  FieldTooLongError,
  LastAdminError,
  type UserFieldLimits,
} from "../../../../core/application/usecases/auth/authErrors.ts";
import { lockAdminChanges } from "./adminLock.ts";

// Comparación sin distinguir mayúsculas/minúsculas pase lo que pase con la
// colación de la base (una BD "CS" haría que "Juan@x.com" no encontrara a
// "juan@x.com"). En una BD que ya es "CI" no cambia nada.
const CI = "COLLATE Latin1_General_100_CI_AS";

// SQL Server avisa con 2628 (2019+) u 8152 (anteriores) que un texto no cabe.
const TRUNCATION_ERRORS = new Set([2628, 8152]);
const COLUMN_TO_FIELD: Record<string, keyof UserFieldLimits> = {
  Firstname: "firstname",
  Surname: "surname",
  Lastname: "lastname",
  Email: "email",
  UserCode: "userCode",
};
const LIMITS_TTL_MS = 5 * 60 * 1000;

export default class AuthRepository implements IAuthRepo {
  // -----------------------------------------------------------------------------------------------------------------------------------------
  async registerMember(user: User, password: string): Promise<void> {
    try {
      await database.connect();

      await database
        .request()
        .input("userUUID", sql.UniqueIdentifier, user.userUUID)
        .input("userCode", sql.NVarChar, user.userCode)
        .input("firstname", sql.NVarChar, user.firstname)
        .input("surname", sql.NVarChar, user.surname)
        .input("lastname", sql.NVarChar, user.lastname)
        .input("email", sql.NVarChar, user.email)
        .input("password", sql.NVarChar, password)
        // .input('role', sql.NVarChar, user.role)
        .input("createdAt", sql.DateTime2, user.createdAt)
        .query(`INSERT INTO SaludULV.Users
                (UserUUID, UserCode, Firstname, Surname, Lastname, Email, PasswordHash, CreatedAt)
                VALUES (@userUUID, @userCode, @firstname, @surname, @lastname, @email, @password, @createdAt)`);
    } catch (error) {
      throw new Error(`${error}`);
    } finally {
      await database.close();
    }
  }

  // -----------------------------------------------------------------------------------------------------------------------------------------
  // Alta COMPLETA en una sola transacción: usuario, rol Member y tipo de miembro.
  // Antes eran tres llamadas sueltas; si una fallaba (p. ej. por una petición
  // simultánea) quedaba un usuario sin rol: el registro ya decía "ya existe" y
  // el inicio de sesión devolvía roles=null.
  async registerAccount(
    user: User,
    passwordHash: string,
    typeID: number,
  ): Promise<void> {
    let transaction: sql.Transaction | null = null;
    try {
      await database.connect();
      transaction = new sql.Transaction(database);
      await transaction.begin();

      await new sql.Request(transaction)
        .input("userUUID", sql.UniqueIdentifier, user.userUUID)
        .input("userCode", sql.NVarChar, user.userCode)
        .input("firstname", sql.NVarChar, user.firstname)
        .input("surname", sql.NVarChar, user.surname)
        .input("lastname", sql.NVarChar, user.lastname)
        .input("email", sql.NVarChar, user.email)
        .input("password", sql.NVarChar, passwordHash)
        .input("createdAt", sql.DateTime2, user.createdAt)
        .query(`INSERT INTO SaludULV.Users
                (UserUUID, UserCode, Firstname, Surname, Lastname, Email, PasswordHash, CreatedAt)
                VALUES (@userUUID, @userCode, @firstname, @surname, @lastname, @email, @password, @createdAt)`);

      // El rol se busca por nombre (antes estaba fijo en 2).
      const role = await new sql.Request(transaction)
        .input("userUUID", sql.UniqueIdentifier, user.userUUID)
        .query(`INSERT INTO SaludULV.UserRoles (UserUUID, RoleID)
                SELECT @userUUID, RoleID FROM SaludULV.Roles WHERE Name = N'Member'`);
      if (!role.rowsAffected[0]) {
        throw new Error("Member role is not defined in SaludULV.Roles");
      }

      await new sql.Request(transaction)
        .input("userUUID", sql.UniqueIdentifier, user.userUUID)
        .input("typeID", sql.SmallInt, typeID)
        .query(`INSERT INTO SaludULV.Members (UserUUID, TypeID)
                VALUES (@userUUID, @typeID)`);

      await transaction.commit();
    } catch (error) {
      if (transaction) {
        try {
          await transaction.rollback();
        } catch {
          // la transacción ya estaba cerrada por el error
        }
      }
      throw this.translateError(error);
    } finally {
      await database.close();
    }
  }

  // -----------------------------------------------------------------------------------------------------------------------------------------
  // Cuentas que quedaron a medias (registro interrumpido): sin ningún rol se les
  // asigna Member (nunca Admin) y sin fila de miembro se crea una vacía. Es
  // idempotente y nunca debe impedir el inicio de sesión, por eso no lanza.
  async ensureMemberAccess(userUUID: string): Promise<void> {
    try {
      await database.connect();

      await database.request().input("userUUID", sql.UniqueIdentifier, userUUID)
        .query(`
          IF NOT EXISTS (SELECT 1 FROM SaludULV.UserRoles WHERE UserUUID = @userUUID)
            INSERT INTO SaludULV.UserRoles (UserUUID, RoleID)
            SELECT @userUUID, RoleID FROM SaludULV.Roles WHERE Name = N'Member';

          IF NOT EXISTS (SELECT 1 FROM SaludULV.Members WHERE UserUUID = @userUUID)
            INSERT INTO SaludULV.Members (UserUUID, TypeID) VALUES (@userUUID, NULL);
        `);
    } catch (error) {
      // Una petición simultánea pudo repararla primero (clave duplicada): no es grave.
      console.error(
        `ensureMemberAccess could not complete: ${error instanceof Error ? error.message : error}`,
      );
    } finally {
      await database.close();
    }
  }

  // -----------------------------------------------------------------------------------------------------------------------------------------
  // Medidas reales de las columnas de SaludULV.Users en ESTA base (la de
  // producción puede ser distinta a db_script.sql). Se guardan unos minutos.
  private limits: { value: UserFieldLimits; at: number } | null = null;

  async getUserFieldLimits(): Promise<UserFieldLimits> {
    if (this.limits && Date.now() - this.limits.at < LIMITS_TTL_MS) {
      return this.limits.value;
    }
    try {
      await database.connect();
      const result = await database.request().query(`
        SELECT COLUMN_NAME, CHARACTER_MAXIMUM_LENGTH AS maxLength
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = 'SaludULV' AND TABLE_NAME = 'Users'`);
      const value: UserFieldLimits = {};
      for (const row of result.recordset as {
        COLUMN_NAME: string;
        maxLength: number | null;
      }[]) {
        const field = COLUMN_TO_FIELD[row.COLUMN_NAME];
        // -1 = NVARCHAR(MAX): sin tope
        if (field && row.maxLength && row.maxLength > 0) {
          value[field] = row.maxLength;
        }
      }
      this.limits = { value, at: Date.now() };
      return value;
    } catch (error) {
      throw new Error(`${error}`);
    } finally {
      await database.close();
    }
  }

  // Un texto que no cabe deja de ser un 500 genérico y pasa a ser un error por campo.
  private translateError(error: unknown): Error {
    const failure = error as { number?: number; message?: string } | null;
    if (failure?.number !== undefined && TRUNCATION_ERRORS.has(failure.number)) {
      const column = /column '(\w+)'/.exec(failure.message ?? "")?.[1];
      const field = column ? COLUMN_TO_FIELD[column] : undefined;
      return new FieldTooLongError(field ?? "unknown", this.limits?.value[field as keyof UserFieldLimits]);
    }
    return new Error(`${error}`);
  }

  // -----------------------------------------------------------------------------------------------------------------------------------------
  async login(
    input: string,
  ): Promise<{ user: IUser; passwordHash: string } | null> {
    try {
      await database.connect();

      const isEmail = input.includes("@");
      const column = isEmail ? "Email" : "UserCode";

      const result = await database
        .request()
        .input("input", sql.NVarChar, input)
        .query(
          `SELECT * FROM SaludULV.Users WHERE ${column} = @input ${CI}`,
        );

      if (result.recordset.length === 0) {
        return null;
      }

      const row = result.recordset[0];

      const user = new User(
        row.UserUUID,
        row.UserCode,
        row.Firstname,
        row.Surname,
        row.Lastname,
        row.Email,
        row.CreatedAt,
      );

      return { user: user, passwordHash: row.PasswordHash };
    } catch (error) {
      throw new Error(`${error}`);
    } finally {
      await database.close();
    }
  }

  // -----------------------------------------------------------------------------------------------------------------------------------------
  // Renovación de sesión: el usuario por su UUID (mismas columnas que login).
  async findByUUID(userUUID: string): Promise<IUser | null> {
    try {
      await database.connect();

      const result = await database
        .request()
        .input("userUUID", sql.UniqueIdentifier, userUUID)
        .query(`SELECT * FROM SaludULV.Users WHERE UserUUID = @userUUID`);

      const row = result.recordset[0];
      if (!row) {
        return null;
      }

      return new User(
        row.UserUUID,
        row.UserCode,
        row.Firstname,
        row.Surname,
        row.Lastname,
        row.Email,
        row.CreatedAt,
      );
    } catch (error) {
      throw new Error(`${error}`);
    } finally {
      await database.close();
    }
  }

  async setUserRole(userUUID: string): Promise<void> {
    try {
      await database.connect();

      await database
        .request()
        .input("userUUID", sql.UniqueIdentifier, userUUID)
        .input("role", sql.SmallInt, 2) // Member (catalog contract)
        .query(`INSERT INTO SaludULV.UserRoles
                (UserUUID, RoleID)
                VALUES (@userUUID, @role)`);
    } catch (error) {
      throw new Error(`${error}`);
    } finally {
      await database.close();
    }
  }

  async getUserRoles(userUUID: string): Promise<string[] | null> {
    try {
      // console.log(`In db getting roles: ${userUUID}`)
      await database.connect();
      // console.log(userUUID);

      const result = await database
        .request()
        .input("userUUID", sql.UniqueIdentifier, userUUID).query(`
                SELECT r.Name
                FROM SaludULV.Roles r
                INNER JOIN SaludULV.UserRoles ur ON ur.RoleID = r.RoleID
                WHERE ur.UserUUID = @userUUID
                ORDER BY r.Name
            `);

      // console.log(`Roles in db: ${result.recordset}`)

      if (result.recordset.length === 0) {
        return null;
      }

      const roles = result.recordset.map((row: { Name: string }) => row.Name);
      // console.log(`Roles list: ${roles}`)
      return roles;
    } catch (error) {
      throw new Error(`${error}`);
    } finally {
      await database.close();
    }
  }

  async registerMemberInfo(info: MemberInfo): Promise<void> {}

  async setMemberTypeID(userUUID: string, type: number): Promise<void> {
    try {
      await database.connect();

      await database
        .request()
        .input("userUUID", sql.UniqueIdentifier, userUUID)
        .input("typeID", sql.SmallInt, type).query(`
                    INSERT INTO SaludULV.Members (UserUUID, TypeID)
                    VALUES (@userUUID, @typeID);
                    `);

      return;
    } catch (error) {
      throw new Error(`${error}`);
    } finally {
      await database.close();
    }
  }

  async getMemberType(userUUID: string): Promise<number | null> {
    try {
      await database.connect();

      const result = await database
        .request()
        .input("userUUID", sql.UniqueIdentifier, userUUID).query(`
                    SELECT TypeID FROM SaludULV.Members
                    WHERE UserUUID = @userUUID
                `);

      if (result.recordset.length === 0) {
        return null;
      }

      const type = result.recordset[0]?.TypeID ?? null;

      return type;
    } catch (error) {
      throw new Error(`${error}`);
    } finally {
      await database.close();
    }
  }

  async getMemberGroupID(userUUID: string): Promise<number | null> {
    try {
      await database.connect();

      const result = await database
        .request()
        .input("userUUID", sql.UniqueIdentifier, userUUID).query(`
                    SELECT M.GroupID FROM SaludULV.Members M
                    WHERE M.UserUUID = @userUUID;
                `);

      if (result.recordset.length === 0) {
        return null;
      }

      const groupID = result.recordset[0].GroupID;
      return groupID;
    } catch (error) {
      throw new Error(`${error}`);
    } finally {
      await database.close();
    }
  }

  // -----------------------------------------------------------------------------------------------------------------------------------------
  async findByEmail(email: string): Promise<boolean | null> {
    try {
      await database.connect();

      const result = await database
        .request()
        .input("email", sql.NVarChar, email).query(`
                SELECT CASE WHEN EXISTS
                (SELECT 1 FROM SaludULV.Users WHERE Email = @email ${CI})
                THEN 1
                ELSE 0
                END AS userExists
            `);

      const exists = result.recordset[0].userExists === 1;

      return exists;
    } catch (error) {
      throw new Error(`${error}`);
    } finally {
      await database.close();
    }
  }

  // -----------------------------------------------------------------------------------------------------------------------------------------
  async findByCode(code: string): Promise<boolean | null> {
    try {
      await database.connect();
      const result = await database
        .request()
        .input("userCode", sql.NVarChar, code).query(`
                    SELECT CASE WHEN EXISTS
                    (SELECT 1 FROM SaludULV.Users WHERE UserCode = @userCode ${CI})
                    THEN 1
                    ELSE 0
                    END AS userExists
                `);

      const exists = result.recordset[0].userExists === 1;
      return exists;
    } catch (error) {
      throw new Error(`${error}`);
    } finally {
      await database.close();
    }
  }

  // -----------------------------------------------------------------------------------------------------------------------------------------
  async changePassword(email: string, newPw: string): Promise<boolean | null> {
    try {
      await database.connect();

      await database
        .request()
        .input("email", sql.NVarChar, email)
        .input("newPw", sql.NVarChar, newPw)
        .query(
          "UPDATE SaludULV.Users SET PasswordHash = @newPw WHERE Email = @email",
        );

      return true;
    } catch (error) {
      throw new Error(`${error}`);
    } finally {
      await database.close();
    }
  }

  // -----------------------------------------------------------------------------------------------------------------------------------------
  // UC-003: no se puede eliminar la cuenta del único administrador. La revisión
  // y el borrado van en la misma transacción, con los cambios de rol bloqueados.
  async deleteAccount(email: string): Promise<void> {
    let transaction: sql.Transaction | null = null;
    try {
      await database.connect();
      transaction = new sql.Transaction(database);
      await transaction.begin();
      await lockAdminChanges(transaction);

      const admins = await new sql.Request(transaction)
        .input("email", sql.NVarChar, email)
        .query(`
          SELECT COUNT(*) AS Total,
                 SUM(CASE WHEN u.Email = @email THEN 1 ELSE 0 END) AS Own
          FROM SaludULV.UserRoles ur
          INNER JOIN SaludULV.Roles r ON r.RoleID = ur.RoleID
          INNER JOIN SaludULV.Users u ON u.UserUUID = ur.UserUUID
          WHERE r.Name = N'Admin'`);
      const { Total, Own } = admins.recordset[0];
      if (Own > 0 && Total === Own) throw new LastAdminError();

      await new sql.Request(transaction)
        .input("email", sql.NVarChar, email)
        .query("DELETE FROM SaludULV.Users WHERE Email = @email");

      await transaction.commit();
    } catch (error) {
      await transaction?.rollback().catch(() => {});
      if (error instanceof LastAdminError) throw error;
      throw new Error(`${error}`);
    } finally {
      await database.close();
    }
  }
}
