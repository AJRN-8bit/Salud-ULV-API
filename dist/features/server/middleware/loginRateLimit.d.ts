import type { FastifyRequest } from "fastify";
import { type RateLimiterOptions } from "./rateLimit.ts";
export declare const LOGIN_LIMITS: {
    perAccountAndIp: {
        max: number;
        windowMs: number;
    };
    perAccount: {
        max: number;
        windowMs: number;
    };
    perIp: {
        max: number;
        windowMs: number;
    };
};
export declare class LoginRateLimiter {
    private readonly window;
    private readonly trustProxy;
    constructor(options?: RateLimiterOptions);
    take(request: FastifyRequest, input: string): number;
    succeeded(request: FastifyRequest, input: string): void;
    serverFailed(request: FastifyRequest, input: string): void;
    private keys;
}
//# sourceMappingURL=loginRateLimit.d.ts.map