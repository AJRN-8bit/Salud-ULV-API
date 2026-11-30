// Express app initialization and configuration

import fastify from "fastify";
import fastifyCors from "@fastify/cors";
import { authRoutes, type AuthRoutesOptions } from "./routes/authRoutes.ts";
import { groupRoutes, type GroupRoutesOptions } from "./routes/groupRoutes.ts";
import { anthroRoutes } from "./routes/anthroRoutes.ts";
import {
  exerciseRoutes,
  type ExerciseRoutesOptions,
} from "./routes/exerciseRoutes.ts";
import {
  personalInfoRoutes,
  type PersonalInfoRoutesOptions,
} from "./routes/personalInfoRoutes.ts";
import { database } from "../external/mssql/config.ts";
import { adminRoutes, type AdminRoutesOptions } from "./routes/adminRoutes.ts";
import {
  adminActivityRoutes,
  type AdminActivityRoutesOptions,
} from "./routes/adminActivityRoutes.ts";
import type { IAdminRoleRepo } from "../../core/application/repositories/repos/adminRoles_repo.ts";
import AdminRoleRepo from "../external/mssql/queries/adminRoles_repo.ts";

// import userRouter from './routes/userRoutes.ts';
// import userRouter from '../routes/userRoutes.ts';
// import userRouter from '../routes/userRoutes.ts';

// UC-402: el repositorio de actividades se puede sustituir al construir el servidor; sin opciones todo funciona igual
// que antes y usa SQL Server.
export interface ServerOptions {
  // UC-003: rol de administrador (se consulta en cada petición de un admin).
  adminRoles?: IAdminRoleRepo;
  // Código por correo: proveedor y límite de envíos.
  auth?: AuthRoutesOptions;
  // Consultas del panel web: el repositorio de usuarios se puede sustituir.
  admin?: AdminRoutesOptions;
  // Consulta de actividades del panel web.
  adminActivities?: AdminActivityRoutesOptions;
  exercise?: ExerciseRoutesOptions;
  // UC-401: el repositorio de grupos también se puede sustituir.
  groups?: GroupRoutesOptions;
  // UC-502: repositorio de datos personales.
  personalInfo?: PersonalInfoRoutesOptions;
}

export function buildServer(options: ServerOptions = {}) {
  const server = fastify({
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
    if (
      typeof error === "object" &&
      error !== null &&
      "validation" in error &&
      Array.isArray(error.validation)
    ) {
      return reply.status(400).send({
        error: "Invalid request",
        details: error.validation.map(
          (item: { message?: string }) => item.message,
        ),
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
    server.register(fastifyCors, {
      origin: corsOrigins,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
      allowedHeaders: ["Content-Type", "Authorization"],
    });
  }

  // Antes de las rutas: authenticateRequest lo usa desde cualquiera de ellas.
  server.decorate("adminRoles", options.adminRoles ?? new AdminRoleRepo());

  server.register(authRoutes, { prefix: "/auth", ...options.auth });
  server.register(anthroRoutes, { prefix: "/anthropometric" });
  server.register(groupRoutes, { prefix: "/groups", ...options.groups });
  server.register(exerciseRoutes, {
    prefix: "/exercise",
    ...options.exercise,
  });
  server.register(personalInfoRoutes, {
    prefix: "/user",
    ...options.personalInfo,
  });

  server.register(adminRoutes, { prefix: "/admin", ...options.admin });
  server.register(adminActivityRoutes, {
    prefix: "/admin/activities",
    ...options.adminActivities,
  });

  server.get("/status", async () => ({
    status: "ok",
    timestamp: new Date().toISOString(),
  }));

  server.get("/status/ready", async (_request, reply) => {
    try {
      await database.connect();
      await database.request().query("SELECT 1 AS Ready");
      return { status: "ready", timestamp: new Date().toISOString() };
    } catch {
      return reply.status(503).send({ status: "unavailable" });
    } finally {
      if (database.connected) await database.close();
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
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
};

export default runAPI;
