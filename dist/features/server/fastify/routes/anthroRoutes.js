"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.anthroRoutes = anthroRoutes;
const saveAntrho_usecase_ts_1 = require("../../../../core/application/usecases/anthropometric/saveAntrho_usecase.js");
const anthro_repo_ts_1 = __importDefault(require("../../../external/mssql/queries/anthro_repo.js"));
const anthropController_ts_1 = require("../../fastify/controllers/anthropController.js");
const getAllAnthro_usecase_ts_1 = require("../../../../core/application/usecases/anthropometric/getAllAnthro_usecase.js");
const getByUserCode_usercase_ts_1 = require("../../../../core/application/usecases/anthropometric/getByUserCode_usercase.js");
const repository = new anthro_repo_ts_1.default;
const saveUseCase = new saveAntrho_usecase_ts_1.SaveAnthroUseCase(repository);
const getAllUseCase = new getAllAnthro_usecase_ts_1.GetAllAnthroUseCase(repository);
const getByUserCodeCase = new getByUserCode_usercase_ts_1.GetByUserIDUseCase(repository);
const saveController = (0, anthropController_ts_1.SaveAnthroController)(saveUseCase);
const getAllController = (0, anthropController_ts_1.GetAllAnthroController)(getAllUseCase);
const getByUserCodeController = (0, anthropController_ts_1.GetByUserCodeAnthroController)(getByUserCodeCase);
async function anthroRoutes(fastify) {
    fastify.post("/save", saveController);
    fastify.get("/get/all", getAllController);
    fastify.get("/get/:userCode", getByUserCodeController);
}
//# sourceMappingURL=anthroRoutes.js.map