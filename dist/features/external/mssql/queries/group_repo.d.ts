import type { IGroupRepo } from "../../../../core/application/repositories/repos/groups_repo.ts";
import { type IActivityGroup, type IGroup, type IRoster } from "../../../../core/models/groups.ts";
export default class GroupRepo implements IGroupRepo {
    private run;
    userExists(userUUID: string): Promise<boolean>;
    getGroupTree(): Promise<IGroup[]>;
    getGroupsList(typeID: number): Promise<IGroup[] | null>;
    getGroupChain(groupID: number): Promise<IGroup[]>;
    addMember(groupID: number, userUUID: string): Promise<boolean>;
    getUserGroupID(userUUID: string): Promise<number | null>;
    getGroupRoster(groupID: number): Promise<IRoster>;
    getLowerLevelGroups(groupID: number): Promise<IGroup[] | null>;
    getActivityGroups(): Promise<IActivityGroup[]>;
    getActivityGroup(activityGroupID: number): Promise<IActivityGroup | null>;
    getUserActivityGroupID(userUUID: string): Promise<number | null>;
    setActivityGroup(userUUID: string, activityGroupID: number | null): Promise<boolean>;
    getActivityGroupRoster(activityGroup: IActivityGroup): Promise<IRoster>;
    private roster;
}
//# sourceMappingURL=group_repo.d.ts.map