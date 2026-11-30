import type { IUserSummaryRepo } from "../../../../core/application/repositories/repos/userSummary_repo.ts";
import type { IUserProfileRepo } from "../../../../core/application/repositories/repos/userProfile_repo.ts";
import type { IUserProfile } from "../../../../core/models/userDetail.ts";
import type { IUserSummary } from "../../../../core/models/userSummary.ts";
export default class UserSummaryRepo implements IUserSummaryRepo, IUserProfileRepo {
    listAll(): Promise<IUserSummary[]>;
    findByCode(userCode: string): Promise<IUserProfile | null>;
}
//# sourceMappingURL=userSummary_repo.d.ts.map