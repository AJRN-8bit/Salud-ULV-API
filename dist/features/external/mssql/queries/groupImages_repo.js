"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// UC-403 (archivo nuevo): imágenes de los grupos en SaludULV.GroupImages
// (ver db_groupImages.sql).
const mssql_1 = __importDefault(require("mssql"));
const config_ts_1 = require("../config.js");
// Nombres constantes de este archivo (nunca datos de la petición).
const OWNERS = {
    ulv: { column: "GroupID", table: "SaludULV.Groups" },
    activity: { column: "ActivityGroupID", table: "SaludULV.ActivityGroups" },
};
// Un grupo ULV sin imagen usa la del superior más cercano que tenga una.
function resolveQuery(target, columns) {
    if (target.kind === "activity") {
        return `
      SELECT I.ActivityGroupID AS SourceID, ${columns}
      FROM SaludULV.GroupImages I
      WHERE I.ActivityGroupID = @id;
    `;
    }
    return `
    WITH Chain AS (
      SELECT GroupID, ParentGroupID, 0 AS Depth
      FROM SaludULV.Groups WHERE GroupID = @id
      UNION ALL
      SELECT p.GroupID, p.ParentGroupID, c.Depth + 1
      FROM SaludULV.Groups p
      INNER JOIN Chain c ON c.ParentGroupID = p.GroupID
    )
    SELECT TOP 1 I.GroupID AS SourceID, ${columns}
    FROM Chain C
    INNER JOIN SaludULV.GroupImages I ON I.GroupID = C.GroupID
    ORDER BY C.Depth;
  `;
}
class GroupImageRepo {
    async run(work) {
        try {
            await config_ts_1.database.connect();
            return await work();
        }
        catch (error) {
            throw new Error(`${error}`);
        }
        finally {
            await config_ts_1.database.close();
        }
    }
    async targetExists(target) {
        const { column, table } = OWNERS[target.kind];
        return this.run(async () => {
            const result = await config_ts_1.database.request().input("id", mssql_1.default.Int, target.id).query(`
          SELECT 1 AS Found FROM ${table} WHERE ${column} = @id AND IsActive = 1;
        `);
            return result.recordset.length > 0;
        });
    }
    async list() {
        return this.run(async () => {
            const result = await config_ts_1.database.request().query(`
          SELECT GroupID, ActivityGroupID, Version FROM SaludULV.GroupImages
          ORDER BY ImageID;
        `);
            return result.recordset.map((row) => row.GroupID === null
                ? { kind: "activity", id: row.ActivityGroupID, version: row.Version }
                : { kind: "ulv", id: row.GroupID, version: row.Version });
        });
    }
    async find(target) {
        return this.run(async () => {
            const result = await config_ts_1.database
                .request()
                .input("id", mssql_1.default.Int, target.id)
                .query(resolveQuery(target, "I.Version"));
            const row = result.recordset[0];
            return row ? { kind: target.kind, id: row.SourceID, version: row.Version } : null;
        });
    }
    async read(target) {
        return this.run(async () => {
            const result = await config_ts_1.database
                .request()
                .input("id", mssql_1.default.Int, target.id)
                .query(resolveQuery(target, "I.Version, I.Image"));
            const row = result.recordset[0];
            return row
                ? { kind: target.kind, id: row.SourceID, version: row.Version, data: row.Image }
                : null;
        });
    }
    async save(target, data, version) {
        const { column } = OWNERS[target.kind];
        await this.run(async () => {
            await config_ts_1.database
                .request()
                .input("id", mssql_1.default.Int, target.id)
                .input("image", mssql_1.default.VarBinary(mssql_1.default.MAX), data)
                .input("version", mssql_1.default.Char(16), version).query(`
          UPDATE SaludULV.GroupImages
          SET Image = @image, Version = @version, UpdatedAt = SYSUTCDATETIME()
          WHERE ${column} = @id;
          IF @@ROWCOUNT = 0
            INSERT INTO SaludULV.GroupImages (${column}, Image, Version)
            VALUES (@id, @image, @version);
        `);
        });
    }
    async remove(target) {
        const { column } = OWNERS[target.kind];
        return this.run(async () => {
            const result = await config_ts_1.database.request().input("id", mssql_1.default.Int, target.id).query(`
          DELETE FROM SaludULV.GroupImages WHERE ${column} = @id;
        `);
            return (result.rowsAffected[0] ?? 0) > 0;
        });
    }
}
exports.default = GroupImageRepo;
//# sourceMappingURL=groupImages_repo.js.map