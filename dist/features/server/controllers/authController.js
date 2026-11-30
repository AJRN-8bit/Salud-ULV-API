"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteAccountController = exports.changePasswordController = exports.refreshSessionController = exports.loginUserController = exports.registerUserController = exports.userExistsController = void 0;
const userDTO_ts_1 = require("../../DTOs/userDTO.js");
const authErrors_ts_1 = require("../../../core/application/usecases/auth/authErrors.js");
const rateLimit_ts_1 = require("../middleware/rateLimit.js");
const userExistsController = (useCase) => {
    return async (request, reply) => {
        try {
            const body = request.body;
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
        }
        catch (error) {
            request.log.error({ err: error }, "User existence check failed");
            return reply.status(500).send({
                error: "Internal Server Error",
            });
        }
    };
};
exports.userExistsController = userExistsController;
// //--------------------------------------------------------------------------------------------------------------------------
const registerUserController = (useCase, otpService) => {
    return async (request, reply) => {
        try {
            // const body = request.body as any;
            // console.log(JSON.stringify(request.body, null, 2));
            const { user, password, typeID, verificationToken } = request.body;
            // console.log(`In http: ${pUser.userUUID}`);
            const pUser = userDTO_ts_1.UserDTO.fromJson(user).toDomain();
            if (typeof verificationToken !== "string" ||
                typeof pUser.email !== "string" ||
                !otpService.verifyReceipt(verificationToken, pUser.email)) {
                return reply.status(403).send({ error: "Email verification required" });
            }
            await useCase.registerMember(pUser, password, typeID);
            return reply.status(201).send({
                message: "User added added in successfully",
                // token: token
            });
        }
        catch (error) {
            if (error instanceof authErrors_ts_1.FieldTooLongError) {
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
exports.registerUserController = registerUserController;
//--------------------------------------------------------------------------------------------------------------------------
const loginUserController = (useCase, limits) => {
    return async (request, reply) => {
        // console.log(JSON.stringify(request.body, null, 2));
        const { input, password } = request.body;
        // Con demasiados intentos fallidos no se revisa la contraseña.
        const retryAfter = limits.take(request, input);
        if (retryAfter > 0)
            return (0, rateLimit_ts_1.tooManyRequests)(request, reply, retryAfter);
        try {
            const token = await useCase.login(input, password);
            limits.succeeded(request, input);
            return reply.status(200).send({
                message: "User logged in successfully",
                token: token,
            });
        }
        catch (error) {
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
exports.loginUserController = loginUserController;
//--------------------------------------------------------------------------------------------------------------------------
// Renovación de sesión: la ruta ya verificó el token (authenticateRequest) y la
// identidad sale de ese token, nunca del cuerpo de la petición.
const refreshSessionController = (useCase) => {
    return async (request, reply) => {
        try {
            const token = await useCase.refreshSession(request.authenticatedUser.userUUID);
            return reply.status(200).send({
                message: "Session renewed successfully",
                token: token,
            });
        }
        catch (error) {
            const message = error instanceof Error ? error.message : "";
            if (message.includes("cannot be renewed")) {
                return reply.status(401).send({ error: "Session cannot be renewed" });
            }
            request.log.error({ err: error }, "Session renewal failed");
            return reply.status(500).send({ error: "Internal Server Error" });
        }
    };
};
exports.refreshSessionController = refreshSessionController;
//--------------------------------------------------------------------------------------------------------------------------
const changePasswordController = (useCase, otpService) => {
    return async (request, reply) => {
        try {
            const { email, newPassword, verificationToken } = request.body;
            if (typeof email !== "string" ||
                typeof verificationToken !== "string" ||
                !otpService.verifyReceipt(verificationToken, email)) {
                return reply.status(403).send({ error: "Email verification required" });
            }
            await useCase.changePassword(email, newPassword);
            return reply.status(200).send({
                message: "Password changed successfuly",
            });
        }
        catch (error) {
            request.log.error({ err: error }, "Password change failed");
            return reply.status(500).send({
                error: "Internal Server Error",
            });
        }
    };
};
exports.changePasswordController = changePasswordController;
//--------------------------------------------------------------------------------------------------------------------------
const deleteAccountController = (useCase, tokenService) => {
    return async (request, reply) => {
        try {
            const { email } = request.body;
            const authorization = request.headers.authorization;
            const token = authorization?.startsWith("Bearer ")
                ? authorization.substring(7)
                : null;
            if (!token || typeof email !== "string") {
                return reply.status(401).send({ error: "Authentication required" });
            }
            let payload;
            try {
                payload = await tokenService.verify(token);
            }
            catch {
                return reply
                    .status(401)
                    .send({ error: "Invalid authentication token" });
            }
            const authenticatedEmail = typeof payload === "object" &&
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
        }
        catch (error) {
            if (error instanceof authErrors_ts_1.LastAdminError) {
                return reply.status(409).send({ error: error.message });
            }
            request.log.error({ err: error }, "Account deletion failed");
            return reply.status(500).send({
                error: "Internal Server Error",
            });
        }
    };
};
exports.deleteAccountController = deleteAccountController;
//# sourceMappingURL=authController.js.map