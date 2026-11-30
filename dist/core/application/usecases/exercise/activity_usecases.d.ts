import { type ActivityType, type IActivity } from "../../../models/activities.ts";
import type { ActivitySaveOutcome, IActivityRepo } from "../../repositories/repos/activity_repo.ts";
export declare class ImplausibleActivityError extends Error {
    constructor();
}
export declare class SaveActivityUseCase {
    private readonly repository;
    constructor(repository: IActivityRepo);
    execute(type: ActivityType, activity: IActivity): Promise<ActivitySaveOutcome>;
}
/** Repetir el borrado no es un error: la app puede reintentarlo. */
export declare class DeleteActivityUseCase {
    private readonly repository;
    constructor(repository: IActivityRepo);
    execute(type: ActivityType, activityID: string, userUUID: string): Promise<void>;
}
//# sourceMappingURL=activity_usecases.d.ts.map