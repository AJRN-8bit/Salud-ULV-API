import type { FastifyReply, FastifyRequest } from "fastify";
import type {
  IAddMemberUseCase,
  IGetActivityGroupsUseCase,
  IGetGroupsList,
  IGetGroupWithMembersUseCase,
  IGetMyGroupsUseCase,
  ILeaveActivityGroupUseCase,
  ISetActivityGroupUseCase,
} from "../../../core/application/repositories/use-cases/group_usecases.ts";
import {
  GroupError,
  type GroupErrorCode,
} from "../../../core/application/usecases/group/groupErrors.ts";
import {
  activityGroupDetailToJson,
  activityGroupToJson,
  groupDetailToJson,
  GroupDTO,
} from "../../DTOs/groupDTO.ts";

// UC-401 (cambios): los errores de negocio responden con su estado y un código
// (antes cualquier fallo al unirse devolvía 400 con el texto de la base de
// datos); los integrantes solo exponen nombre y actividad salvo al
// administrador; nuevos controladores de "mis grupos" y grupos de actividad.

const STATUS_BY_CODE: Record<GroupErrorCode, number> = {
  GROUP_NOT_FOUND: 404,
  GROUP_NOT_JOINABLE: 409,
  ALREADY_IN_GROUP: 409,
  GROUP_ACCESS_DENIED: 403,
  MEMBER_NOT_FOUND: 404,
  // UC-403: imagen del grupo.
  INVALID_IMAGE: 422,
  IMAGE_NOT_FOUND: 404,
};

export function sendGroupError(
  request: FastifyRequest,
  reply: FastifyReply,
  error: unknown,
  context: string,
) {
  if (error instanceof GroupError) {
    return reply
      .status(STATUS_BY_CODE[error.code])
      .send({ error: error.message, code: error.code });
  }
  request.log.error({ err: error }, context);
  return reply.status(500).send({ error: "Internal Server Error" });
}

const missingMemberType = {
  error: "Member type is not configured",
  code: "MEMBER_TYPE_MISSING",
};

export const addMemberToGroupController = (useCase: IAddMemberUseCase) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { groupID } = request.body as { groupID: number };
      const { userUUID, typeID } = request.authenticatedUser;
      if (typeID === null) {
        return reply.status(409).send(missingMemberType);
      }

      await useCase.execute(groupID, userUUID, typeID);

      return reply.status(201).send({
        message: "Member added succesfully to group",
      });
    } catch (error) {
      return sendGroupError(request, reply, error, "Joining group failed");
    }
  };
};

export const getGroupsListController = (useCase: IGetGroupsList) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { memberType } = request.params as { memberType: string };
      const typeID = Number(memberType);
      if (![1, 2].includes(typeID)) {
        return reply.status(400).send({ error: "Invalid member type" });
      }
      const isAdmin = request.authenticatedUser.roles.includes("Admin");
      if (!isAdmin && request.authenticatedUser.typeID !== typeID) {
        return reply.status(403).send({ error: "Member type mismatch" });
      }

      const result = await useCase.execute(typeID);
      const data = result?.map((item) => GroupDTO.fromDomain(item).toJson());

      return reply.status(200).send({
        data: data ?? [],
        message: "Group list",
      });
    } catch (error) {
      return sendGroupError(request, reply, error, "Loading groups failed");
    }
  };
};

export const getGroupWithMembersController = (
  useCase: IGetGroupWithMembersUseCase,
) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { groupID: rawGroupID } = request.params as { groupID: string };
      const groupID = Number(rawGroupID);
      const { typeID, userUUID, roles } = request.authenticatedUser;
      if (!Number.isInteger(groupID) || groupID <= 0) {
        return reply.status(400).send({ error: "Invalid group ID" });
      }
      if (typeID === null) {
        return reply.status(409).send(missingMemberType);
      }

      const isAdmin = roles.includes("Admin");
      const detail = await useCase.execute(groupID, typeID, userUUID, isAdmin);
      if (!detail) return reply.status(404).send({ error: "Group not found" });

      return reply.status(200).send({
        message: "Group information with its members",
        data: groupDetailToJson(detail, isAdmin, userUUID),
      });
    } catch (error) {
      return sendGroupError(
        request,
        reply,
        error,
        "Loading group members failed",
      );
    }
  };
};

export const getMyGroupsController = (useCase: IGetMyGroupsUseCase) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { userUUID } = request.authenticatedUser;
      const { group, activityGroup } = await useCase.execute(userUUID);
      // La vista propia nunca lleva datos de cuenta de los compañeros.
      return reply.status(200).send({
        message: "My groups",
        data: {
          group: group ? groupDetailToJson(group, false, userUUID) : null,
          activityGroup: activityGroup
            ? activityGroupDetailToJson(activityGroup, false, userUUID)
            : null,
        },
      });
    } catch (error) {
      return sendGroupError(request, reply, error, "Loading my groups failed");
    }
  };
};

export const getActivityGroupsController = (
  useCase: IGetActivityGroupsUseCase,
) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const groups = await useCase.execute();
      return reply.status(200).send({
        message: "Activity groups",
        data: groups.map(activityGroupToJson),
      });
    } catch (error) {
      return sendGroupError(
        request,
        reply,
        error,
        "Loading activity groups failed",
      );
    }
  };
};

export const setActivityGroupController = (
  useCase: ISetActivityGroupUseCase,
) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { activityGroupID } = request.body as { activityGroupID: number };
      await useCase.execute(activityGroupID, request.authenticatedUser.userUUID);
      return reply.status(200).send({ message: "Activity group updated" });
    } catch (error) {
      return sendGroupError(
        request,
        reply,
        error,
        "Joining activity group failed",
      );
    }
  };
};

export const leaveActivityGroupController = (
  useCase: ILeaveActivityGroupUseCase,
) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await useCase.execute(request.authenticatedUser.userUUID);
      return reply.status(200).send({ message: "Activity group left" });
    } catch (error) {
      return sendGroupError(
        request,
        reply,
        error,
        "Leaving activity group failed",
      );
    }
  };
};

// export const getAllDepartmentsController = (useCase: IGetAllDepartments) => {
//   return async (request: FastifyRequest, reply: FastifyReply) => {
//     try {

//       const result = await useCase.execute();
//       const data = result?.map(item => GroupDTO.fromDomain(item).toJson());

//      return reply.status(200).send({
//         message: "All departments",
//         data: data
//       });

//     } catch (error) {
//       return reply.status(500).send({
//         error: error instanceof Error ? error.message : "Internal Server Error"
//       });
//     }
//   };
// };
