import type { ActivityType } from "../../../models/activities.ts";
import type { IActivityRecord } from "../../../models/activityRecord.ts";
import type { IActivityRecordsRepo } from "../../repositories/repos/activityRecords_repo.ts";
export declare class GetActivityRecordsUseCase {
    private readonly repository;
    private readonly today;
    constructor(repository: IActivityRecordsRepo, today?: () => string);
    /** La edad guardada envejece: si hay fecha de nacimiento se calcula al consultar. */
    execute(type: ActivityType): Promise<IActivityRecord[]>;
}
//# sourceMappingURL=getActivityRecords.d.ts.map