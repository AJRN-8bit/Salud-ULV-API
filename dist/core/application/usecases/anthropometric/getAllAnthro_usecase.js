"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GetAllAnthroUseCase = void 0;
class GetAllAnthroUseCase {
    repository;
    constructor(repository) {
        this.repository = repository;
    }
    async execute() {
        const data = await this.repository.getAllData();
        // console.log(`In usecase: ${data}`);
        if (!data) {
            return null;
        }
        return data;
    }
}
exports.GetAllAnthroUseCase = GetAllAnthroUseCase;
//# sourceMappingURL=getAllAnthro_usecase.js.map