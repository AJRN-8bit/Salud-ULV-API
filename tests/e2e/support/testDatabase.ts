import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sql from "mssql";

// Utilidades de la prueba de punta a punta: crea (si no existe) una base de
// datos de PRUEBA y le carga el esquema. Nunca toca la base configurada en .env
// (SaludULV_DB): el nombre de la base de prueba tiene que contener "Test".

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);

export function assertTestDatabaseName(name: string | undefined): string {
  if (!name || !/^[A-Za-z0-9_]*Test[A-Za-z0-9_]*$/.test(name)) {
    throw new Error(
      `E2E_DB_NAME must be a database whose name contains "Test" (got "${name}")`,
    );
  }
  return name;
}

function poolConfig(database: string): sql.config {
  return {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER || "localhost",
    port: Number(process.env.DB_PORT) || 1433,
    database,
    options: { encrypt: false, trustServerCertificate: true },
  };
}

/** GO separa los lotes de un script; el driver no lo entiende, se divide aquí. */
function batches(script: string): string[] {
  return script
    .split(/^\s*GO\s*$/gim)
    .map((batch) => batch.trim())
    .filter((batch) => batch.length > 0);
}

// Errores de "eso ya existe": permiten volver a cargar un script sin fallar.
//  2714 objeto o esquema ya existe · 1913 índice ya existe · 2627 clave duplicada
const ALREADY_APPLIED = new Set([2714, 1913, 2627]);

async function runScript(
  pool: sql.ConnectionPool,
  file: string,
  fixup: (script: string) => string = (script) => script,
) {
  const script = fixup(readFileSync(path.join(projectRoot, file), "utf8"));
  for (const batch of batches(script)) {
    try {
      await pool.request().batch(batch);
    } catch (error) {
      // CREATE SCHEMA sobre un esquema existente responde 2759 ("falló por
      // errores previos") y deja el 2714 real en precedingErrors.
      const failure = error as {
        number?: number;
        precedingErrors?: { number?: number }[];
      };
      const numbers = [
        failure.number,
        ...(failure.precedingErrors ?? []).map((e) => e.number),
      ];
      const onlyAlreadyApplied =
        numbers.some((n) => n !== undefined && ALREADY_APPLIED.has(n)) &&
        numbers.every((n) => n !== undefined && (ALREADY_APPLIED.has(n) || n === 2759));
      if (!onlyAlreadyApplied) throw error;
    }
  }
}

// db_script.sql declara Roles.RoleID como SMALLINT y UserRoles.RoleID como INT, y
// SQL Server no admite esa clave foránea con tipos distintos. El script del
// proyecto no se modifica; solo en la base de PRUEBA se carga con el mismo tipo
// en las dos tablas.
function alignRoleIdTypes(script: string): string {
  return script.replace(
    /(CREATE TABLE SaludULV\.UserRoles \([\s\S]*?RoleID\s+)INT(\s)/,
    "$1SMALLINT$2",
  );
}

/**
 * Crea la base de prueba si no existe y le carga el esquema base (db_script.sql)
 * y las migraciones de grupos y actividades. Es repetible: lo que ya existe no se
 * vuelve a crear.
 */
export async function prepareTestDatabase(name: string): Promise<void> {
  assertTestDatabaseName(name);

  const master = new sql.ConnectionPool(poolConfig("master"));
  await master.connect();
  try {
    await master
      .request()
      .input("name", sql.NVarChar, name)
      .query(`IF DB_ID(@name) IS NULL EXEC('CREATE DATABASE [${name}]')`);
  } finally {
    await master.close();
  }

  const pool = new sql.ConnectionPool(poolConfig(name));
  await pool.connect();
  try {
    await runScript(pool, "db_script.sql", alignRoleIdTypes);
    // UC-401: grupos de ULV y de actividad.
    await runScript(pool, "db_groups.sql");
    // UC-402: actividades individuales (sustituye la sumatoria semanal).
    await runScript(pool, "db_activities.sql");
    // Grupos según el organigrama (reemplaza los iniciales).
    await runScript(pool, "db_groups_orgchart.sql");
    // UC-403: imagen de los grupos.
    await runScript(pool, "db_groupImages.sql");
  } finally {
    await pool.close();
  }
}

/** Conexión directa a la base de prueba para comprobar lo guardado. */
export async function openTestPool(name: string): Promise<sql.ConnectionPool> {
  assertTestDatabaseName(name);
  const pool = new sql.ConnectionPool(poolConfig(name));
  await pool.connect();
  return pool;
}
