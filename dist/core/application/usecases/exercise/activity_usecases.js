"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DeleteActivityUseCase = exports.SaveActivityUseCase = exports.ImplausibleActivityError = void 0;
const activities_ts_1 = require("../../../models/activities.js");
class ImplausibleActivityError extends Error {
    constructor() {
        super("The average speed is not possible for this activity");
    }
}
exports.ImplausibleActivityError = ImplausibleActivityError;
class SaveActivityUseCase {
    repository;
    constructor(repository) {
        this.repository = repository;
    }
    async execute(type, activity) {
        if (!(0, activities_ts_1.hasPlausibleSpeed)(type, activity))
            throw new ImplausibleActivityError();
        return this.repository.save(type, activity);
    }
}
exports.SaveActivityUseCase = SaveActivityUseCase;
/** Repetir el borrado no es un error: la app puede reintentarlo. */
class DeleteActivityUseCase {
    repository;
    constructor(repository) {
        this.repository = repository;
    }
    execute(type, activityID, userUUID) {
        return this.repository.delete(type, activityID, userUUID);
    }
}
exports.DeleteActivityUseCase = DeleteActivityUseCase;
//# sourceMappingURL=activity_usecases.js.map