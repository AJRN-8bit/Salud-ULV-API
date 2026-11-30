"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createDatabasePool = exports.database = exports.SharedConnectionPool = void 0;
// MSSQL database connection
const dotenv_1 = __importDefault(require("dotenv"));
const mssql_1 = __importDefault(require("mssql"));
dotenv_1.default.config();
const isProduction = process.env.NODE_ENV === "production";
const readBoolean = (value, fallback) => value === undefined ? fallback : value === "true";
// MSSQL configuration
const config = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER || "localhost",
    port: Number(process.env.DB_PORT) || 1433,
    database: process.env.DB_NAME || "master",
    options: {
        encrypt: readBoolean(process.env.DB_ENCRYPT, isProduction),
        trustServerCertificate: readBoolean(process.env.DB_TRUST_SERVER_CERTIFICATE, !isProduction),
    },
};
// Pool compartido por los repositorios.
//
// Los repositorios hacen `await database.connect()` al empezar cada consulta y
// `await database.close()` al terminar. Con UNA sola petición eso funciona, pero
// con dos o más a la vez, la que termina primero cierra el pool mientras la otra
// lo está usando y esa responde 500 ("Connection is closing" / "Connection not
// yet open"). En las pruebas (tests/e2e/authScenarios.e2e.test.ts) 30 inicios de
// sesión simultáneos daban 25 errores 500; con una sola persona probando desde
// su teléfono nunca se notaba. También deja usuarios a medias: el registro
// inserta en varias tablas y una de esas llamadas puede caer a la mitad.
//
// Solución: el pool se abre una vez y se mantiene abierto. `close()` ya no lo
// destruye (los repositorios no necesitan cambiar); `shutdown()` lo cierra de
// verdad al apagar el servidor. `connect()` es el original: si el pool ya está
// abierto (o abriéndose) no hace nada o espera a la conexión en curso.
class SharedConnectionPool extends mssql_1.default.ConnectionPool {
    close(callback) {
        if (callback) {
            setImmediate(callback);
            return;
        }
        return Promise.resolve();
    }
    /** Cierre real (apagado del servidor o pruebas). */
    shutdown() {
        return super.close();
    }
}
exports.SharedConnectionPool = SharedConnectionPool;
// MSSQL pool connection
exports.database = new SharedConnectionPool(config);
// Un pool propio, con la misma configuración, para quien necesite mantenerlo
// abierto mientras vive el servidor. Los repositorios existentes abren y cierran
// el pool compartido (`database`) en cada llamada, y con peticiones simultáneas
// una cierra el pool mientras otra lo usa (UC-204: weeklySummary_repo.ts).
const createDatabasePool = () => new mssql_1.default.ConnectionPool(config);
exports.createDatabasePool = createDatabasePool;
//# sourceMappingURL=config.js.map