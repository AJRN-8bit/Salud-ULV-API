import { type IGroup } from "../../../models/groups.ts";
import type { IGroupRepo } from "../../repositories/repos/groups_repo.ts";
import type { IGetGroupWithMembersUseCase } from "../../repositories/use-cases/group_usecases.ts";
export declare class GetGroupWithMembersUseCase implements IGetGroupWithMembersUseCase {
    private readonly repository;
    constructor(repository: IGroupRepo);
    execute(groupID: number, typeID: number, userUUID: string, isAdmin: boolean): Promise<IGroup | null>;
}
//# sourceMappingURL=getGroupWIthMembers_user-case.d.ts.map