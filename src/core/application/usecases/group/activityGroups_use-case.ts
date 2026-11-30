import type { IActivityGroup } from "../../../models/groups.ts";
import type { IGroupRepo } from "../../repositories/repos/groups_repo.ts";
import type {
  IGetActivityGroupsUseCase,
  ILeaveActivityGroupUseCase,
  ISetActivityGroupUseCase,
} from "../../repositories/use-cases/group_usecases.ts";
import { GroupError } from "./groupErrors.ts";

// UC-401 (archivo nuevo): grupos de actividad (Running, Caminata, Ciclismo).
// Son voluntarios: una persona está en uno como máximo y puede salir o cambiar.

export class GetActivityGroupsUseCase implements IGetActivityGroupsUseCase {
  constructor(private readonly repository: IGroupRepo) {}

  async execute(): Promise<IActivityGroup[]> {
    return this.repository.getActivityGroups();
  }
}

/** Unirse a un grupo de actividad o cambiar al que se indique. */
export class SetActivityGroupUseCase implements ISetActivityGroupUseCase {
  constructor(private readonly repository: IGroupRepo) {}

  async execute(activityGroupID: number, userUUID: string): Promise<void> {
    const groups = await this.repository.getActivityGroups();
    if (!groups.some((group) => group.activityGroupID === activityGroupID)) {
      throw new GroupError("GROUP_NOT_FOUND", "Activity group does not exist");
    }
    if (!(await this.repository.setActivityGroup(userUUID, activityGroupID))) {
      throw new GroupError("MEMBER_NOT_FOUND", "Member does not exist");
    }
  }
}

export class LeaveActivityGroupUseCase implements ILeaveActivityGroupUseCase {
  constructor(private readonly repository: IGroupRepo) {}

  async execute(userUUID: string): Promise<void> {
    if (!(await this.repository.setActivityGroup(userUUID, null))) {
      throw new GroupError("MEMBER_NOT_FOUND", "Member does not exist");
    }
  }
}
