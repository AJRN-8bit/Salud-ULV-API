import type { IActivityRecordsRepo } from "../../../../core/application/repositories/repos/activityRecords_repo.ts";
import type { ActivityType } from "../../../../core/models/activities.ts";
import type { IActivityRecord } from "../../../../core/models/activityRecord.ts";
export default class ActivityRecordsRepo implements IActivityRecordsRepo {
    listByType(type: ActivityType, userCode?: string): Promise<IActivityRecord[]>;
}
//# sourceMappingURL=activityRecords_repo.d.ts.map