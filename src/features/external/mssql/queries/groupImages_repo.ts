// UC-403 (archivo nuevo): imágenes de los grupos en SaludULV.GroupImages
// (ver db_groupImages.sql).
import sql from "mssql";
import type { IGroupImageRepo } from "../../../../core/application/repositories/repos/groupImages_repo.ts";
import type {
  IGroupImageFile,
  IGroupImageRef,
  IGroupImageTarget,
} from "../../../../core/models/groupImage.ts";
import { database } from "../config.ts";

// Nombres constantes de este archivo (nunca datos de la petición).
const OWNERS = {
  ulv: { column: "GroupID", table: "SaludULV.Groups" },
  activity: { column: "ActivityGroupID", table: "SaludULV.ActivityGroups" },
} as const;

// Un grupo ULV sin imagen usa la del superior más cercano que tenga una.
function resolveQuery(target: IGroupImageTarget, columns: string) {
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

export default class GroupImageRepo implements IGroupImageRepo {
  private async run<T>(work: () => Promise<T>): Promise<T> {
    try {
      await database.connect();
      return await work();
    } catch (error) {
      throw new Error(`${error}`);
    } finally {
      await database.close();
    }
  }

  async targetExists(target: IGroupImageTarget): Promise<boolean> {
    const { column, table } = OWNERS[target.kind];
    return this.run(async () => {
      const result = await database.request().input("id", sql.Int, target.id).query(`
          SELECT 1 AS Found FROM ${table} WHERE ${column} = @id AND IsActive = 1;
        `);
      return result.recordset.length > 0;
    });
  }

  async list(): Promise<IGroupImageRef[]> {
    return this.run(async () => {
      const result = await database.request().query(`
          SELECT GroupID, ActivityGroupID, Version FROM SaludULV.GroupImages
          ORDER BY ImageID;
        `);
      return result.recordset.map((row: any): IGroupImageRef =>
        row.GroupID === null
          ? { kind: "activity", id: row.ActivityGroupID, version: row.Version }
          : { kind: "ulv", id: row.GroupID, version: row.Version },
      );
    });
  }

  async find(target: IGroupImageTarget): Promise<IGroupImageRef | null> {
    return this.run(async () => {
      const result = await database
        .request()
        .input("id", sql.Int, target.id)
        .query(resolveQuery(target, "I.Version"));
      const row = result.recordset[0];
      return row ? { kind: target.kind, id: row.SourceID, version: row.Version } : null;
    });
  }

  async read(target: IGroupImageTarget): Promise<IGroupImageFile | null> {
    return this.run(async () => {
      const result = await database
        .request()
        .input("id", sql.Int, target.id)
        .query(resolveQuery(target, "I.Version, I.Image"));
      const row = result.recordset[0];
      return row
        ? { kind: target.kind, id: row.SourceID, version: row.Version, data: row.Image }
        : null;
    });
  }

  async save(target: IGroupImageTarget, data: Buffer, version: string): Promise<void> {
    const { column } = OWNERS[target.kind];
    await this.run(async () => {
      await database
        .request()
        .input("id", sql.Int, target.id)
        .input("image", sql.VarBinary(sql.MAX), data)
        .input("version", sql.Char(16), version).query(`
          UPDATE SaludULV.GroupImages
          SET Image = @image, Version = @version, UpdatedAt = SYSUTCDATETIME()
          WHERE ${column} = @id;
          IF @@ROWCOUNT = 0
            INSERT INTO SaludULV.GroupImages (${column}, Image, Version)
            VALUES (@id, @image, @version);
        `);
    });
  }

  async remove(target: IGroupImageTarget): Promise<boolean> {
    const { column } = OWNERS[target.kind];
    return this.run(async () => {
      const result = await database.request().input("id", sql.Int, target.id).query(`
          DELETE FROM SaludULV.GroupImages WHERE ${column} = @id;
        `);
      return (result.rowsAffected[0] ?? 0) > 0;
    });
  }
}
