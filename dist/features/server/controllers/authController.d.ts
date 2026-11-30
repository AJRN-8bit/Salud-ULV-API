import type { FastifyRequest, FastifyReply } from "fastify";
import type { IAuthUseCase } from "../../../core/application/repositories/use-cases/auth_usecases.ts";
import type { ITokenService } from "../../../core/application/repositories/services/tokenService_repo.ts";
import type { OtpService } from "../../external/services/otpService.ts";
import type { LoginRateLimiter } from "../middleware/loginRateLimit.ts";
export declare const userExistsController: (useCase: IAuthUseCase) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare const registerUserController: (useCase: IAuthUseCase, otpService: OtpService) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare const loginUserController: (useCase: Pick<IAuthUseCase, "login">, limits: LoginRateLimiter) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare const refreshSessionController: (useCase: IAuthUseCase) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare const changePasswordController: (useCase: IAuthUseCase, otpService: OtpService) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare const deleteAccountController: (useCase: IAuthUseCase, tokenService: ITokenService) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
//# sourceMappingURL=authController.d.ts.map