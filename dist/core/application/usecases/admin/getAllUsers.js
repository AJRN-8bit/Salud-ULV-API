"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GetAllUsersUseCase = void 0;
// UC web "Consultar usuarios": todas las cuentas, con la edad al día de hoy.
// (Reemplaza el borrador comentado que había en este archivo.)
const luxon_1 = require("luxon");
const personalInfo_usecases_ts_1 = require("../profile/personalInfo_usecases.js");
// "Hoy" es el del centro de México, igual que en los datos personales.
const mexicoToday = () => luxon_1.DateTime.now().setZone("America/Mexico_City").toISODate();
class GetAllUsersUseCase {
    repository;
    today;
    constructor(repository, today = mexicoToday) {
        this.repository = repository;
        this.today = today;
    }
    /** La edad guardada envejece: si hay fecha de nacimiento se calcula al consultar. */
    async execute() {
        const today = this.today();
        // Se leen las cuentas y se recalcula la edad de quien tiene fecha de nacimiento.
        const users = await this.repository.listAll();
        return users.map((user) => user.dateOfBirth ? { ...user, age: (0, personalInfo_usecases_ts_1.ageOn)(user.dateOfBirth, today) } : user);
    }
}
exports.GetAllUsersUseCase = GetAllUsersUseCase;
//# sourceMappingURL=getAllUsers.js.map