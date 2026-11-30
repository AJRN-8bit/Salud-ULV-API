"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SaveAnthroUseCase = void 0;
class SaveAnthroUseCase {
    repository;
    constructor(repository) {
        this.repository = repository;
    }
    async execute(data) {
        await this.repository.save(data);
    }
}
exports.SaveAnthroUseCase = SaveAnthroUseCase;
//# sourceMappingURL=saveAntrho_usecase.js.map