"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GetByUserIDUseCase = void 0;
class GetByUserIDUseCase {
    repository;
    constructor(repository) {
        this.repository = repository;
    }
    async execute(userID) {
        const data = await this.repository.getAllByUserCode(userID);
        // console.log(`In usecase: ${data}`);
        if (!data) {
            return null;
        }
        return data;
    }
}
exports.GetByUserIDUseCase = GetByUserIDUseCase;
//# sourceMappingURL=getByUserCode_usercase.js.map