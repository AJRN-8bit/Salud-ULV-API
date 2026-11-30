"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GetGroupsListUseCase = void 0;
class GetGroupsListUseCase {
    repository;
    constructor(repository) {
        this.repository = repository;
    }
    async execute(typeID) {
        return this.repository.getGroupsList(typeID);
    }
}
exports.GetGroupsListUseCase = GetGroupsListUseCase;
//# sourceMappingURL=getGroupList_use-case.js.map