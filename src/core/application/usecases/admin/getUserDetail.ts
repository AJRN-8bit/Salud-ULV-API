// UC-202 (web): datos de una persona por su matrícula. Solo se leen los suyos.
import { DateTime } from "luxon";
import type { IUserDetail } from "../../../models/userDetail.ts";
import type { IActivityRecordsRepo } from "../../repositories/repos/activityRecords_repo.ts";
import type { IAnthroRecordRepo } from "../../repositories/repos/anthroRecords_repo.ts";
import type { IUserProfileRepo } from "../../repositories/repos/userProfile_repo.ts";
import { ageOn } from "../profile/personalInfo_usecases.ts";

// "Hoy" es el del centro de México, igual que en la consulta de usuarios.
const mexicoToday = () => DateTime.now().setZone("America/Mexico_City").toISODate()!;

export class GetUserDetailUseCase {
  constructor(
    private readonly users: IUserProfileRepo,
    private readonly anthropometrics: IAnthroRecordRepo,
    private readonly activities: IActivityRecordsRepo,
    private readonly today: () => string = mexicoToday,
  ) {}

  /** null si la matrícula no existe; en ese caso no se consulta nada más. */
  async execute(userCode: string): Promise<IUserDetail | null> {
    const user = await this.users.findByCode(userCode);
    if (!user) return null;

    const [anthropometrics, walk, running, cycling] = await Promise.all([
      this.anthropometrics.listAll(user.userCode),
      this.activities.listByType("walk", user.userCode),
      this.activities.listByType("running", user.userCode),
      this.activities.listByType("cycling", user.userCode),
    ]);

    // La edad guardada envejece: si hay fecha de nacimiento se calcula al consultar.
    const today = this.today();
    const withAge = <T extends { dateOfBirth: string | null; age: number | null }>(item: T): T =>
      item.dateOfBirth ? { ...item, age: ageOn(item.dateOfBirth, today) } : item;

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
