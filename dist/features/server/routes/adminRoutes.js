"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminRoutes = adminRoutes;
const getAllAnthroRecords_ts_1 = require("../../../core/application/usecases/admin/getAllAnthroRecords.js");
const getAllUsers_ts_1 = require("../../../core/application/usecases/admin/getAllUsers.js");
const getGroupMemberships_ts_1 = require("../../../core/application/usecases/admin/getGroupMemberships.js");
const getUserDetail_ts_1 = require("../../../core/application/usecases/admin/getUserDetail.js");
const activityRecords_repo_ts_1 = __importDefault(require("../../external/mssql/queries/activityRecords_repo.js"));
const anthroRecords_repo_ts_1 = __importDefault(require("../../external/mssql/queries/anthroRecords_repo.js"));
const groupMemberships_repo_ts_1 = __importDefault(require("../../external/mssql/queries/groupMemberships_repo.js"));
const group_repo_ts_1 = __importDefault(require("../../external/mssql/queries/group_repo.js"));
const userSummary_repo_ts_1 = __importDefault(require("../../external/mssql/queries/userSummary_repo.js"));
const authenticatedUser_ts_1 = require("../authenticatedUser.js");
const adminController_ts_1 = require("../controllers/adminController.js");
const groupImage_use_case_ts_1 = require("../../../core/application/usecases/group/groupImage_use-case.js");
const jpeg_ts_1 = require("../../../core/application/usecases/group/jpeg.js");
const groupImages_repo_ts_1 = __importDefault(require("../../external/mssql/queries/groupImages_repo.js"));
const groupImageController_ts_1 = require("../controllers/groupImageController.js");
async function adminRoutes(fastify, options = {}) {
    // Repositorios reales, salvo que una prueba entregue otros.
    const users = options.users ?? new userSummary_repo_ts_1.default();
    const groups = options.groups ?? new group_repo_ts_1.default();
    const anthropometrics = options.anthropometrics ?? new anthroRecords_repo_ts_1.default();
    const profiles = options.profiles ?? new userSummary_repo_ts_1.default();
    const activities = options.activities ?? new activityRecords_repo_ts_1.default();
    const memberships = options.memberships ?? new groupMemberships_repo_ts_1.default();
    const images = options.images ?? new groupImages_repo_ts_1.default();
    // UC-403: la subida manda el JPG como cuerpo, sin librerías de formularios.
    fastify.addContentTypeParser("image/jpeg", { parseAs: "buffer" }, (_request, body, done) => done(null, body));
    // Se exige rol Admin antes de cualquier ruta de este archivo.
    fastify.addHook("onRequest", authenticatedUser_ts_1.requireAdmin);
    fastify.get("/users", {
        handler: (0, adminController_ts_1.getAllUsersController)(new getAllUsers_ts_1.GetAllUsersUseCase(users)),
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
        handler: (0, adminController_ts_1.getUserDetailController)(new getUserDetail_ts_1.GetUserDetailUseCase(profiles, anthropometrics, activities)),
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
        handler: (0, adminController_ts_1.changeAdminRoleController)(fastify.adminRoles),
    });
    fastify.get("/groups", { handler: (0, adminController_ts_1.getGroupTreeController)(groups) });
    // UC-501: solo consulta; sin parámetros.
    fastify.get("/groups/memberships", {
        handler: (0, adminController_ts_1.getGroupMembershipsController)(new getGroupMemberships_ts_1.GetGroupMembershipsUseCase(memberships)),
    });
    fastify.get("/groups/images", {
        handler: (0, groupImageController_ts_1.listGroupImagesController)(new groupImage_use_case_ts_1.ListGroupImagesUseCase(images)),
    });
    fastify.put("/groups/images/:kind/:id", {
        // Mayor que el límite general (256 KB), solo para esta ruta.
        bodyLimit: jpeg_ts_1.MAX_IMAGE_BYTES,
        schema: { params: groupImageController_ts_1.imageParamsSchema },
        errorHandler: groupImageController_ts_1.imageUploadErrorHandler,
        handler: (0, groupImageController_ts_1.saveGroupImageController)(new groupImage_use_case_ts_1.SaveGroupImageUseCase(images)),
    });
    fastify.delete("/groups/images/:kind/:id", {
        schema: { params: groupImageController_ts_1.imageParamsSchema },
        handler: (0, groupImageController_ts_1.removeGroupImageController)(new groupImage_use_case_ts_1.RemoveGroupImageUseCase(images)),
    });
    fastify.get("/anthropometrics", {
        handler: (0, adminController_ts_1.getAllAnthroRecordsController)(new getAllAnthroRecords_ts_1.GetAllAnthroRecordsUseCase(anthropometrics)),
    });
}
//# sourceMappingURL=adminRoutes.js.map