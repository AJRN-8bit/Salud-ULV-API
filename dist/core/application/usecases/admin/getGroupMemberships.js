"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GetGroupMembershipsUseCase = void 0;
class GetGroupMembershipsUseCase {
    repository;
    constructor(repository) {
        this.repository = repository;
    }
    execute() {
        return this.repository.listMemberships();
    }
}
exports.GetGroupMembershipsUseCase = GetGroupMembershipsUseCase;
//# sourceMappingURL=getGroupMemberships.js.map