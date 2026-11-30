"use strict";
// Express app initialization and configuration
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildServer = buildServer;
const fastify_1 = __importDefault(require("fastify"));
const cors_1 = __importDefault(require("@fastify/cors"));
const authRoutes_ts_1 = require("./routes/authRoutes.js");
const groupRoutes_ts_1 = require("./routes/groupRoutes.js");
const anthroRoutes_ts_1 = require("./routes/anthroRoutes.js");
const exerciseRoutes_ts_1 = require("./routes/exerciseRoutes.js");
const personalInfoRoutes_ts_1 = require("./routes/personalInfoRoutes.js");
const config_ts_1 = require("../external/mssql/config.js");
const adminRoutes_ts_1 = require("./routes/adminRoutes.js");
const adminActivityRoutes_ts_1 = require("./routes/adminActivityRoutes.js");
const adminRoles_repo_ts_1 = __importDefault(require("../external/mssql/queries/adminRoles_repo.js"));
function buildServer(options = {}) {
    const server = (0, fastify_1.default)({
        logger: process.env.NODE_ENV !== "test",
        bodyLimit: 256 * 1024,
        trustProxy: process.env.TRUST_PROXY === "true",
    });
    server.addHook("onSend", async (_request, reply, payload) => {
        reply.header("X-Content-Type-Options", "nosniff");
        reply.header("X-Frame-Options", "DENY");
        reply.header("Referrer-Policy", "no-referrer");
        reply.header("Cache-Control", "no-store");
        return payload;
    });
    server.setErrorHandler((error, request, reply) => {
        if (typeof error === "object" &&
            error !== null &&
            "validation" in error &&
            Array.isArray(error.validation)) {
            return reply.status(400).send({
                error: "Invalid request",
                details: error.validation.map((item) => item.message),
            });
        }
        request.log.error({ err: error }, "Unhandled request error");
        return reply.status(500).send({ error: "Internal Server Error" });
    });
    // UC-002 (web): CORS solo para los orígenes listados en CORS_ORIGINS (separados
    // por comas). Sin la variable no se habilita nada; la app móvil no lo necesita.
    const corsOrigins = (process.env.CORS_ORIGINS ?? "")
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean);
    if (corsOrigins.length > 0) {
        server.register(cors_1.default, {
            origin: corsOrigins,
            methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
            allowedHeaders: ["Content-Type", "Authorization"],
        });
    }
    // Antes de las rutas: authenticateRequest lo usa desde cualquiera de ellas.
    server.decorate("adminRoles", options.adminRoles ?? new adminRoles_repo_ts_1.default());
    server.register(authRoutes_ts_1.authRoutes, { prefix: "/auth", ...options.auth });
    server.register(anthroRoutes_ts_1.anthroRoutes, { prefix: "/anthropometric" });
    server.register(groupRoutes_ts_1.groupRoutes, { prefix: "/groups", ...options.groups });
    server.register(exerciseRoutes_ts_1.exerciseRoutes, {
        prefix: "/exercise",
        ...options.exercise,
    });
    server.register(personalInfoRoutes_ts_1.personalInfoRoutes, {
        prefix: "/user",
        ...options.personalInfo,
    });
    server.register(adminRoutes_ts_1.adminRoutes, { prefix: "/admin", ...options.admin });
    server.register(adminActivityRoutes_ts_1.adminActivityRoutes, {
        prefix: "/admin/activities",
        ...options.adminActivities,
    });
    server.get("/status", async () => ({
        status: "ok",
        timestamp: new Date().toISOString(),
    }));
    server.get("/status/ready", async (_request, reply) => {
        try {
            await config_ts_1.database.connect();
            await config_ts_1.database.request().query("SELECT 1 AS Ready");
            return { status: "ready", timestamp: new Date().toISOString() };
        }
        catch {
            return reply.status(503).send({ status: "unavailable" });
        }
        finally {
            if (config_ts_1.database.connected)
                await config_ts_1.database.close();
        }
    });
    return server;
}
const runAPI = async () => {
    const server = buildServer();
    const port = Number(process.env.PORT) || 3080;
    const host = process.env.HOST || "0.0.0.0";
    try {
        await server.listen({ port, host });
        console.log(`API up and running q(≧▽≦q) on http://${host}:${port}`);
    }
    catch (error) {
        console.error(error);
        process.exit(1);
    }
};
exports.default = runAPI;
//# sourceMappingURL=fastifiy.js.map