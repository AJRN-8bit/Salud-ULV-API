import type { IGroup } from "../../../models/groups.ts";
import type { IGroupRepo } from "../../repositories/repos/groups_repo.ts";
import type { IGetGroupsList } from "../../repositories/use-cases/group_usecases.ts";

export class GetGroupsListUseCase implements IGetGroupsList {
  constructor(private readonly repository: IGroupRepo) {}

  async execute(typeID: number): Promise<IGroup[] | null> {
    return this.repository.getGroupsList(typeID);
  }
}
