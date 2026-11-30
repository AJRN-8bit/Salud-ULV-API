// UC web "Consultar actividades físicas": actividades de un tipo, con la edad al
// día de hoy (igual que en la consulta de usuarios).
import { DateTime } from "luxon";
import type { ActivityType } from "../../../models/activities.ts";
import type { IActivityRecord } from "../../../models/activityRecord.ts";
import type { IActivityRecordsRepo } from "../../repositories/repos/activityRecords_repo.ts";
import { ageOn } from "../profile/personalInfo_usecases.ts";

// "Hoy" es el del centro de México.
const mexicoToday = () => DateTime.now().setZone("America/Mexico_City").toISODate()!;

export class GetActivityRecordsUseCase {
  constructor(
    private readonly repository: IActivityRecordsRepo,
    private readonly today: () => string = mexicoToday,
  ) {}

  /** La edad guardada envejece: si hay fecha de nacimiento se calcula al consultar. */
  async execute(type: ActivityType): Promise<IActivityRecord[]> {
    const today = this.today();
    const records = await this.repository.listByType(type);
    return records.map((record) =>
      record.dateOfBirth ? { ...record, age: ageOn(record.dateOfBirth, today) } : record,
    );
  }
}
