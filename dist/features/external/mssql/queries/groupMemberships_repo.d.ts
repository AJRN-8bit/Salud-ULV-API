import type { IGroupMembershipRepo } from "../../../../core/application/repositories/repos/groupMemberships_repo.ts";
import type { IGroupMembership } from "../../../../core/models/groupMembership.ts";
export default class GroupMembershipRepo implements IGroupMembershipRepo {
    listMemberships(): Promise<IGroupMembership[]>;
}
//# sourceMappingURL=groupMemberships_repo.d.ts.map