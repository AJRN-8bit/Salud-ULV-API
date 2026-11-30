import type { FastifyInstance } from "fastify";
import type { IGroupRepo } from "../../../core/application/repositories/repos/groups_repo.ts";
import {
  GetActivityGroupsUseCase,
  LeaveActivityGroupUseCase,
  SetActivityGroupUseCase,
} from "../../../core/application/usecases/group/activityGroups_use-case.ts";
import AddMemberUseCase from "../../../core/application/usecases/group/addMember_use-case.ts";
import { GetGroupWithMembersUseCase } from "../../../core/application/usecases/group/getGroupWIthMembers_user-case.ts";
import { GetGroupsListUseCase } from "../../../core/application/usecases/group/getGroupList_use-case.ts";
import { GetMyGroupsUseCase } from "../../../core/application/usecases/group/getMyGroups_use-case.ts";
import GroupRepo from "../../external/mssql/queries/group_repo.ts";
import type { IGroupImageRepo } from "../../../core/application/repositories/repos/groupImages_repo.ts";
import { GetGroupImageUseCase } from "../../../core/application/usecases/group/groupImage_use-case.ts";
import GroupImageRepo from "../../external/mssql/queries/groupImages_repo.ts";
import { getGroupImageController, imageParamsSchema } from "../controllers/groupImageController.ts";
import { authenticateRequest } from "../authenticatedUser.ts";
import {
  addMemberToGroupController,
  getActivityGroupsController,
  getGroupsListController,
  getGroupWithMembersController,
  getMyGroupsController,
  leaveActivityGroupController,
  setActivityGroupController,
} from "../controllers/groupController.ts";

// UC-401 (cambios): el repositorio se puede sustituir al construir el servidor
// (pruebas); nuevas rutas "mis grupos" y grupos de actividad:
//   GET    /groups/me                    mis dos grupos con sus integrantes
//   GET    /groups/get/:memberType       árbol de grupos de ULV
//   POST   /groups/add                   unirse al grupo de ULV (una sola vez)
//   GET    /groups/get/members/:groupID  un grupo de ULV (el propio o admin)
//   GET    /groups/activity              grupos de actividad disponibles
//   PUT    /groups/activity              unirse o cambiar de grupo de actividad
//   DELETE /groups/activity              salir del grupo de actividad
//   GET    /groups/images/:kind/:id      UC-403: imagen del grupo (ulv | activity)
export interface GroupRoutesOptions {
  repository?: IGroupRepo;
  images?: IGroupImageRepo;
}

export async function groupRoutes(
  fastify: FastifyInstance,
  options: GroupRoutesOptions = {},
) {
  const repository = options.repository ?? new GroupRepo();
  const images = options.images ?? new GroupImageRepo();

  fastify.addHook("preHandler", authenticateRequest);

  fastify.post("/add", {
    schema: {
      body: {
        type: "object",
        additionalProperties: false,
        required: ["groupID"],
        properties: {
          groupID: { type: "integer", minimum: 1 },
        },
      },
    },
    handler: addMemberToGroupController(new AddMemberUseCase(repository)),
  });
  fastify.get(
    "/get/members/:groupID",
    getGroupWithMembersController(new GetGroupWithMembersUseCase(repository)),
  );
  fastify.get(
    "/get/:memberType",
    getGroupsListController(new GetGroupsListUseCase(repository)),
  );
  fastify.get(
    "/me",
    getMyGroupsController(new GetMyGroupsUseCase(repository, images)),
  );
  // UC-403: la propia o, en un grupo ULV, la del superior más cercano.
  fastify.get("/images/:kind/:id", {
    schema: { params: imageParamsSchema },
    handler: getGroupImageController(new GetGroupImageUseCase(images)),
  });
  fastify.get(
    "/activity",
    getActivityGroupsController(new GetActivityGroupsUseCase(repository)),
  );
  fastify.put("/activity", {
    schema: {
      body: {
        type: "object",
        additionalProperties: false,
        required: ["activityGroupID"],
        properties: {
          activityGroupID: { type: "integer", minimum: 1 },
        },
      },
    },
    handler: setActivityGroupController(
      new SetActivityGroupUseCase(repository),
    ),
  });
  fastify.delete(
    "/activity",
    leaveActivityGroupController(new LeaveActivityGroupUseCase(repository)),
  );
}
