import type { IGroupMembership } from "../../../models/groupMembership.ts";
export interface IGroupMembershipRepo {
    /** Solo las personas que están en algún grupo. */
    listMemberships(): Promise<IGroupMembership[]>;
}
//# sourceMappingURL=groupMemberships_repo.d.ts.map