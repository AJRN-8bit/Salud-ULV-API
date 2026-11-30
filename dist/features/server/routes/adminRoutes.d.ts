import type { FastifyInstance } from "fastify";
import type { IAnthroRecordRepo } from "../../../core/application/repositories/repos/anthroRecords_repo.ts";
import type { IActivityRecordsRepo } from "../../../core/application/repositories/repos/activityRecords_repo.ts";
import type { IGroupMembershipRepo } from "../../../core/application/repositories/repos/groupMemberships_repo.ts";
import type { IGroupRepo } from "../../../core/application/repositories/repos/groups_repo.ts";
import type { IUserProfileRepo } from "../../../core/application/repositories/repos/userProfile_repo.ts";
import type { IUserSummaryRepo } from "../../../core/application/repositories/repos/userSummary_repo.ts";
import type { IGroupImageRepo } from "../../../core/application/repositories/repos/groupImages_repo.ts";
export interface AdminRoutesOptions {
    users?: IUserSummaryRepo;
    groups?: Pick<IGroupRepo, "getGroupTree">;
    anthropometrics?: IAnthroRecordRepo;
    profiles?: IUserProfileRepo;
    activities?: IActivityRecordsRepo;
    memberships?: IGroupMembershipRepo;
    images?: IGroupImageRepo;
}
export declare function adminRoutes(fastify: FastifyInstance, options?: AdminRoutesOptions): Promise<void>;
//# sourceMappingURL=adminRoutes.d.ts.map