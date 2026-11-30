"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GetGroupWithMembersUseCase = void 0;
exports.loadGroupDetail = loadGroupDetail;
const groupErrors_ts_1 = require("./groupErrors.js");
// UC-401 (cambios): además del grupo y sus integrantes devuelve los grupos
// superiores y la actividad de cada integrante en la última semana enviada.
/** El grupo con su ruta e integrantes; null si no existe. */
async function loadGroupDetail(repository, groupID, typeID) {
    const chain = await repository.getGroupChain(groupID);
    const group = chain.at(-1);
    if (!group || (typeID !== undefined && group.typeID !== typeID))
        return null;
    return {
        group,
        path: chain.slice(0, -1).map((item) => item.name ?? ""),
        roster: await repository.getGroupRoster(groupID),
    };
}
class GetGroupWithMembersUseCase {
    repository;
    constructor(repository) {
        this.repository = repository;
    }
    async execute(groupID, typeID, userUUID, isAdmin) {
        if (!isAdmin) {
            const memberGroupID = await this.repository.getUserGroupID(userUUID);
            if (memberGroupID !== groupID) {
                throw new groupErrors_ts_1.GroupError("GROUP_ACCESS_DENIED", "Group access denied");
            }
        }
        return loadGroupDetail(this.repository, groupID, typeID);
    }
}
exports.GetGroupWithMembersUseCase = GetGroupWithMembersUseCase;
//# sourceMappingURL=getGroupWIthMembers_user-case.js.map