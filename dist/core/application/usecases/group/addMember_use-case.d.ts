import type { IGroupRepo } from "../../repositories/repos/groups_repo.ts";
import type { IAddMemberUseCase } from "../../repositories/use-cases/group_usecases.ts";
export default class AddMemberUseCase implements IAddMemberUseCase {
    private readonly repository;
    constructor(repository: IGroupRepo);
    execute(groupID: number, userUUID: string, typeID: number): Promise<void>;
}
//# sourceMappingURL=addMember_use-case.d.ts.map