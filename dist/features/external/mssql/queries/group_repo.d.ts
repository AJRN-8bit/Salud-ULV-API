import type { IGroupRepo } from "../../../../core/application/repositories/repos/groups_repo.ts";
import { type IGroup } from "../../../../core/models/groups.ts";
import type { IUser } from "../../../../core/models/user.ts";
export default class GroupRepo implements IGroupRepo {
    userExists(userUUID: string): Promise<boolean>;
    groupExists(groupID: number, typeID: number): Promise<boolean>;
    getGroupsList(typeID: number): Promise<IGroup[] | null>;
    addMember(groupID: number, userUUID: string): Promise<void>;
    getUserGroupID(userUUID: string): Promise<number | null>;
    getGroupMembers(groupID: number, typeID: number): Promise<IUser[] | null>;
    getGroupInfo(groupID: number, typeID: number): Promise<IGroup | null>;
    getLowerLevelGroups(groupID: number): Promise<IGroup[] | null>;
}
//# sourceMappingURL=group_repo.d.ts.map