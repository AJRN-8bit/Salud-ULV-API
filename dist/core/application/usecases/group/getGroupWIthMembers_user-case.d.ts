import type { IGroupDetail } from "../../../models/groups.ts";
import type { IGroupRepo } from "../../repositories/repos/groups_repo.ts";
import type { IGetGroupWithMembersUseCase } from "../../repositories/use-cases/group_usecases.ts";
/** El grupo con su ruta e integrantes; null si no existe. */
export declare function loadGroupDetail(repository: IGroupRepo, groupID: number, typeID?: number): Promise<IGroupDetail | null>;
export declare class GetGroupWithMembersUseCase implements IGetGroupWithMembersUseCase {
    private readonly repository;
    constructor(repository: IGroupRepo);
    execute(groupID: number, typeID: number, userUUID: string, isAdmin: boolean): Promise<IGroupDetail | null>;
}
//# sourceMappingURL=getGroupWIthMembers_user-case.d.ts.map