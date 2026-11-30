import type { IGroupMembership } from "../../../models/groupMembership.ts";
import type { IGroupMembershipRepo } from "../../repositories/repos/groupMemberships_repo.ts";
export declare class GetGroupMembershipsUseCase {
    private readonly repository;
    constructor(repository: IGroupMembershipRepo);
    execute(): Promise<IGroupMembership[]>;
}
//# sourceMappingURL=getGroupMemberships.d.ts.map