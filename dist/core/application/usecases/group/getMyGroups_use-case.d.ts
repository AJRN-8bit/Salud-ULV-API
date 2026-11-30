import type { IMyGroups } from "../../../models/groups.ts";
import type { IGroupImageRepo } from "../../repositories/repos/groupImages_repo.ts";
import type { IGroupRepo } from "../../repositories/repos/groups_repo.ts";
import type { IGetMyGroupsUseCase } from "../../repositories/use-cases/group_usecases.ts";
export declare class GetMyGroupsUseCase implements IGetMyGroupsUseCase {
    private readonly repository;
    private readonly images?;
    constructor(repository: IGroupRepo, images?: Pick<IGroupImageRepo, "find"> | undefined);
    execute(userUUID: string): Promise<IMyGroups>;
    private loadGroup;
    private findImage;
    private loadActivityGroup;
}
//# sourceMappingURL=getMyGroups_use-case.d.ts.map