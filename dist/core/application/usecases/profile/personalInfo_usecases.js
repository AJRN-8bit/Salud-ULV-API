"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GetPersonalInfoUseCase = exports.SavePersonalInfoUseCase = exports.InvalidBirthDateError = exports.MAXIMUM_AGE = exports.MINIMUM_AGE = void 0;
exports.ageOn = ageOn;
// UC-502: guardar y consultar los datos personales propios.
const luxon_1 = require("luxon");
// Límites solo para descartar errores de captura (Age es TINYINT).
exports.MINIMUM_AGE = 5;
exports.MAXIMUM_AGE = 120;
// "Hoy" es el del centro de México, igual que en el progreso de grupos.
const mexicoToday = () => luxon_1.DateTime.now().setZone("America/Mexico_City").toISODate();
class InvalidBirthDateError extends Error {
    constructor() {
        super("The date of birth is not valid");
    }
}
exports.InvalidBirthDateError = InvalidBirthDateError;
/** Años cumplidos en `today`; ambas fechas en formato YYYY-MM-DD. */
function ageOn(dateOfBirth, today) {
    const years = Number(today.slice(0, 4)) - Number(dateOfBirth.slice(0, 4));
    return today.slice(5) < dateOfBirth.slice(5) ? years - 1 : years;
}
class SavePersonalInfoUseCase {
    repository;
    today;
    constructor(repository, today = mexicoToday) {
        this.repository = repository;
        this.today = today;
    }
    async execute(userUUID, info) {
        const age = ageOn(info.dateOfBirth, this.today());
        if (!(age >= exports.MINIMUM_AGE && age <= exports.MAXIMUM_AGE))
            throw new InvalidBirthDateError();
        await this.repository.save(userUUID, info, age);
        return { ...info, age };
    }
}
exports.SavePersonalInfoUseCase = SavePersonalInfoUseCase;
class GetPersonalInfoUseCase {
    repository;
    today;
    constructor(repository, today = mexicoToday) {
        this.repository = repository;
        this.today = today;
    }
    /** La edad se calcula al consultar: la guardada envejece con el tiempo. */
    async execute(userUUID) {
        const stored = await this.repository.find(userUUID);
        const age = stored.dateOfBirth ? ageOn(stored.dateOfBirth, this.today()) : null;
        return { ...stored, age };
    }
}
exports.GetPersonalInfoUseCase = GetPersonalInfoUseCase;
//# sourceMappingURL=personalInfo_usecases.js.map