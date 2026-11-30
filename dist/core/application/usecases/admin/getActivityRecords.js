"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GetActivityRecordsUseCase = void 0;
// UC web "Consultar actividades físicas": actividades de un tipo, con la edad al
// día de hoy (igual que en la consulta de usuarios).
const luxon_1 = require("luxon");
const personalInfo_usecases_ts_1 = require("../profile/personalInfo_usecases.js");
// "Hoy" es el del centro de México.
const mexicoToday = () => luxon_1.DateTime.now().setZone("America/Mexico_City").toISODate();
class GetActivityRecordsUseCase {
    repository;
    today;
    constructor(repository, today = mexicoToday) {
        this.repository = repository;
        this.today = today;
    }
    /** La edad guardada envejece: si hay fecha de nacimiento se calcula al consultar. */
    async execute(type) {
        const today = this.today();
        const records = await this.repository.listByType(type);
        return records.map((record) => record.dateOfBirth ? { ...record, age: (0, personalInfo_usecases_ts_1.ageOn)(record.dateOfBirth, today) } : record);
    }
}
exports.GetActivityRecordsUseCase = GetActivityRecordsUseCase;
//# sourceMappingURL=getActivityRecords.js.map