import type { ActivityType } from "../../../models/activities.ts";
import type { IActivityRecord } from "../../../models/activityRecord.ts";

// Contrato de la consulta del administrador (permite sustituirla en las pruebas).
export interface IActivityRecordsRepo {
  /** Actividades de un tipo, las más recientes primero. Con `userCode`, solo las suyas (UC-202). */
  listByType(type: ActivityType, userCode?: string): Promise<IActivityRecord[]>;
}
