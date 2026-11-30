"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.anthroRoutes = anthroRoutes;
const saveAntrho_usecase_ts_1 = require("../../../core/application/usecases/anthropometric/saveAntrho_usecase.js");
const anthro_repo_ts_1 = __importDefault(require("../../external/mssql/queries/anthro_repo.js"));
const anthropController_ts_1 = require("../controllers/anthropController.js");
const getAllAnthro_usecase_ts_1 = require("../../../core/application/usecases/anthropometric/getAllAnthro_usecase.js");
const getByUserCode_usercase_ts_1 = require("../../../core/application/usecases/anthropometric/getByUserCode_usercase.js");
const authenticatedUser_ts_1 = require("../authenticatedUser.js");
const repository = new anthro_repo_ts_1.default();
const saveUseCase = new saveAntrho_usecase_ts_1.SaveAnthroUseCase(repository);
const getAllUseCase = new getAllAnthro_usecase_ts_1.GetAllAnthroUseCase(repository);
const getByUserCodeCase = new getByUserCode_usercase_ts_1.GetByUserIDUseCase(repository);
const saveController = (0, anthropController_ts_1.SaveAnthroController)(saveUseCase);
const getAllController = (0, anthropController_ts_1.GetAllAnthroController)(getAllUseCase);
const getByUserCodeController = (0, anthropController_ts_1.GetByUserCodeAnthroController)(getByUserCodeCase);
async function anthroRoutes(fastify) {
    fastify.post("/save", {
        preHandler: authenticatedUser_ts_1.authenticateRequest,
        schema: {
            body: {
                type: "object",
                additionalProperties: false,
                required: [
                    "anthropometricID",
                    "height",
                    "weight",
                    "smm",
                    "fatMass",
                    "bodyFatPercentage",
                    "bmi",
                    "whr",
                    "registeredAt",
                ],
                properties: {
                    anthropometricID: { type: "string", format: "uuid" },
                    height: { type: "number", minimum: 0, maximum: 300 },
                    weight: { type: "number", minimum: 0, maximum: 700 },
                    // Solo se aceptan registros con datos avanzados: smm, % de grasa e
                    // ICC mayores que 0. La masa de grasa sí puede ser 0.
                    smm: { type: "number", exclusiveMinimum: 0, maximum: 300 },
                    fatMass: { type: "number", minimum: 0, maximum: 500 },
                    bodyFatPercentage: { type: "number", exclusiveMinimum: 0, maximum: 100 },
                    bmi: { type: "number", minimum: 0, maximum: 150 },
                    whr: { type: "number", exclusiveMinimum: 0, maximum: 5 },
                    registeredAt: { type: "string", format: "date-time" },
                },
            },
        },
        handler: saveController,
    });
    fastify.get("/get/all", { preHandler: authenticatedUser_ts_1.requireAdmin }, getAllController);
    fastify.get("/get/:userCode", { preHandler: authenticatedUser_ts_1.authenticateRequest }, getByUserCodeController);
}
//# sourceMappingURL=anthroRoutes.js.map