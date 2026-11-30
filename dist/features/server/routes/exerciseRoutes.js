"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.exerciseRoutes = exerciseRoutes;
const activity_usecases_ts_1 = require("../../../core/application/usecases/exercise/activity_usecases.js");
const activities_ts_1 = require("../../../core/models/activities.js");
const activity_repo_ts_1 = __importDefault(require("../../external/mssql/queries/activity_repo.js"));
const authenticatedUser_ts_1 = require("../authenticatedUser.js");
const activityController_ts_1 = require("../controllers/activityController.js");
const number = (maximum, minimum = 0) => ({ type: "number", minimum, maximum });
const common = {
    activityID: { type: "string", format: "uuid" },
    registeredAt: { type: "string", format: "date-time" },
    durationMs: { type: "integer", minimum: 0, maximum: 172_800_000 },
    caloriesBurned: number(100_000),
    distance: number(1_000_000),
    avgPace: number(100_000),
    elevationGain: number(100_000, -100_000),
    avgCadence: number(1000),
    heartRate: { type: ["number", "null"], minimum: 0, maximum: 300 },
};
const speeds = { speed: number(100), avgSpeed: number(100) };
const typeProperties = {
    walk: {
        steps: { type: "integer", minimum: 0, maximum: 500_000 },
        avgSteps: number(500_000),
        recordingMode: { type: "string", enum: ["manual", "automatic"] },
    },
    running: speeds,
    cycling: { ...speeds, avgElevationGain: number(100_000, -100_000) },
};
function bodySchema(type) {
    const properties = { ...common, ...typeProperties[type] };
    return {
        type: "object",
        additionalProperties: false,
        required: Object.keys(properties).filter((key) => key !== "heartRate" && key !== "recordingMode"),
        properties,
    };
}
async function exerciseRoutes(fastify, options = {}) {
    const repository = options.repository ?? new activity_repo_ts_1.default();
    const save = new activity_usecases_ts_1.SaveActivityUseCase(repository);
    const remove = new activity_usecases_ts_1.DeleteActivityUseCase(repository);
    // En onRequest: sin sesión es 401 antes de validar el cuerpo.
    fastify.addHook("onRequest", authenticatedUser_ts_1.authenticateRequest);
    for (const type of activities_ts_1.ACTIVITY_TYPES) {
        fastify.post(`/${type}`, {
            schema: { body: bodySchema(type) },
            handler: (0, activityController_ts_1.saveActivityController)(type, save),
        });
        fastify.delete(`/${type}/:activityID`, {
            schema: { params: { type: "object", properties: { activityID: { type: "string", format: "uuid" } } } },
            handler: (0, activityController_ts_1.deleteActivityController)(type, remove),
        });
    }
}
//# sourceMappingURL=exerciseRoutes.js.map