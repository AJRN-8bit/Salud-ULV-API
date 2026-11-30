"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRoutes = authRoutes;
const authController_ts_1 = require("../controllers/authController.js");
const authenticatedUser_ts_1 = require("../authenticatedUser.js");
const hashService_ts_1 = require("../../external/services/hashService.js");
const tokenService_ts_1 = require("../../external/services/tokenService.js");
const userAuth_repo_ts_1 = __importDefault(require("../../external/mssql/queries/userAuth_repo.js"));
const auth_use_case_ts_1 = __importDefault(require("../../../core/application/usecases/auth/auth_use-case.js"));
const otpService_ts_1 = require("../../external/services/otpService.js");
const otpController_ts_1 = require("../controllers/otpController.js");
const otpRateLimit_ts_1 = require("../middleware/otpRateLimit.js");
const loginRateLimit_ts_1 = require("../middleware/loginRateLimit.js");
// Dependencies
const repository = new userAuth_repo_ts_1.default();
const hashService = new hashService_ts_1.BcryptService();
const tokenService = new tokenService_ts_1.JwtService();
const useCase = new auth_use_case_ts_1.default(repository, hashService, tokenService);
const otpService = new otpService_ts_1.OtpService();
// Use cases
const userExistsUseCase = (0, authController_ts_1.userExistsController)(useCase);
const registerUseCase = (0, authController_ts_1.registerUserController)(useCase, otpService);
const refreshSession = (0, authController_ts_1.refreshSessionController)(useCase);
const changePwUseCase = (0, authController_ts_1.changePasswordController)(useCase, otpService);
const deleteAccUseCase = (0, authController_ts_1.deleteAccountController)(useCase, tokenService);
// Routes
async function authRoutes(fastify, options = {}) {
    const otp = options.otp ?? otpService;
    const limits = options.otpLimits ?? new otpRateLimit_ts_1.OtpRateLimiter();
    const sendOtp = (0, otpController_ts_1.sendOtpController)(otp, limits);
    const verifyOtp = (0, otpController_ts_1.verifyOtpController)(otp, limits);
    const loginUseCase = (0, authController_ts_1.loginUserController)(options.login ?? useCase, options.loginLimits ?? new loginRateLimit_ts_1.LoginRateLimiter());
    fastify.post("/user/exists", {
        schema: {
            body: {
                type: "object",
                additionalProperties: false,
                required: ["userCode", "email"],
                properties: {
                    userCode: { type: "string", minLength: 1, maxLength: 10 },
                    email: { type: "string", format: "email", maxLength: 254 },
                },
            },
        },
        handler: userExistsUseCase,
    });
    fastify.post("/register", {
        schema: {
            body: {
                type: "object",
                additionalProperties: false,
                required: ["user", "password", "typeID", "verificationToken"],
                properties: {
                    user: {
                        type: "object",
                        additionalProperties: false,
                        required: [
                            "userUUID",
                            "userCode",
                            "firstname",
                            "surname",
                            "lastname",
                            "email",
                            "createdAt",
                        ],
                        properties: {
                            userUUID: { type: "string", format: "uuid" },
                            userCode: { type: "string", minLength: 1, maxLength: 10 },
                            firstname: { type: "string", minLength: 1, maxLength: 50 },
                            surname: { type: "string", minLength: 1, maxLength: 80 },
                            lastname: { type: "string", maxLength: 80 },
                            email: { type: "string", format: "email", maxLength: 254 },
                            createdAt: { type: "string", format: "date-time" },
                        },
                    },
                    password: { type: "string", minLength: 8, maxLength: 128 },
                    typeID: { type: "integer", enum: [1, 2] },
                    verificationToken: { type: "string", minLength: 1, maxLength: 4096 },
                },
            },
        },
        handler: registerUseCase,
    });
    fastify.post("/login", {
        schema: {
            body: {
                type: "object",
                additionalProperties: false,
                required: ["input", "password"],
                properties: {
                    input: { type: "string", minLength: 1, maxLength: 254 },
                    password: { type: "string", minLength: 1, maxLength: 128 },
                },
            },
        },
        handler: loginUseCase,
    });
    // Renovación de sesión: requiere un token vigente y devuelve uno nuevo de 21 días.
    fastify.post("/refresh", {
        preHandler: authenticatedUser_ts_1.authenticateRequest,
        handler: refreshSession,
    });
    fastify.post("/changePw", {
        schema: {
            body: {
                type: "object",
                additionalProperties: false,
                required: ["email", "newPassword", "verificationToken"],
                properties: {
                    email: { type: "string", format: "email", maxLength: 254 },
                    newPassword: { type: "string", minLength: 8, maxLength: 128 },
                    verificationToken: { type: "string", minLength: 1, maxLength: 4096 },
                },
            },
        },
        handler: changePwUseCase,
    });
    fastify.delete("/deleteAcc", deleteAccUseCase);
    fastify.post("/otp/send", sendOtp);
    fastify.post("/otp/verify", verifyOtp);
}
//# sourceMappingURL=authRoutes.js.map