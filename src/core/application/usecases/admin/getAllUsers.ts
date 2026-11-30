// UC web "Consultar usuarios": todas las cuentas, con la edad al día de hoy.
// (Reemplaza el borrador comentado que había en este archivo.)
import { DateTime } from "luxon";
import type { IUserSummary } from "../../../models/userSummary.ts";
import type { IUserSummaryRepo } from "../../repositories/repos/userSummary_repo.ts";
import { ageOn } from "../profile/personalInfo_usecases.ts";

// "Hoy" es el del centro de México, igual que en los datos personales.
const mexicoToday = () => DateTime.now().setZone("America/Mexico_City").toISODate()!;

export class GetAllUsersUseCase {
  constructor(
    private readonly repository: IUserSummaryRepo,
    private readonly today: () => string = mexicoToday,
  ) {}

  /** La edad guardada envejece: si hay fecha de nacimiento se calcula al consultar. */
  async execute(): Promise<IUserSummary[]> {
    const today = this.today();
    // Se leen las cuentas y se recalcula la edad de quien tiene fecha de nacimiento.
    const users = await this.repository.listAll();
    return users.map((user) =>
      user.dateOfBirth ? { ...user, age: ageOn(user.dateOfBirth, today) } : user,
    );
  }
}
