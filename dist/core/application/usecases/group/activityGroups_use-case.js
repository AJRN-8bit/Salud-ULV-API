"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeaveActivityGroupUseCase = exports.SetActivityGroupUseCase = exports.GetActivityGroupsUseCase = void 0;
const groupErrors_ts_1 = require("./groupErrors.js");
// UC-401 (archivo nuevo): grupos de actividad (Running, Caminata, Ciclismo).
// Son voluntarios: una persona está en uno como máximo y puede salir o cambiar.
class GetActivityGroupsUseCase {
    repository;
    constructor(repository) {
        this.repository = repository;
    }
    async execute() {
        return this.repository.getActivityGroups();
    }
}
exports.GetActivityGroupsUseCase = GetActivityGroupsUseCase;
/** Unirse a un grupo de actividad o cambiar al que se indique. */
class SetActivityGroupUseCase {
    repository;
    constructor(repository) {
        this.repository = repository;
    }
    async execute(activityGroupID, userUUID) {
        const groups = await this.repository.getActivityGroups();
        if (!groups.some((group) => group.activityGroupID === activityGroupID)) {
            throw new groupErrors_ts_1.GroupError("GROUP_NOT_FOUND", "Activity group does not exist");
        }
        if (!(await this.repository.setActivityGroup(userUUID, activityGroupID))) {
            throw new groupErrors_ts_1.GroupError("MEMBER_NOT_FOUND", "Member does not exist");
        }
    }
}
exports.SetActivityGroupUseCase = SetActivityGroupUseCase;
class LeaveActivityGroupUseCase {
    repository;
    constructor(repository) {
        this.repository = repository;
    }
    async execute(userUUID) {
        if (!(await this.repository.setActivityGroup(userUUID, null))) {
            throw new groupErrors_ts_1.GroupError("MEMBER_NOT_FOUND", "Member does not exist");
        }
    }
}
exports.LeaveActivityGroupUseCase = LeaveActivityGroupUseCase;
//# sourceMappingURL=activityGroups_use-case.js.map