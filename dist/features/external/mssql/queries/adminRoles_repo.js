"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// UC-003 (web): consulta y cambio del rol de administrador.
// Requiere la tabla SaludULV.AdminRoleChanges (db_adminRoles.sql).
const mssql_1 = __importDefault(require("mssql"));
const config_ts_1 = require("../config.js");
const adminLock_ts_1 = require("./adminLock.js");
const IS_ADMIN = `
  SELECT 1 AS Found FROM SaludULV.UserRoles ur
  INNER JOIN SaludULV.Roles r ON r.RoleID = ur.RoleID
  WHERE ur.UserUUID = @userUUID AND r.Name = N'Admin'`;
// Agrega el rol (por nombre) si la cuenta no lo tiene.
const ADD_ROLE = `
  INSERT INTO SaludULV.UserRoles (UserUUID, RoleID)
  SELECT @userUUID, r.RoleID FROM SaludULV.Roles r
  WHERE r.Name = @role AND NOT EXISTS (
    SELECT 1 FROM SaludULV.UserRoles ur WHERE ur.UserUUID = @userUUID AND ur.RoleID = r.RoleID)`;
class AdminRoleRepo {
    async isAdmin(userUUID) {
        await config_ts_1.database.connect();
        const result = await config_ts_1.database.request()
            .input("userUUID", mssql_1.default.UniqueIdentifier, userUUID)
            .query(IS_ADMIN);
        return result.recordset.length > 0;
    }
    async changeRole(change) {
        await config_ts_1.database.connect();
        const transaction = new mssql_1.default.Transaction(config_ts_1.database);
        await transaction.begin();
        try {
            const result = await this.apply(transaction, change);
            await transaction.commit();
            return result;
        }
        catch (error) {
            await transaction.rollback().catch(() => { });
            throw error;
        }
    }
    async apply(transaction, { actorUUID, userCode, grant }) {
        const request = () => new mssql_1.default.Request(transaction);
        const holdsAdmin = async (userUUID) => (await request().input("userUUID", mssql_1.default.UniqueIdentifier, userUUID).query(IS_ADMIN))
            .recordset.length > 0;
        const addRole = (userUUID, role) => request()
            .input("userUUID", mssql_1.default.UniqueIdentifier, userUUID)
            .input("role", mssql_1.default.NVarChar(50), role)
            .query(ADD_ROLE);
        await (0, adminLock_ts_1.lockAdminChanges)(transaction);
        const actor = (await request()
            .input("userUUID", mssql_1.default.UniqueIdentifier, actorUUID)
            .query("SELECT UserCode FROM SaludULV.Users WHERE UserUUID = @userUUID")).recordset[0];
        if (!actor || !(await holdsAdmin(actorUUID)))
            return "actor-not-admin";
        const target = (await request()
            .input("userCode", mssql_1.default.NVarChar(10), userCode)
            .query("SELECT UserUUID, UserCode FROM SaludULV.Users WHERE UserCode = @userCode")).recordset[0];
        if (!target)
            return "not-found";
        const targetUUID = target.UserUUID;
        if (!grant && targetUUID.toLowerCase() === actorUUID.toLowerCase())
            return "self";
        if ((await holdsAdmin(targetUUID)) === grant)
            return "unchanged";
        // La persona conserva su rol de miembro, al recibir o perder el de administrador.
        await addRole(targetUUID, "Member");
        if (grant) {
            await addRole(targetUUID, "Admin");
        }
        else {
            const admins = (await request().query(`
        SELECT COUNT(*) AS Total FROM SaludULV.UserRoles ur
        INNER JOIN SaludULV.Roles r ON r.RoleID = ur.RoleID
        WHERE r.Name = N'Admin'`)).recordset[0].Total;
            if (admins <= 1)
                return "last-admin";
            await request().input("userUUID", mssql_1.default.UniqueIdentifier, targetUUID).query(`
        DELETE ur FROM SaludULV.UserRoles ur
        INNER JOIN SaludULV.Roles r ON r.RoleID = ur.RoleID
        WHERE ur.UserUUID = @userUUID AND r.Name = N'Admin'`);
        }
        await request()
            .input("actorUUID", mssql_1.default.UniqueIdentifier, actorUUID)
            .input("actorCode", mssql_1.default.NVarChar(10), actor.UserCode)
            .input("targetUUID", mssql_1.default.UniqueIdentifier, targetUUID)
            .input("targetCode", mssql_1.default.NVarChar(10), target.UserCode)
            .input("action", mssql_1.default.NVarChar(10), grant ? "grant" : "revoke")
            .query(`INSERT INTO SaludULV.AdminRoleChanges (ActorUUID, ActorCode, TargetUUID, TargetCode, Action)
              VALUES (@actorUUID, @actorCode, @targetUUID, @targetCode, @action)`);
        return "changed";
    }
}
exports.default = AdminRoleRepo;
//# sourceMappingURL=adminRoles_repo.js.map