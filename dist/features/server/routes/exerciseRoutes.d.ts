import type { FastifyInstance } from "fastify";
import type { IActivityRepo } from "../../../core/application/repositories/repos/activity_repo.ts";
export interface ExerciseRoutesOptions {
    repository?: IActivityRepo;
}
export declare function exerciseRoutes(fastify: FastifyInstance, options?: ExerciseRoutesOptions): Promise<void>;
//# sourceMappingURL=exerciseRoutes.d.ts.map