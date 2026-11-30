import type { FastifyReply, FastifyRequest } from "fastify";
export interface Rule {
    max: number;
    windowMs: number;
}
export interface Check {
    key: string;
    rule: Rule;
}
export interface RateLimiterOptions {
    now?: () => number;
    trustProxy?: boolean;
}
export declare const MINUTE = 60000;
export declare class SlidingWindow {
    private readonly hits;
    private sweptAt;
    private readonly now;
    constructor(now: () => number);
    take(checks: Check[]): number;
    release(key: string): void;
    reset(key: string): void;
    private recent;
    private sweep;
}
export declare function clientAddress(request: FastifyRequest, trustProxy: boolean): string | null;
export declare const trustsProxy: (options: RateLimiterOptions) => boolean;
export declare const identifierKey: (value: string) => string;
export declare function tooManyRequests(request: FastifyRequest, reply: FastifyReply, retryAfter: number): FastifyReply<import("fastify").RouteGenericInterface, import("fastify").RawServerDefault, import("node:http").IncomingMessage, import("node:http").ServerResponse<import("node:http").IncomingMessage>, unknown, import("fastify").FastifySchema, import("fastify").FastifyTypeProviderDefault, unknown>;
//# sourceMappingURL=rateLimit.d.ts.map