"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GetUserDetailUseCase = void 0;
// UC-202 (web): datos de una persona por su matrícula. Solo se leen los suyos.
const luxon_1 = require("luxon");
const personalInfo_usecases_ts_1 = require("../profile/personalInfo_usecases.js");
// "Hoy" es el del centro de México, igual que en la consulta de usuarios.
const mexicoToday = () => luxon_1.DateTime.now().setZone("America/Mexico_City").toISODate();
class GetUserDetailUseCase {
    users;
    anthropometrics;
    activities;
    today;
    constructor(users, anthropometrics, activities, today = mexicoToday) {
        this.users = users;
        this.anthropometrics = anthropometrics;
        this.activities = activities;
        this.today = today;
    }
    /** null si la matrícula no existe; en ese caso no se consulta nada más. */
    async execute(userCode) {
        const user = await this.users.findByCode(userCode);
        if (!user)
            return null;
        const [anthropometrics, walk, running, cycling] = await Promise.all([
            this.anthropometrics.listAll(user.userCode),
            this.activities.listByType("walk", user.userCode),
            this.activities.listByType("running", user.userCode),
            this.activities.listByType("cycling", user.userCode),
        ]);
        // La edad guardada envejece: si hay fecha de nacimiento se calcula al consultar.
        const today = this.today();
        const withAge = (item) => item.dateOfBirth ? { ...item, age: (0, personalInfo_usecases_ts_1.ageOn)(item.dateOfBirth, today) } : item;
        return {
            user: withAge(user),
            anthropometrics: anthropometrics.map(withAge),
            activities: {
                walk: walk.map(withAge),
                running: running.map(withAge),
                cycling: cycling.map(withAge),
            },
        };
    }
}
exports.GetUserDetailUseCase = GetUserDetailUseCase;
//# sourceMappingURL=getUserDetail.js.map