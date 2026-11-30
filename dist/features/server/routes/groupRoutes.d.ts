import type { FastifyInstance } from "fastify";
import type { IGroupRepo } from "../../../core/application/repositories/repos/groups_repo.ts";
import type { IGroupImageRepo } from "../../../core/application/repositories/repos/groupImages_repo.ts";
export interface GroupRoutesOptions {
    repository?: IGroupRepo;
    images?: IGroupImageRepo;
}
export declare function groupRoutes(fastify: FastifyInstance, options?: GroupRoutesOptions): Promise<void>;
//# sourceMappingURL=groupRoutes.d.ts.map