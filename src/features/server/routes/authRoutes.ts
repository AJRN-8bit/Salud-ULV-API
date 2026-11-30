import type { FastifyInstance } from "fastify";
import {
  changePasswordController,
  deleteAccountController,
  loginUserController,
  refreshSessionController,
  registerUserController,
  userExistsController,
} from "../controllers/authController.ts";
import { authenticateRequest } from "../authenticatedUser.ts";

import { BcryptService } from "../../external/services/hashService.ts";
import { JwtService } from "../../external/services/tokenService.ts";
import AuthRepository from "../../external/mssql/queries/userAuth_repo.ts";
import AuthUseCase from "../../../core/application/usecases/auth/auth_use-case.ts";
import { OtpService } from "../../external/services/otpService.ts";
import {
  sendOtpController,
  verifyOtpController,
} from "../controllers/otpController.ts";
import { OtpRateLimiter } from "../middleware/otpRateLimit.ts";
import { LoginRateLimiter } from "../middleware/loginRateLimit.ts";

// Dependencies
const repository = new AuthRepository();
const hashService = new BcryptService();
const tokenService = new JwtService();
const useCase = new AuthUseCase(repository, hashService, tokenService);
const otpService = new OtpService();

// Use cases
const userExistsUseCase = userExistsController(useCase);
const registerUseCase = registerUserController(useCase, otpService);
const refreshSession = refreshSessionController(useCase);
const changePwUseCase = changePasswordController(useCase, otpService);
const deleteAccUseCase = deleteAccountController(useCase, tokenService);

// El proveedor del código, los límites y el inicio de sesión se pueden sustituir en las pruebas.
export interface AuthRoutesOptions {
  otp?: OtpService;
  otpLimits?: OtpRateLimiter;
  login?: Pick<AuthUseCase, "login">;
  loginLimits?: LoginRateLimiter;
}

// Routes
export async function authRoutes(fastify: FastifyInstance, options: AuthRoutesOptions = {}) {
  const otp = options.otp ?? otpService;
  const limits = options.otpLimits ?? new OtpRateLimiter();
  const sendOtp = sendOtpController(otp, limits);
  const verifyOtp = verifyOtpController(otp, limits);
  const loginUseCase = loginUserController(
    options.login ?? useCase,
    options.loginLimits ?? new LoginRateLimiter(),
  );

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
    preHandler: authenticateRequest,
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
