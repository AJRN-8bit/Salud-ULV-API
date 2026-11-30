// UC-202 (web): todos los datos de una persona para el administrador. El correo
// solo aparece aquí (para poder contactarla), no en el listado de usuarios.
import type { ActivityType } from "./activities.ts";
import type { IActivityRecord } from "./activityRecord.ts";
import type { IAnthroRecord } from "./anthroRecord.ts";
import type { IUserSummary } from "./userSummary.ts";

export interface IUserProfile extends IUserSummary {
  email: string;
  /** UC-003: si tiene el rol de administrador. */
  isAdmin?: boolean;
}

export interface IUserDetail {
  user: IUserProfile;
  /** Del más reciente al más antiguo. */
  anthropometrics: IAnthroRecord[];
  activities: Record<ActivityType, IActivityRecord[]>;
}
