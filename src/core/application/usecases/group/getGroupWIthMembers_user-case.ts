import type { IGroupDetail } from "../../../models/groups.ts";
import type { IGroupRepo } from "../../repositories/repos/groups_repo.ts";
import type { IGetGroupWithMembersUseCase } from "../../repositories/use-cases/group_usecases.ts";
import { GroupError } from "./groupErrors.ts";

// UC-401 (cambios): además del grupo y sus integrantes devuelve los grupos
// superiores y la actividad de cada integrante en la última semana enviada.

/** El grupo con su ruta e integrantes; null si no existe. */
export async function loadGroupDetail(
  repository: IGroupRepo,
  groupID: number,
  typeID?: number,
): Promise<IGroupDetail | null> {
  const chain = await repository.getGroupChain(groupID);
  const group = chain.at(-1);
  if (!group || (typeID !== undefined && group.typeID !== typeID)) return null;

  return {
    group,
    path: chain.slice(0, -1).map((item) => item.name ?? ""),
    roster: await repository.getGroupRoster(groupID),
  };
}

export class GetGroupWithMembersUseCase implements IGetGroupWithMembersUseCase {
  constructor(private readonly repository: IGroupRepo) {}

  async execute(
    groupID: number,
    typeID: number,
    userUUID: string,
    isAdmin: boolean,
  ): Promise<IGroupDetail | null> {
    if (!isAdmin) {
      const memberGroupID = await this.repository.getUserGroupID(userUUID);
      if (memberGroupID !== groupID) {
        throw new GroupError("GROUP_ACCESS_DENIED", "Group access denied");
      }
    }

    return loadGroupDetail(this.repository, groupID, typeID);
  }
}
