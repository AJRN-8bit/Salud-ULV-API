import type { IGroupRepo } from "../../repositories/repos/groups_repo.ts";
import type { IAddMemberUseCase } from "../../repositories/use-cases/group_usecases.ts";
import { GroupError } from "./groupErrors.ts";

// UC-401 (cambios): une a la persona a su grupo de ULV solo si el grupo es de
// su tipo (empleado / estudiante), admite integrantes (dirección o más abajo) y
// todavía no tiene grupo. Antes sobrescribía el grupo anterior cada vez que se llamaba.
export default class AddMemberUseCase implements IAddMemberUseCase {
  constructor(private readonly repository: IGroupRepo) {}

  async execute(
    groupID: number,
    userUUID: string,
    typeID: number,
  ): Promise<void> {
    const groups = (await this.repository.getGroupsList(typeID)) ?? [];
    const group = groups.find((item) => item.groupID === groupID);
    if (!group) {
      throw new GroupError(
        "GROUP_NOT_FOUND",
        "Group does not exist for this member type",
      );
    }
    if (!group.isJoinable) {
      throw new GroupError(
        "GROUP_NOT_JOINABLE",
        "This group does not accept members",
      );
    }
    if (!(await this.repository.userExists(userUUID))) {
      throw new GroupError("MEMBER_NOT_FOUND", "User does not exist");
    }

    // El repositorio solo escribe si no había grupo (a prueba de dos envíos
    // simultáneos); si no escribió, se averigua por qué.
    if (await this.repository.addMember(groupID, userUUID)) return;
    if ((await this.repository.getUserGroupID(userUUID)) === null) {
      throw new GroupError("MEMBER_NOT_FOUND", "Member does not exist");
    }
    throw new GroupError(
      "ALREADY_IN_GROUP",
      "Member already belongs to a group",
    );
  }
}
