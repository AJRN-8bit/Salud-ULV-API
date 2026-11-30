"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GetAllAnthroRecordsUseCase = void 0;
// UC-301 (web): todos los registros antropométricos, con la edad al día de hoy.
const luxon_1 = require("luxon");
const personalInfo_usecases_ts_1 = require("../profile/personalInfo_usecases.js");
// "Hoy" es el del centro de México, igual que en la consulta de usuarios.
const mexicoToday = () => luxon_1.DateTime.now().setZone("America/Mexico_City").toISODate();
class GetAllAnthroRecordsUseCase {
    repository;
    today;
    constructor(repository, today = mexicoToday) {
        this.repository = repository;
        this.today = today;
    }
    async execute() {
        const today = this.today();
        const records = await this.repository.listAll();
        return records.map((record) => record.dateOfBirth ? { ...record, age: (0, personalInfo_usecases_ts_1.ageOn)(record.dateOfBirth, today) } : record);
    }
}
exports.GetAllAnthroRecordsUseCase = GetAllAnthroRecordsUseCase;
//# sourceMappingURL=getAllAnthroRecords.js.map