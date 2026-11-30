import type { FastifyInstance } from "fastify";
import type { IPersonalInfoRepo } from "../../../core/application/repositories/repos/personalInfo_repo.ts";
export interface PersonalInfoRoutesOptions {
    repository?: IPersonalInfoRepo;
}
export declare function personalInfoRoutes(fastify: FastifyInstance, options?: PersonalInfoRoutesOptions): Promise<void>;
//# sourceMappingURL=personalInfoRoutes.d.ts.map