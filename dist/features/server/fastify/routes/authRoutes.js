"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRoutes = authRoutes;
const authController_ts_1 = require("../../fastify/controllers/authController.js");
const hashService_ts_1 = require("../../../external/services/hashService.js");
const tokenService_ts_1 = require("../../../external/services/tokenService.js");
const userAuth_repo_ts_1 = __importDefault(require("../../../external/mssql/queries/userAuth_repo.js"));
const auth_use_case_ts_1 = __importDefault(require("../../../../core/application/usecases/auth/auth_use-case.js"));
// Dependencies
const repository = new userAuth_repo_ts_1.default;
const hashService = new hashService_ts_1.BcryptService;
const tokenService = new tokenService_ts_1.JwtService;
const useCase = new auth_use_case_ts_1.default(repository, hashService, tokenService);
// Use cases
const userExistsUseCase = (0, authController_ts_1.userExistsController)(useCase);
const registerUseCase = (0, authController_ts_1.registerUserController)(useCase);
const loginUseCase = (0, authController_ts_1.loginUserController)(useCase);
const changePwUseCase = (0, authController_ts_1.changePasswordController)(useCase);
const deleteAccUseCase = (0, authController_ts_1.deleteAccountController)(useCase);
// Routes
async function authRoutes(fastify) {
    fastify.post("/user/exists", userExistsUseCase);
    fastify.post("/register", registerUseCase);
    fastify.post("/login", loginUseCase);
    fastify.post("/changePw", changePwUseCase);
    fastify.delete("/deleteAcc", deleteAccUseCase);
}
//# sourceMappingURL=authRoutes.js.map