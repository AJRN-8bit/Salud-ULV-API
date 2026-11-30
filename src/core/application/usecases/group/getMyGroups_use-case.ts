import type { IGroupImageRef, IGroupImageTarget } from "../../../models/groupImage.ts";
import type {
  IActivityGroupDetail,
  IGroupDetail,
  IMyGroups,
} from "../../../models/groups.ts";
import type { IGroupImageRepo } from "../../repositories/repos/groupImages_repo.ts";
import type { IGroupRepo } from "../../repositories/repos/groups_repo.ts";
import type { IGetMyGroupsUseCase } from "../../repositories/use-cases/group_usecases.ts";
import { loadGroupDetail } from "./getGroupWIthMembers_user-case.ts";

// UC-401 (archivo nuevo): los dos grupos de la persona (el de ULV y el de
// actividad) leídos de la base, no del token: así la app los ve aunque la
// persona se haya unido desde otro teléfono o se corrigieran en la base.
// UC-403: cada grupo indica además la imagen que le toca.
export class GetMyGroupsUseCase implements IGetMyGroupsUseCase {
  constructor(
    private readonly repository: IGroupRepo,
    private readonly images?: Pick<IGroupImageRepo, "find">,
  ) {}

  async execute(userUUID: string): Promise<IMyGroups> {
    const groupID = await this.repository.getUserGroupID(userUUID);
    const activityGroupID =
      await this.repository.getUserActivityGroupID(userUUID);

    return {
      group: groupID === null ? null : await this.loadGroup(groupID),
      activityGroup:
        activityGroupID === null
          ? null
          : await this.loadActivityGroup(activityGroupID),
    };
  }

  private async loadGroup(groupID: number): Promise<IGroupDetail | null> {
    const detail = await loadGroupDetail(this.repository, groupID);
    if (!detail) return null;
    return { ...detail, image: await this.findImage({ kind: "ulv", id: groupID }) };
  }

  // La imagen es un adorno: si no se puede consultar, el grupo se muestra igual.
  private async findImage(target: IGroupImageTarget): Promise<IGroupImageRef | null> {
    try {
      return (await this.images?.find(target)) ?? null;
    } catch (error) {
      console.error("Loading group image reference failed", error);
      return null;
    }
  }

  private async loadActivityGroup(
    activityGroupID: number,
  ): Promise<IActivityGroupDetail | null> {
    const group = await this.repository.getActivityGroup(activityGroupID);
    if (!group) return null;
    return {
      group,
      roster: await this.repository.getActivityGroupRoster(group),
      image: await this.findImage({ kind: "activity", id: activityGroupID }),
    };
  }
}
