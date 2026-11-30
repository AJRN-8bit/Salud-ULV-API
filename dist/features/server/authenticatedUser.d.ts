import type { FastifyReply, FastifyRequest } from "fastify";
export interface AuthenticatedUser {
    userUUID: string;
    userCode: string;
    email: string;
    roles: string[];
    groupID: number | null;
    typeID: number | null;
}
export declare function authenticateRequest(request: FastifyRequest, reply: FastifyReply): Promise<void>;
export declare function requireAdmin(request: FastifyRequest, reply: FastifyReply): Promise<void>;
declare module "fastify" {
    interface FastifyRequest {
        authenticatedUser: AuthenticatedUser;
    }
}
//# sourceMappingURL=authenticatedUser.d.ts.map