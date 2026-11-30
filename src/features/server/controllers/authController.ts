import type { FastifyRequest, FastifyReply } from "fastify";
import type { IAuthUseCase } from "../../../core/application/repositories/use-cases/auth_usecases.ts";
import type { ITokenService } from "../../../core/application/repositories/services/tokenService_repo.ts";
import { UserDTO } from "../../DTOs/userDTO.ts";
import type { OtpService } from "../../external/services/otpService.ts";
import { FieldTooLongError, LastAdminError } from "../../../core/application/usecases/auth/authErrors.ts";
import type { LoginRateLimiter } from "../middleware/loginRateLimit.ts";
import { tooManyRequests } from "../middleware/rateLimit.ts";

export const userExistsController = (useCase: IAuthUseCase) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const body = request.body as any;
      const userCode = body.userCode;
      const email = body.email;

      const exists = await useCase.userExists(userCode, email);

      if (exists) {
        return reply.status(200).send({
          exists,
        });
      }

      return reply.status(404).send({
        exists,
      });
    } catch (error) {
      request.log.error({ err: error }, "User existence check failed");
      return reply.status(500).send({
        error: "Internal Server Error",
      });
    }
  };
};

// //--------------------------------------------------------------------------------------------------------------------------
export const registerUserController = (
  useCase: IAuthUseCase,
  otpService: OtpService,
) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      // const body = request.body as any;
      // console.log(JSON.stringify(request.body, null, 2));

      const { user, password, typeID, verificationToken } = request.body as any;

      // console.log(`In http: ${pUser.userUUID}`);
      const pUser = UserDTO.fromJson(user).toDomain();

      if (
        typeof verificationToken !== "string" ||
        typeof pUser.email !== "string" ||
        !otpService.verifyReceipt(verificationToken, pUser.email)
      ) {
        return reply.status(403).send({ error: "Email verification required" });
      }

      await useCase.registerMember(pUser, password, typeID);

      return reply.status(201).send({
        message: "User added added in successfully",
        // token: token
      });
    } catch (error) {
      if (error instanceof FieldTooLongError) {
        // Dato que no cabe en la base: error del usuario, no del servidor.
        return reply.status(400).send({
          error: "Field too long",
          field: error.field,
          ...(error.maxLength !== undefined && { maxLength: error.maxLength }),
        });
      }
      request.log.error({ err: error }, "User registration failed");
      const message = error instanceof Error ? error.message : "";
      if (message.includes("already exists")) {
        return reply.status(409).send({ error: "User already exists" });
      }
      return reply.status(500).send({ error: "Internal Server Error" });
    }
  };
};

//--------------------------------------------------------------------------------------------------------------------------
export const loginUserController = (useCase: Pick<IAuthUseCase, "login">, limits: LoginRateLimiter) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    // console.log(JSON.stringify(request.body, null, 2));
    const { input, password } = request.body as any;

    // Con demasiados intentos fallidos no se revisa la contraseña.
    const retryAfter = limits.take(request, input);
    if (retryAfter > 0) return tooManyRequests(request, reply, retryAfter);

    try {
      const token = await useCase.login(input, password);
      limits.succeeded(request, input);

      return reply.status(200).send({
        message: "User logged in successfully",
        token: token,
      });
    } catch (error) {
      request.log.error({ err: error }, "Login failed");
      const message = error instanceof Error ? error.message : "";
      if (message.includes("Invalid credentials")) {
        return reply.status(401).send({ error: "Invalid credentials" });
      }
      limits.serverFailed(request, input);
      return reply.status(500).send({ error: "Internal Server Error" });
    }
  };
};

//--------------------------------------------------------------------------------------------------------------------------
// Renovación de sesión: la ruta ya verificó el token (authenticateRequest) y la
// identidad sale de ese token, nunca del cuerpo de la petición.
export const refreshSessionController = (useCase: IAuthUseCase) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const token = await useCase.refreshSession(
        request.authenticatedUser.userUUID,
      );

      return reply.status(200).send({
        message: "Session renewed successfully",
        token: token,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (message.includes("cannot be renewed")) {
        return reply.status(401).send({ error: "Session cannot be renewed" });
      }
      request.log.error({ err: error }, "Session renewal failed");
      return reply.status(500).send({ error: "Internal Server Error" });
    }
  };
};

//--------------------------------------------------------------------------------------------------------------------------
export const changePasswordController = (
  useCase: IAuthUseCase,
  otpService: OtpService,
) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { email, newPassword, verificationToken } = request.body as any;

      if (
        typeof email !== "string" ||
        typeof verificationToken !== "string" ||
        !otpService.verifyReceipt(verificationToken, email)
      ) {
        return reply.status(403).send({ error: "Email verification required" });
      }

      await useCase.changePassword(email, newPassword);

      return reply.status(200).send({
        message: "Password changed successfuly",
      });
    } catch (error) {
      request.log.error({ err: error }, "Password change failed");
      return reply.status(500).send({
        error: "Internal Server Error",
      });
    }
  };
};

//--------------------------------------------------------------------------------------------------------------------------
export const deleteAccountController = (
  useCase: IAuthUseCase,
  tokenService: ITokenService,
) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { email } = request.body as any;

      const authorization = request.headers.authorization;
      const token = authorization?.startsWith("Bearer ")
        ? authorization.substring(7)
        : null;
      if (!token || typeof email !== "string") {
        return reply.status(401).send({ error: "Authentication required" });
      }

      let payload: string | object | null;
      try {
        payload = await tokenService.verify(token);
      } catch {
        return reply
          .status(401)
          .send({ error: "Invalid authentication token" });
      }

      const authenticatedEmail =
        typeof payload === "object" &&
        payload !== null &&
        "user" in payload &&
        typeof payload.user === "object" &&
        payload.user !== null &&
        "email" in payload.user
          ? payload.user.email
          : null;
      if (authenticatedEmail !== email) {
        return reply.status(403).send({ error: "Account mismatch" });
      }

      await useCase.deleteAccount(email);

      return reply.status(200).send({
        message: "Account deleted successfully",
      });
    } catch (error) {
      if (error instanceof LastAdminError) {
        return reply.status(409).send({ error: error.message });
      }
      request.log.error({ err: error }, "Account deletion failed");
      return reply.status(500).send({
        error: "Internal Server Error",
      });
    }
  };
};
