"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const groupErrors_ts_1 = require("./groupErrors.js");
// UC-401 (cambios): une a la persona a su grupo de ULV solo si el grupo es de
// su tipo (empleado / estudiante), admite integrantes (dirección o más abajo) y
// todavía no tiene grupo. Antes sobrescribía el grupo anterior cada vez que se llamaba.
class AddMemberUseCase {
    repository;
    constructor(repository) {
        this.repository = repository;
    }
    async execute(groupID, userUUID, typeID) {
        const groups = (await this.repository.getGroupsList(typeID)) ?? [];
        const group = groups.find((item) => item.groupID === groupID);
        if (!group) {
            throw new groupErrors_ts_1.GroupError("GROUP_NOT_FOUND", "Group does not exist for this member type");
        }
        if (!group.isJoinable) {
            throw new groupErrors_ts_1.GroupError("GROUP_NOT_JOINABLE", "This group does not accept members");
        }
        if (!(await this.repository.userExists(userUUID))) {
            throw new groupErrors_ts_1.GroupError("MEMBER_NOT_FOUND", "User does not exist");
        }
        // El repositorio solo escribe si no había grupo (a prueba de dos envíos
        // simultáneos); si no escribió, se averigua por qué.
        if (await this.repository.addMember(groupID, userUUID))
            return;
        if ((await this.repository.getUserGroupID(userUUID)) === null) {
            throw new groupErrors_ts_1.GroupError("MEMBER_NOT_FOUND", "Member does not exist");
        }
        throw new groupErrors_ts_1.GroupError("ALREADY_IN_GROUP", "Member already belongs to a group");
    }
}
exports.default = AddMemberUseCase;
//# sourceMappingURL=addMember_use-case.js.map