import type { FastifyReply, FastifyRequest } from "fastify";
import type { IAdminRoleRepo } from "../../core/application/repositories/repos/adminRoles_repo.ts";
import { JwtService } from "../external/services/tokenService.ts";

export interface AuthenticatedUser {
  userUUID: string;
  userCode: string;
  email: string;
  roles: string[];
  groupID: number | null;
  typeID: number | null;
}

const tokenService = new JwtService();

function readUser(payload: unknown): AuthenticatedUser | null {
  if (typeof payload !== "object" || payload === null) return null;

  const value = payload as Record<string, unknown>;
  const user = value.user;
  if (typeof user !== "object" || user === null) return null;

  const userValue = user as Record<string, unknown>;
  if (
    typeof userValue.userUUID !== "string" ||
    typeof userValue.userCode !== "string" ||
    typeof userValue.email !== "string"
  ) {
    return null;
  }

  return {
    userUUID: userValue.userUUID,
    userCode: userValue.userCode,
    email: userValue.email,
    roles: Array.isArray(value.roles)
      ? value.roles.filter((role): role is string => typeof role === "string")
      : [],
    groupID: typeof value.groupID === "number" ? value.groupID : null,
    typeID: typeof value.typeID === "number" ? value.typeID : null,
  };
}

export async function authenticateRequest(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const authorization = request.headers.authorization;
  const token = authorization?.startsWith("Bearer ")
    ? authorization.slice(7).trim()
    : "";

  if (!token) {
    await reply.status(401).send({ error: "Authentication required" });
    return;
  }

  try {
    const user = readUser(await tokenService.verify(token));
    if (!user) {
      await reply.status(401).send({ error: "Invalid authentication token" });
      return;
    }
    request.authenticatedUser = user;
  } catch {
    await reply.status(401).send({ error: "Invalid authentication token" });
    return;
  }

  // UC-003: el rol Admin del token no basta (dura semanas). Se confirma en la
  // base en cada petición, así a quien se le quita pierde el acceso al momento.
  // Si la base falla, la petición responde 500: nunca se da por bueno.
  const user = request.authenticatedUser;
  if (
    user.roles.includes("Admin") &&
    !(await request.server.adminRoles.isAdmin(user.userUUID))
  ) {
    user.roles = user.roles.filter((role) => role !== "Admin");
  }
}

export async function requireAdmin(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  await authenticateRequest(request, reply);
  if (reply.sent) return;

  if (!request.authenticatedUser.roles.includes("Admin")) {
    await reply.status(403).send({ error: "Administrator role required" });
  }
}

declare module "fastify" {
  interface FastifyInstance {
    adminRoles: IAdminRoleRepo;
  }
  interface FastifyRequest {
    authenticatedUser: AuthenticatedUser;
  }
}
