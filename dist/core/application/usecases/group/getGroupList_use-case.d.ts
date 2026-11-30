import type { IGroup } from "../../../models/groups.ts";
import type { IGroupRepo } from "../../repositories/repos/groups_repo.ts";
import type { IGetGroupsList } from "../../repositories/use-cases/group_usecases.ts";
export declare class GetGroupsListUseCase implements IGetGroupsList {
    private readonly repository;
    constructor(repository: IGroupRepo);
    execute(typeID: number): Promise<IGroup[] | null>;
}
//# sourceMappingURL=getGroupList_use-case.d.ts.map