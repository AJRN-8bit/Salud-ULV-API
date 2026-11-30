import type { IActivityGroup, IGroup, IGroupDetail, IMyGroups } from "../../../models/groups.ts";
export interface IAddMemberUseCase {
    execute(groupID: number, userUUID: string, typeID: number): Promise<void>;
}
export interface IGetGroupWithMembersUseCase {
    execute(groupID: number, occupationID: number, userUUID: string, isAdmin: boolean): Promise<IGroupDetail | null>;
}
export interface IGetGroupsList {
    execute(typeID: number): Promise<IGroup[] | null>;
}
export interface IGetMyGroupsUseCase {
    execute(userUUID: string): Promise<IMyGroups>;
}
export interface IGetActivityGroupsUseCase {
    execute(): Promise<IActivityGroup[]>;
}
export interface ISetActivityGroupUseCase {
    execute(activityGroupID: number, userUUID: string): Promise<void>;
}
export interface ILeaveActivityGroupUseCase {
    execute(userUUID: string): Promise<void>;
}
//# sourceMappingURL=group_usecases.d.ts.map