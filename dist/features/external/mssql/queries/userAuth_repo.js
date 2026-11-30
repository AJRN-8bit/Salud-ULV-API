"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mssql_1 = __importDefault(require("mssql"));
const config_ts_1 = require("../config.js");
const user_ts_1 = require("../../../../core/models/user.js");
const authErrors_ts_1 = require("../../../../core/application/usecases/auth/authErrors.js");
const adminLock_ts_1 = require("./adminLock.js");
// Comparación sin distinguir mayúsculas/minúsculas pase lo que pase con la
// colación de la base (una BD "CS" haría que "Juan@x.com" no encontrara a
// "juan@x.com"). En una BD que ya es "CI" no cambia nada.
const CI = "COLLATE Latin1_General_100_CI_AS";
// SQL Server avisa con 2628 (2019+) u 8152 (anteriores) que un texto no cabe.
const TRUNCATION_ERRORS = new Set([2628, 8152]);
const COLUMN_TO_FIELD = {
    Firstname: "firstname",
    Surname: "surname",
    Lastname: "lastname",
    Email: "email",
    UserCode: "userCode",
};
const LIMITS_TTL_MS = 5 * 60 * 1000;
class AuthRepository {
    // -----------------------------------------------------------------------------------------------------------------------------------------
    async registerMember(user, password) {
        try {
            await config_ts_1.database.connect();
            await config_ts_1.database
                .request()
                .input("userUUID", mssql_1.default.UniqueIdentifier, user.userUUID)
                .input("userCode", mssql_1.default.NVarChar, user.userCode)
                .input("firstname", mssql_1.default.NVarChar, user.firstname)
                .input("surname", mssql_1.default.NVarChar, user.surname)
                .input("lastname", mssql_1.default.NVarChar, user.lastname)
                .input("email", mssql_1.default.NVarChar, user.email)
                .input("password", mssql_1.default.NVarChar, password)
                // .input('role', sql.NVarChar, user.role)
                .input("createdAt", mssql_1.default.DateTime2, user.createdAt)
                .query(`INSERT INTO SaludULV.Users
                (UserUUID, UserCode, Firstname, Surname, Lastname, Email, PasswordHash, CreatedAt)
                VALUES (@userUUID, @userCode, @firstname, @surname, @lastname, @email, @password, @createdAt)`);
        }
        catch (error) {
            throw new Error(`${error}`);
        }
        finally {
            await config_ts_1.database.close();
        }
    }
    // -----------------------------------------------------------------------------------------------------------------------------------------
    // Alta COMPLETA en una sola transacción: usuario, rol Member y tipo de miembro.
    // Antes eran tres llamadas sueltas; si una fallaba (p. ej. por una petición
    // simultánea) quedaba un usuario sin rol: el registro ya decía "ya existe" y
    // el inicio de sesión devolvía roles=null.
    async registerAccount(user, passwordHash, typeID) {
        let transaction = null;
        try {
            await config_ts_1.database.connect();
            transaction = new mssql_1.default.Transaction(config_ts_1.database);
            await transaction.begin();
            await new mssql_1.default.Request(transaction)
                .input("userUUID", mssql_1.default.UniqueIdentifier, user.userUUID)
                .input("userCode", mssql_1.default.NVarChar, user.userCode)
                .input("firstname", mssql_1.default.NVarChar, user.firstname)
                .input("surname", mssql_1.default.NVarChar, user.surname)
                .input("lastname", mssql_1.default.NVarChar, user.lastname)
                .input("email", mssql_1.default.NVarChar, user.email)
                .input("password", mssql_1.default.NVarChar, passwordHash)
                .input("createdAt", mssql_1.default.DateTime2, user.createdAt)
                .query(`INSERT INTO SaludULV.Users
                (UserUUID, UserCode, Firstname, Surname, Lastname, Email, PasswordHash, CreatedAt)
                VALUES (@userUUID, @userCode, @firstname, @surname, @lastname, @email, @password, @createdAt)`);
            // El rol se busca por nombre (antes estaba fijo en 2).
            const role = await new mssql_1.default.Request(transaction)
                .input("userUUID", mssql_1.default.UniqueIdentifier, user.userUUID)
                .query(`INSERT INTO SaludULV.UserRoles (UserUUID, RoleID)
                SELECT @userUUID, RoleID FROM SaludULV.Roles WHERE Name = N'Member'`);
            if (!role.rowsAffected[0]) {
                throw new Error("Member role is not defined in SaludULV.Roles");
            }
            await new mssql_1.default.Request(transaction)
                .input("userUUID", mssql_1.default.UniqueIdentifier, user.userUUID)
                .input("typeID", mssql_1.default.SmallInt, typeID)
                .query(`INSERT INTO SaludULV.Members (UserUUID, TypeID)
                VALUES (@userUUID, @typeID)`);
            await transaction.commit();
        }
        catch (error) {
            if (transaction) {
                try {
                    await transaction.rollback();
                }
                catch {
                    // la transacción ya estaba cerrada por el error
                }
            }
            throw this.translateError(error);
        }
        finally {
            await config_ts_1.database.close();
        }
    }
    // -----------------------------------------------------------------------------------------------------------------------------------------
    // Cuentas que quedaron a medias (registro interrumpido): sin ningún rol se les
    // asigna Member (nunca Admin) y sin fila de miembro se crea una vacía. Es
    // idempotente y nunca debe impedir el inicio de sesión, por eso no lanza.
    async ensureMemberAccess(userUUID) {
        try {
            await config_ts_1.database.connect();
            await config_ts_1.database.request().input("userUUID", mssql_1.default.UniqueIdentifier, userUUID)
                .query(`
          IF NOT EXISTS (SELECT 1 FROM SaludULV.UserRoles WHERE UserUUID = @userUUID)
            INSERT INTO SaludULV.UserRoles (UserUUID, RoleID)
            SELECT @userUUID, RoleID FROM SaludULV.Roles WHERE Name = N'Member';

          IF NOT EXISTS (SELECT 1 FROM SaludULV.Members WHERE UserUUID = @userUUID)
            INSERT INTO SaludULV.Members (UserUUID, TypeID) VALUES (@userUUID, NULL);
        `);
        }
        catch (error) {
            // Una petición simultánea pudo repararla primero (clave duplicada): no es grave.
            console.error(`ensureMemberAccess could not complete: ${error instanceof Error ? error.message : error}`);
        }
        finally {
            await config_ts_1.database.close();
        }
    }
    // -----------------------------------------------------------------------------------------------------------------------------------------
    // Medidas reales de las columnas de SaludULV.Users en ESTA base (la de
    // producción puede ser distinta a db_script.sql). Se guardan unos minutos.
    limits = null;
    async getUserFieldLimits() {
        if (this.limits && Date.now() - this.limits.at < LIMITS_TTL_MS) {
            return this.limits.value;
        }
        try {
            await config_ts_1.database.connect();
            const result = await config_ts_1.database.request().query(`
        SELECT COLUMN_NAME, CHARACTER_MAXIMUM_LENGTH AS maxLength
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = 'SaludULV' AND TABLE_NAME = 'Users'`);
            const value = {};
            for (const row of result.recordset) {
                const field = COLUMN_TO_FIELD[row.COLUMN_NAME];
                // -1 = NVARCHAR(MAX): sin tope
                if (field && row.maxLength && row.maxLength > 0) {
                    value[field] = row.maxLength;
                }
            }
            this.limits = { value, at: Date.now() };
            return value;
        }
        catch (error) {
            throw new Error(`${error}`);
        }
        finally {
            await config_ts_1.database.close();
        }
    }
    // Un texto que no cabe deja de ser un 500 genérico y pasa a ser un error por campo.
    translateError(error) {
        const failure = error;
        if (failure?.number !== undefined && TRUNCATION_ERRORS.has(failure.number)) {
            const column = /column '(\w+)'/.exec(failure.message ?? "")?.[1];
            const field = column ? COLUMN_TO_FIELD[column] : undefined;
            return new authErrors_ts_1.FieldTooLongError(field ?? "unknown", this.limits?.value[field]);
        }
        return new Error(`${error}`);
    }
    // -----------------------------------------------------------------------------------------------------------------------------------------
    async login(input) {
        try {
            await config_ts_1.database.connect();
            const isEmail = input.includes("@");
            const column = isEmail ? "Email" : "UserCode";
            const result = await config_ts_1.database
                .request()
                .input("input", mssql_1.default.NVarChar, input)
                .query(`SELECT * FROM SaludULV.Users WHERE ${column} = @input ${CI}`);
            if (result.recordset.length === 0) {
                return null;
            }
            const row = result.recordset[0];
            const user = new user_ts_1.User(row.UserUUID, row.UserCode, row.Firstname, row.Surname, row.Lastname, row.Email, row.CreatedAt);
            return { user: user, passwordHash: row.PasswordHash };
        }
        catch (error) {
            throw new Error(`${error}`);
        }
        finally {
            await config_ts_1.database.close();
        }
    }
    // -----------------------------------------------------------------------------------------------------------------------------------------
    // Renovación de sesión: el usuario por su UUID (mismas columnas que login).
    async findByUUID(userUUID) {
        try {
            await config_ts_1.database.connect();
            const result = await config_ts_1.database
                .request()
                .input("userUUID", mssql_1.default.UniqueIdentifier, userUUID)
                .query(`SELECT * FROM SaludULV.Users WHERE UserUUID = @userUUID`);
            const row = result.recordset[0];
            if (!row) {
                return null;
            }
            return new user_ts_1.User(row.UserUUID, row.UserCode, row.Firstname, row.Surname, row.Lastname, row.Email, row.CreatedAt);
        }
        catch (error) {
            throw new Error(`${error}`);
        }
        finally {
            await config_ts_1.database.close();
        }
    }
    async setUserRole(userUUID) {
        try {
            await config_ts_1.database.connect();
            await config_ts_1.database
                .request()
                .input("userUUID", mssql_1.default.UniqueIdentifier, userUUID)
                .input("role", mssql_1.default.SmallInt, 2) // Member (catalog contract)
                .query(`INSERT INTO SaludULV.UserRoles
                (UserUUID, RoleID)
                VALUES (@userUUID, @role)`);
        }
        catch (error) {
            throw new Error(`${error}`);
        }
        finally {
            await config_ts_1.database.close();
        }
    }
    async getUserRoles(userUUID) {
        try {
            // console.log(`In db getting roles: ${userUUID}`)
            await config_ts_1.database.connect();
            // console.log(userUUID);
            const result = await config_ts_1.database
                .request()
                .input("userUUID", mssql_1.default.UniqueIdentifier, userUUID).query(`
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
            const roles = result.recordset.map((row) => row.Name);
            // console.log(`Roles list: ${roles}`)
            return roles;
        }
        catch (error) {
            throw new Error(`${error}`);
        }
        finally {
            await config_ts_1.database.close();
        }
    }
    async registerMemberInfo(info) { }
    async setMemberTypeID(userUUID, type) {
        try {
            await config_ts_1.database.connect();
            await config_ts_1.database
                .request()
                .input("userUUID", mssql_1.default.UniqueIdentifier, userUUID)
                .input("typeID", mssql_1.default.SmallInt, type).query(`
                    INSERT INTO SaludULV.Members (UserUUID, TypeID)
                    VALUES (@userUUID, @typeID);
                    `);
            return;
        }
        catch (error) {
            throw new Error(`${error}`);
        }
        finally {
            await config_ts_1.database.close();
        }
    }
    async getMemberType(userUUID) {
        try {
            await config_ts_1.database.connect();
            const result = await config_ts_1.database
                .request()
                .input("userUUID", mssql_1.default.UniqueIdentifier, userUUID).query(`
                    SELECT TypeID FROM SaludULV.Members
                    WHERE UserUUID = @userUUID
                `);
            if (result.recordset.length === 0) {
                return null;
            }
            const type = result.recordset[0]?.TypeID ?? null;
            return type;
        }
        catch (error) {
            throw new Error(`${error}`);
        }
        finally {
            await config_ts_1.database.close();
        }
    }
    async getMemberGroupID(userUUID) {
        try {
            await config_ts_1.database.connect();
            const result = await config_ts_1.database
                .request()
                .input("userUUID", mssql_1.default.UniqueIdentifier, userUUID).query(`
                    SELECT M.GroupID FROM SaludULV.Members M
                    WHERE M.UserUUID = @userUUID;
                `);
            if (result.recordset.length === 0) {
                return null;
            }
            const groupID = result.recordset[0].GroupID;
            return groupID;
        }
        catch (error) {
            throw new Error(`${error}`);
        }
        finally {
            await config_ts_1.database.close();
        }
    }
    // -----------------------------------------------------------------------------------------------------------------------------------------
    async findByEmail(email) {
        try {
            await config_ts_1.database.connect();
            const result = await config_ts_1.database
                .request()
                .input("email", mssql_1.default.NVarChar, email).query(`
                SELECT CASE WHEN EXISTS
                (SELECT 1 FROM SaludULV.Users WHERE Email = @email ${CI})
                THEN 1
                ELSE 0
                END AS userExists
            `);
            const exists = result.recordset[0].userExists === 1;
            return exists;
        }
        catch (error) {
            throw new Error(`${error}`);
        }
        finally {
            await config_ts_1.database.close();
        }
    }
    // -----------------------------------------------------------------------------------------------------------------------------------------
    async findByCode(code) {
        try {
            await config_ts_1.database.connect();
            const result = await config_ts_1.database
                .request()
                .input("userCode", mssql_1.default.NVarChar, code).query(`
                    SELECT CASE WHEN EXISTS
                    (SELECT 1 FROM SaludULV.Users WHERE UserCode = @userCode ${CI})
                    THEN 1
                    ELSE 0
                    END AS userExists
                `);
            const exists = result.recordset[0].userExists === 1;
            return exists;
        }
        catch (error) {
            throw new Error(`${error}`);
        }
        finally {
            await config_ts_1.database.close();
        }
    }
    // -----------------------------------------------------------------------------------------------------------------------------------------
    async changePassword(email, newPw) {
        try {
            await config_ts_1.database.connect();
            await config_ts_1.database
                .request()
                .input("email", mssql_1.default.NVarChar, email)
                .input("newPw", mssql_1.default.NVarChar, newPw)
                .query("UPDATE SaludULV.Users SET PasswordHash = @newPw WHERE Email = @email");
            return true;
        }
        catch (error) {
            throw new Error(`${error}`);
        }
        finally {
            await config_ts_1.database.close();
        }
    }
    // -----------------------------------------------------------------------------------------------------------------------------------------
    // UC-003: no se puede eliminar la cuenta del único administrador. La revisión
    // y el borrado van en la misma transacción, con los cambios de rol bloqueados.
    async deleteAccount(email) {
        let transaction = null;
        try {
            await config_ts_1.database.connect();
            transaction = new mssql_1.default.Transaction(config_ts_1.database);
            await transaction.begin();
            await (0, adminLock_ts_1.lockAdminChanges)(transaction);
            const admins = await new mssql_1.default.Request(transaction)
                .input("email", mssql_1.default.NVarChar, email)
                .query(`
          SELECT COUNT(*) AS Total,
                 SUM(CASE WHEN u.Email = @email THEN 1 ELSE 0 END) AS Own
          FROM SaludULV.UserRoles ur
          INNER JOIN SaludULV.Roles r ON r.RoleID = ur.RoleID
          INNER JOIN SaludULV.Users u ON u.UserUUID = ur.UserUUID
          WHERE r.Name = N'Admin'`);
            const { Total, Own } = admins.recordset[0];
            if (Own > 0 && Total === Own)
                throw new authErrors_ts_1.LastAdminError();
            await new mssql_1.default.Request(transaction)
                .input("email", mssql_1.default.NVarChar, email)
                .query("DELETE FROM SaludULV.Users WHERE Email = @email");
            await transaction.commit();
        }
        catch (error) {
            await transaction?.rollback().catch(() => { });
            if (error instanceof authErrors_ts_1.LastAdminError)
                throw error;
            throw new Error(`${error}`);
        }
        finally {
            await config_ts_1.database.close();
        }
    }
}
exports.default = AuthRepository;
//# sourceMappingURL=userAuth_repo.js.map