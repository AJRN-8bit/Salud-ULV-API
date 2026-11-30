import type { ActivityType, IActivity } from "../../../models/activities.ts";
/** "taken": el identificador ya es de la actividad de otra persona. */
export type ActivitySaveOutcome = "created" | "duplicate" | "taken";
export interface IActivityRepo {
    save(type: ActivityType, activity: IActivity): Promise<ActivitySaveOutcome>;
    /** Solo borra actividades de esa persona. */
    delete(type: ActivityType, activityID: string, userUUID: string): Promise<void>;
}
//# sourceMappingURL=activity_repo.d.ts.map