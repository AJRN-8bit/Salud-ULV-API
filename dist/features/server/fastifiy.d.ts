import { type AuthRoutesOptions } from "./routes/authRoutes.ts";
import { type GroupRoutesOptions } from "./routes/groupRoutes.ts";
import { type ExerciseRoutesOptions } from "./routes/exerciseRoutes.ts";
import { type PersonalInfoRoutesOptions } from "./routes/personalInfoRoutes.ts";
import { type AdminRoutesOptions } from "./routes/adminRoutes.ts";
import { type AdminActivityRoutesOptions } from "./routes/adminActivityRoutes.ts";
import type { IAdminRoleRepo } from "../../core/application/repositories/repos/adminRoles_repo.ts";
export interface ServerOptions {
    adminRoles?: IAdminRoleRepo;
    auth?: AuthRoutesOptions;
    admin?: AdminRoutesOptions;
    adminActivities?: AdminActivityRoutesOptions;
    exercise?: ExerciseRoutesOptions;
    groups?: GroupRoutesOptions;
    personalInfo?: PersonalInfoRoutesOptions;
}
export declare function buildServer(options?: ServerOptions): import("fastify").FastifyInstance<import("node:http").Server<typeof import("node:http").IncomingMessage, typeof import("node:http").ServerResponse>, import("node:http").IncomingMessage, import("node:http").ServerResponse<import("node:http").IncomingMessage>, import("fastify").FastifyBaseLogger, import("fastify").FastifyTypeProviderDefault> & PromiseLike<import("fastify").FastifyInstance<import("node:http").Server<typeof import("node:http").IncomingMessage, typeof import("node:http").ServerResponse>, import("node:http").IncomingMessage, import("node:http").ServerResponse<import("node:http").IncomingMessage>, import("fastify").FastifyBaseLogger, import("fastify").FastifyTypeProviderDefault>> & {
    __linterBrands: "SafePromiseLike";
};
declare const runAPI: () => Promise<void>;
export default runAPI;
//# sourceMappingURL=fastifiy.d.ts.map