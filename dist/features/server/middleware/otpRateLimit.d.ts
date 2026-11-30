import type { FastifyRequest } from "fastify";
import { type RateLimiterOptions } from "./rateLimit.ts";
export declare const OTP_LIMITS: {
    sendPerEmail: {
        max: number;
        windowMs: number;
    };
    sendPerEmailDaily: {
        max: number;
        windowMs: number;
    };
    sendPerIp: {
        max: number;
        windowMs: number;
    };
    verifyPerEmail: {
        max: number;
        windowMs: number;
    };
    verifyPerIp: {
        max: number;
        windowMs: number;
    };
};
export declare class OtpRateLimiter {
    private readonly window;
    private readonly trustProxy;
    constructor(options?: RateLimiterOptions);
    takeSend(request: FastifyRequest, email: string): number;
    sendFailed(email: string): void;
    takeVerify(request: FastifyRequest, email: string): number;
    verifyFailed(email: string): void;
    verifySucceeded(email: string): void;
    private byAddress;
}
//# sourceMappingURL=otpRateLimit.d.ts.map