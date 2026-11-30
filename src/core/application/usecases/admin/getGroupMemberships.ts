// UC-501 (web): integrantes de los grupos para el panel. Solo lectura.
import type { IGroupMembership } from "../../../models/groupMembership.ts";
import type { IGroupMembershipRepo } from "../../repositories/repos/groupMemberships_repo.ts";

export class GetGroupMembershipsUseCase {
  constructor(private readonly repository: IGroupMembershipRepo) {}

  execute(): Promise<IGroupMembership[]> {
    return this.repository.listMemberships();
  }
}
