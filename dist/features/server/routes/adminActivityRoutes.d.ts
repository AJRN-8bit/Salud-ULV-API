import type { FastifyInstance } from "fastify";
import type { IActivityRecordsRepo } from "../../../core/application/repositories/repos/activityRecords_repo.ts";
export interface AdminActivityRoutesOptions {
    repository?: IActivityRecordsRepo;
}
export declare function adminActivityRoutes(fastify: FastifyInstance, options?: AdminActivityRoutesOptions): Promise<void>;
//# sourceMappingURL=adminActivityRoutes.d.ts.map