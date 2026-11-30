import type { IGroup } from "../../../models/groups.ts";
export interface IAddMemberUseCase {
    execute(groupID: number, userUUID: string, typeID: number): Promise<void>;
}
export interface IGetGroupWithMembersUseCase {
    execute(groupID: number, occupationID: number, userUUID: string, isAdmin: boolean): Promise<IGroup | null>;
}
export interface IGetGroupsList {
    execute(typeID: number): Promise<IGroup[] | null>;
}
//# sourceMappingURL=group_usecases.d.ts.map