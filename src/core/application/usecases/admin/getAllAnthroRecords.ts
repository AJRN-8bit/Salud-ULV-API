// UC-301 (web): todos los registros antropométricos, con la edad al día de hoy.
import { DateTime } from "luxon";
import type { IAnthroRecord } from "../../../models/anthroRecord.ts";
import type { IAnthroRecordRepo } from "../../repositories/repos/anthroRecords_repo.ts";
import { ageOn } from "../profile/personalInfo_usecases.ts";

// "Hoy" es el del centro de México, igual que en la consulta de usuarios.
const mexicoToday = () => DateTime.now().setZone("America/Mexico_City").toISODate()!;

export class GetAllAnthroRecordsUseCase {
  constructor(
    private readonly repository: IAnthroRecordRepo,
    private readonly today: () => string = mexicoToday,
  ) {}

  async execute(): Promise<IAnthroRecord[]> {
    const today = this.today();
    const records = await this.repository.listAll();
    return records.map((record) =>
      record.dateOfBirth ? { ...record, age: ageOn(record.dateOfBirth, today) } : record,
    );
  }
}
