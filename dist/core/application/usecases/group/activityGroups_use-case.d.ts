import type { IActivityGroup } from "../../../models/groups.ts";
import type { IGroupRepo } from "../../repositories/repos/groups_repo.ts";
import type { IGetActivityGroupsUseCase, ILeaveActivityGroupUseCase, ISetActivityGroupUseCase } from "../../repositories/use-cases/group_usecases.ts";
export declare class GetActivityGroupsUseCase implements IGetActivityGroupsUseCase {
    private readonly repository;
    constructor(repository: IGroupRepo);
    execute(): Promise<IActivityGroup[]>;
}
/** Unirse a un grupo de actividad o cambiar al que se indique. */
export declare class SetActivityGroupUseCase implements ISetActivityGroupUseCase {
    private readonly repository;
    constructor(repository: IGroupRepo);
    execute(activityGroupID: number, userUUID: string): Promise<void>;
}
export declare class LeaveActivityGroupUseCase implements ILeaveActivityGroupUseCase {
    private readonly repository;
    constructor(repository: IGroupRepo);
    execute(userUUID: string): Promise<void>;
}
//# sourceMappingURL=activityGroups_use-case.d.ts.map