import type { FastifyReply, FastifyRequest } from "fastify";
import type { OtpService } from "../../external/services/otpService.ts";
import type { OtpRateLimiter } from "../middleware/otpRateLimit.ts";
export declare const sendOtpController: (service: OtpService, limits: OtpRateLimiter) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare const verifyOtpController: (service: OtpService, limits: OtpRateLimiter) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
//# sourceMappingURL=otpController.d.ts.map