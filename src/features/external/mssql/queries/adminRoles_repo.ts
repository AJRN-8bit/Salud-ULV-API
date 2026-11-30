// UC-003 (web): consulta y cambio del rol de administrador.
// Requiere la tabla SaludULV.AdminRoleChanges (db_adminRoles.sql).
import sql from "mssql";
import type {
  AdminRoleResult,
  IAdminRoleChange,
  IAdminRoleRepo,
} from "../../../../core/application/repositories/repos/adminRoles_repo.ts";
import { database } from "../config.ts";
import { lockAdminChanges } from "./adminLock.ts";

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

export default class AdminRoleRepo implements IAdminRoleRepo {
  async isAdmin(userUUID: string): Promise<boolean> {
    await database.connect();
    const result = await database.request()
      .input("userUUID", sql.UniqueIdentifier, userUUID)
      .query(IS_ADMIN);
    return result.recordset.length > 0;
  }

  async changeRole(change: IAdminRoleChange): Promise<AdminRoleResult> {
    await database.connect();
    const transaction = new sql.Transaction(database);
    await transaction.begin();

    try {
      const result = await this.apply(transaction, change);
      await transaction.commit();
      return result;
    } catch (error) {
      await transaction.rollback().catch(() => {});
      throw error;
    }
  }

  private async apply(
    transaction: sql.Transaction,
    { actorUUID, userCode, grant }: IAdminRoleChange,
  ): Promise<AdminRoleResult> {
    const request = () => new sql.Request(transaction);
    const holdsAdmin = async (userUUID: string) =>
      (await request().input("userUUID", sql.UniqueIdentifier, userUUID).query(IS_ADMIN))
        .recordset.length > 0;
    const addRole = (userUUID: string, role: string) =>
      request()
        .input("userUUID", sql.UniqueIdentifier, userUUID)
        .input("role", sql.NVarChar(50), role)
        .query(ADD_ROLE);

    await lockAdminChanges(transaction);

    const actor = (await request()
      .input("userUUID", sql.UniqueIdentifier, actorUUID)
      .query("SELECT UserCode FROM SaludULV.Users WHERE UserUUID = @userUUID")).recordset[0];
    if (!actor || !(await holdsAdmin(actorUUID))) return "actor-not-admin";

    const target = (await request()
      .input("userCode", sql.NVarChar(10), userCode)
      .query("SELECT UserUUID, UserCode FROM SaludULV.Users WHERE UserCode = @userCode")).recordset[0];
    if (!target) return "not-found";

    const targetUUID: string = target.UserUUID;
    if (!grant && targetUUID.toLowerCase() === actorUUID.toLowerCase()) return "self";
    if ((await holdsAdmin(targetUUID)) === grant) return "unchanged";

    // La persona conserva su rol de miembro, al recibir o perder el de administrador.
    await addRole(targetUUID, "Member");

    if (grant) {
      await addRole(targetUUID, "Admin");
    } else {
      const admins = (await request().query(`
        SELECT COUNT(*) AS Total FROM SaludULV.UserRoles ur
        INNER JOIN SaludULV.Roles r ON r.RoleID = ur.RoleID
        WHERE r.Name = N'Admin'`)).recordset[0].Total;
      if (admins <= 1) return "last-admin";

      await request().input("userUUID", sql.UniqueIdentifier, targetUUID).query(`
        DELETE ur FROM SaludULV.UserRoles ur
        INNER JOIN SaludULV.Roles r ON r.RoleID = ur.RoleID
        WHERE ur.UserUUID = @userUUID AND r.Name = N'Admin'`);
    }

    await request()
      .input("actorUUID", sql.UniqueIdentifier, actorUUID)
      .input("actorCode", sql.NVarChar(10), actor.UserCode)
      .input("targetUUID", sql.UniqueIdentifier, targetUUID)
      .input("targetCode", sql.NVarChar(10), target.UserCode)
      .input("action", sql.NVarChar(10), grant ? "grant" : "revoke")
      .query(`INSERT INTO SaludULV.AdminRoleChanges (ActorUUID, ActorCode, TargetUUID, TargetCode, Action)
              VALUES (@actorUUID, @actorCode, @targetUUID, @targetCode, @action)`);

    return "changed";
  }
}
