import type { FastifyReply, FastifyRequest } from "fastify";
import type { OtpService } from "../../external/services/otpService.ts";
export declare const sendOtpController: (service: OtpService) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare const verifyOtpController: (service: OtpService) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
//# sourceMappingURL=otpController.d.ts.map