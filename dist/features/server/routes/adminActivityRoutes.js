"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminActivityRoutes = adminActivityRoutes;
const getActivityRecords_ts_1 = require("../../../core/application/usecases/admin/getActivityRecords.js");
const activities_ts_1 = require("../../../core/models/activities.js");
const activityRecords_repo_ts_1 = __importDefault(require("../../external/mssql/queries/activityRecords_repo.js"));
const authenticatedUser_ts_1 = require("../authenticatedUser.js");
const adminActivityController_ts_1 = require("../controllers/adminActivityController.js");
async function adminActivityRoutes(fastify, options = {}) {
    const repository = options.repository ?? new activityRecords_repo_ts_1.default();
    // En onRequest: sin rol Admin no se llega ni a validar la petición.
    fastify.addHook("onRequest", authenticatedUser_ts_1.requireAdmin);
    fastify.get("/:type", {
        schema: {
            params: {
                type: "object",
                properties: { type: { type: "string", enum: [...activities_ts_1.ACTIVITY_TYPES] } },
            },
        },
        handler: (0, adminActivityController_ts_1.getActivityRecordsController)(new getActivityRecords_ts_1.GetActivityRecordsUseCase(repository)),
    });
}
//# sourceMappingURL=adminActivityRoutes.js.map