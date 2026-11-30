import type { FastifyInstance } from "fastify";
import type { IAnthroRecordRepo } from "../../../core/application/repositories/repos/anthroRecords_repo.ts";
import type { IActivityRecordsRepo } from "../../../core/application/repositories/repos/activityRecords_repo.ts";
import type { IGroupMembershipRepo } from "../../../core/application/repositories/repos/groupMemberships_repo.ts";
import type { IGroupRepo } from "../../../core/application/repositories/repos/groups_repo.ts";
import type { IUserProfileRepo } from "../../../core/application/repositories/repos/userProfile_repo.ts";
import type { IUserSummaryRepo } from "../../../core/application/repositories/repos/userSummary_repo.ts";
import { GetAllAnthroRecordsUseCase } from "../../../core/application/usecases/admin/getAllAnthroRecords.ts";
import { GetAllUsersUseCase } from "../../../core/application/usecases/admin/getAllUsers.ts";
import { GetGroupMembershipsUseCase } from "../../../core/application/usecases/admin/getGroupMemberships.ts";
import { GetUserDetailUseCase } from "../../../core/application/usecases/admin/getUserDetail.ts";
import ActivityRecordsRepo from "../../external/mssql/queries/activityRecords_repo.ts";
import AnthroRecordRepo from "../../external/mssql/queries/anthroRecords_repo.ts";
import GroupMembershipRepo from "../../external/mssql/queries/groupMemberships_repo.ts";
import GroupRepo from "../../external/mssql/queries/group_repo.ts";
import UserSummaryRepo from "../../external/mssql/queries/userSummary_repo.ts";
import { requireAdmin } from "../authenticatedUser.ts";
import {
  changeAdminRoleController,
  getAllAnthroRecordsController,
  getAllUsersController,
  getGroupMembershipsController,
  getGroupTreeController,
  getUserDetailController,
} from "../controllers/adminController.ts";
import type { IGroupImageRepo } from "../../../core/application/repositories/repos/groupImages_repo.ts";
import {
  ListGroupImagesUseCase,
  RemoveGroupImageUseCase,
  SaveGroupImageUseCase,
} from "../../../core/application/usecases/group/groupImage_use-case.ts";
import { MAX_IMAGE_BYTES } from "../../../core/application/usecases/group/jpeg.ts";
import GroupImageRepo from "../../external/mssql/queries/groupImages_repo.ts";
import {
  imageParamsSchema,
  imageUploadErrorHandler,
  listGroupImagesController,
  removeGroupImageController,
  saveGroupImageController,
} from "../controllers/groupImageController.ts";

// Consultas del panel web. Todo lo que cuelgue de /admin exige rol Admin.
//   GET /admin/users
//   GET /admin/groups   árbol completo de grupos (ambos tipos de miembro)
//   GET /admin/groups/memberships   UC-501: grupos de cada persona y desde cuándo
//   GET /admin/anthropometrics   UC-301: todos los registros con datos de su dueño
//   POST /admin/users/detail     UC-202: datos de una persona; la matrícula va en
//                                el cuerpo para que no quede en direcciones ni registros
//   POST /admin/users/role       UC-003: dar o quitar el rol de administrador
//   GET    /admin/groups/images             UC-403: qué grupos tienen imagen propia
//   PUT    /admin/groups/images/:kind/:id   UC-403: guardar (cuerpo: el JPG)
//   DELETE /admin/groups/images/:kind/:id   UC-403: quitar
export interface AdminRoutesOptions {
  users?: IUserSummaryRepo;
  groups?: Pick<IGroupRepo, "getGroupTree">;
  anthropometrics?: IAnthroRecordRepo;
  // UC-202: una cuenta y sus actividades.
  profiles?: IUserProfileRepo;
  activities?: IActivityRecordsRepo;
  // UC-501: grupos de cada persona.
  memberships?: IGroupMembershipRepo;
  // UC-403: imágenes de los grupos.
  images?: IGroupImageRepo;
}

export async function adminRoutes(fastify: FastifyInstance, options: AdminRoutesOptions = {}) {
  // Repositorios reales, salvo que una prueba entregue otros.
  const users = options.users ?? new UserSummaryRepo();
  const groups = options.groups ?? new GroupRepo();
  const anthropometrics = options.anthropometrics ?? new AnthroRecordRepo();
  const profiles = options.profiles ?? new UserSummaryRepo();
  const activities = options.activities ?? new ActivityRecordsRepo();
  const memberships = options.memberships ?? new GroupMembershipRepo();
  const images = options.images ?? new GroupImageRepo();

  // UC-403: la subida manda el JPG como cuerpo, sin librerías de formularios.
  fastify.addContentTypeParser("image/jpeg", { parseAs: "buffer" }, (_request, body, done) =>
    done(null, body),
  );

  // Se exige rol Admin antes de cualquier ruta de este archivo.
  fastify.addHook("onRequest", requireAdmin);

  fastify.get("/users", {
    handler: getAllUsersController(new GetAllUsersUseCase(users)),
  });
  // UC-202: solo consulta; se usa POST para no poner la matrícula en la dirección.
  fastify.post("/users/detail", {
    schema: {
      body: {
        type: "object",
        required: ["userCode"],
        properties: { userCode: { type: "string", minLength: 1, maxLength: 10 } },
      },
    },
    handler: getUserDetailController(new GetUserDetailUseCase(profiles, anthropometrics, activities)),
  });
  // UC-003: la única modificación que el panel hace sobre un usuario.
  fastify.post("/users/role", {
    schema: {
      body: {
        type: "object",
        additionalProperties: false,
        required: ["userCode", "admin"],
        properties: {
          userCode: { type: "string", minLength: 1, maxLength: 10 },
          admin: { type: "boolean" },
        },
      },
    },
    handler: changeAdminRoleController(fastify.adminRoles),
  });
  fastify.get("/groups", { handler: getGroupTreeController(groups) });
  // UC-501: solo consulta; sin parámetros.
  fastify.get("/groups/memberships", {
    handler: getGroupMembershipsController(new GetGroupMembershipsUseCase(memberships)),
  });
  fastify.get("/groups/images", {
    handler: listGroupImagesController(new ListGroupImagesUseCase(images)),
  });
  fastify.put("/groups/images/:kind/:id", {
    // Mayor que el límite general (256 KB), solo para esta ruta.
    bodyLimit: MAX_IMAGE_BYTES,
    schema: { params: imageParamsSchema },
    errorHandler: imageUploadErrorHandler,
    handler: saveGroupImageController(new SaveGroupImageUseCase(images)),
  });
  fastify.delete("/groups/images/:kind/:id", {
    schema: { params: imageParamsSchema },
    handler: removeGroupImageController(new RemoveGroupImageUseCase(images)),
  });
  fastify.get("/anthropometrics", {
    handler: getAllAnthroRecordsController(new GetAllAnthroRecordsUseCase(anthropometrics)),
  });
}
