import type { ActivitySaveOutcome, IActivityRepo } from "../../../../core/application/repositories/repos/activity_repo.ts";
import type { ActivityType, IActivity } from "../../../../core/models/activities.ts";
export default class ActivityRepo implements IActivityRepo {
    save(type: ActivityType, activity: IActivity): Promise<ActivitySaveOutcome>;
    delete(type: ActivityType, activityID: string, userUUID: string): Promise<void>;
}
//# sourceMappingURL=activity_repo.d.ts.map