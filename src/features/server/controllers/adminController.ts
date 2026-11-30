import type { FastifyReply, FastifyRequest } from "fastify";
import type { IAdminRoleRepo } from "../../../core/application/repositories/repos/adminRoles_repo.ts";
import type { IGroupRepo } from "../../../core/application/repositories/repos/groups_repo.ts";
import type { GetAllAnthroRecordsUseCase } from "../../../core/application/usecases/admin/getAllAnthroRecords.ts";
import type { GetAllUsersUseCase } from "../../../core/application/usecases/admin/getAllUsers.ts";
import type { GetGroupMembershipsUseCase } from "../../../core/application/usecases/admin/getGroupMemberships.ts";
import type { GetUserDetailUseCase } from "../../../core/application/usecases/admin/getUserDetail.ts";

// UC-003 (web). POST /admin/users/role: dar o quitar el rol de administrador.
// Quién hace el cambio sale del token, nunca del cuerpo.
const ROLE_ERRORS = {
  "not-found": [404, "User not found"],
  "actor-not-admin": [403, "Administrator role required"],
  self: [409, "Cannot remove your own administrator role"],
  "last-admin": [409, "Last administrator"],
} as const;

export const changeAdminRoleController = (repository: IAdminRoleRepo) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { userCode, admin } = request.body as { userCode: string; admin: boolean };
      const result = await repository.changeRole({
        actorUUID: request.authenticatedUser.userUUID,
        userCode,
        grant: admin,
      });

      if (result !== "changed" && result !== "unchanged") {
        const [status, error] = ROLE_ERRORS[result];
        return reply.status(status).send({ error });
      }
      return reply
        .status(200)
        .send({ message: "Administrator role", data: { userCode, isAdmin: admin } });
    } catch (error) {
      request.log.error({ err: error }, "Changing an administrator role failed");
      return reply.status(500).send({ error: "Internal Server Error" });
    }
  };
};

// GET /admin/users: responde la lista; un fallo se registra y no da detalles.
export const getAllUsersController = (useCase: GetAllUsersUseCase) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const users = await useCase.execute();
      return reply.status(200).send({ message: "User list", data: users });
    } catch (error) {
      request.log.error({ err: error }, "Loading users failed");
      return reply.status(500).send({ error: "Internal Server Error" });
    }
  };
};

// UC-202 (web). POST /admin/users/detail: 404 si la matrícula no existe.
export const getUserDetailController = (useCase: GetUserDetailUseCase) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { userCode } = request.body as { userCode: string };
      const detail = await useCase.execute(userCode);
      if (!detail) return reply.status(404).send({ error: "User not found" });
      return reply.status(200).send({ message: "User detail", data: detail });
    } catch (error) {
      request.log.error({ err: error }, "Loading a user detail failed");
      return reply.status(500).send({ error: "Internal Server Error" });
    }
  };
};

// UC-301 (web). GET /admin/anthropometrics: todos los registros antropométricos.
export const getAllAnthroRecordsController = (useCase: GetAllAnthroRecordsUseCase) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const records = await useCase.execute();
      return reply.status(200).send({ message: "Anthropometric records", data: records });
    } catch (error) {
      request.log.error({ err: error }, "Loading anthropometric records failed");
      return reply.status(500).send({ error: "Internal Server Error" });
    }
  };
};

// UC-501 (web). GET /admin/groups/memberships: grupos de cada persona y desde cuándo.
export const getGroupMembershipsController = (useCase: GetGroupMembershipsUseCase) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const memberships = await useCase.execute();
      return reply.status(200).send({ message: "Group memberships", data: memberships });
    } catch (error) {
      request.log.error({ err: error }, "Loading group memberships failed");
      return reply.status(500).send({ error: "Internal Server Error" });
    }
  };
};

// GET /admin/groups: árbol completo, solo con los campos que usa la web.
export const getGroupTreeController = (repository: Pick<IGroupRepo, "getGroupTree">) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const tree = await repository.getGroupTree();
      return reply.status(200).send({
        message: "Group tree",
        data: tree.map((group) => ({
          groupID: group.groupID,
          parentGroupID: group.parentGroupID ?? null,
          typeID: group.typeID,
          name: group.name,
          levelName: group.levelName ?? "",
          isJoinable: group.isJoinable ?? false,
        })),
      });
    } catch (error) {
      request.log.error({ err: error }, "Loading the group tree failed");
      return reply.status(500).send({ error: "Internal Server Error" });
    }
  };
};
