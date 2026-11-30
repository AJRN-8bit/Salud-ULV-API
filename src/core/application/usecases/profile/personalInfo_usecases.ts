// UC-502: guardar y consultar los datos personales propios.
import { DateTime } from "luxon";
import type { IPersonalInfo, IPersonalInfoView } from "../../../models/personalInfo.ts";
import type { IPersonalInfoRepo } from "../../repositories/repos/personalInfo_repo.ts";

// Límites solo para descartar errores de captura (Age es TINYINT).
export const MINIMUM_AGE = 5;
export const MAXIMUM_AGE = 120;

// "Hoy" es el del centro de México, igual que en el progreso de grupos.
const mexicoToday = () => DateTime.now().setZone("America/Mexico_City").toISODate()!;

export class InvalidBirthDateError extends Error {
  constructor() {
    super("The date of birth is not valid");
  }
}

/** Años cumplidos en `today`; ambas fechas en formato YYYY-MM-DD. */
export function ageOn(dateOfBirth: string, today: string): number {
  const years = Number(today.slice(0, 4)) - Number(dateOfBirth.slice(0, 4));
  return today.slice(5) < dateOfBirth.slice(5) ? years - 1 : years;
}

export class SavePersonalInfoUseCase {
  constructor(
    private readonly repository: IPersonalInfoRepo,
    private readonly today: () => string = mexicoToday,
  ) {}

  async execute(userUUID: string, info: IPersonalInfo): Promise<IPersonalInfoView> {
    const age = ageOn(info.dateOfBirth, this.today());
    if (!(age >= MINIMUM_AGE && age <= MAXIMUM_AGE)) throw new InvalidBirthDateError();
    await this.repository.save(userUUID, info, age);
    return { ...info, age };
  }
}

export class GetPersonalInfoUseCase {
  constructor(
    private readonly repository: IPersonalInfoRepo,
    private readonly today: () => string = mexicoToday,
  ) {}

  /** La edad se calcula al consultar: la guardada envejece con el tiempo. */
  async execute(userUUID: string): Promise<IPersonalInfoView> {
    const stored = await this.repository.find(userUUID);
    const age = stored.dateOfBirth ? ageOn(stored.dateOfBirth, this.today()) : null;
    return { ...stored, age };
  }
}
