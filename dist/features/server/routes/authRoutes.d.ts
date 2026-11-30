import type { FastifyInstance } from "fastify";
import AuthUseCase from "../../../core/application/usecases/auth/auth_use-case.ts";
import { OtpService } from "../../external/services/otpService.ts";
import { OtpRateLimiter } from "../middleware/otpRateLimit.ts";
import { LoginRateLimiter } from "../middleware/loginRateLimit.ts";
export interface AuthRoutesOptions {
    otp?: OtpService;
    otpLimits?: OtpRateLimiter;
    login?: Pick<AuthUseCase, "login">;
    loginLimits?: LoginRateLimiter;
}
export declare function authRoutes(fastify: FastifyInstance, options?: AuthRoutesOptions): Promise<void>;
//# sourceMappingURL=authRoutes.d.ts.map