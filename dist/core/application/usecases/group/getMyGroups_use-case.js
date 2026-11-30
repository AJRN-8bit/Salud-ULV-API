"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GetMyGroupsUseCase = void 0;
const getGroupWIthMembers_user_case_ts_1 = require("./getGroupWIthMembers_user-case.js");
// UC-401 (archivo nuevo): los dos grupos de la persona (el de ULV y el de
// actividad) leídos de la base, no del token: así la app los ve aunque la
// persona se haya unido desde otro teléfono o se corrigieran en la base.
// UC-403: cada grupo indica además la imagen que le toca.
class GetMyGroupsUseCase {
    repository;
    images;
    constructor(repository, images) {
        this.repository = repository;
        this.images = images;
    }
    async execute(userUUID) {
        const groupID = await this.repository.getUserGroupID(userUUID);
        const activityGroupID = await this.repository.getUserActivityGroupID(userUUID);
        return {
            group: groupID === null ? null : await this.loadGroup(groupID),
            activityGroup: activityGroupID === null
                ? null
                : await this.loadActivityGroup(activityGroupID),
        };
    }
    async loadGroup(groupID) {
        const detail = await (0, getGroupWIthMembers_user_case_ts_1.loadGroupDetail)(this.repository, groupID);
        if (!detail)
            return null;
        return { ...detail, image: await this.findImage({ kind: "ulv", id: groupID }) };
    }
    // La imagen es un adorno: si no se puede consultar, el grupo se muestra igual.
    async findImage(target) {
        try {
            return (await this.images?.find(target)) ?? null;
        }
        catch (error) {
            console.error("Loading group image reference failed", error);
            return null;
        }
    }
    async loadActivityGroup(activityGroupID) {
        const group = await this.repository.getActivityGroup(activityGroupID);
        if (!group)
            return null;
        return {
            group,
            roster: await this.repository.getActivityGroupRoster(group),
            image: await this.findImage({ kind: "activity", id: activityGroupID }),
        };
    }
}
exports.GetMyGroupsUseCase = GetMyGroupsUseCase;
//# sourceMappingURL=getMyGroups_use-case.js.map