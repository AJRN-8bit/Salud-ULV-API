import type { IUserDetail } from "../../../models/userDetail.ts";
import type { IActivityRecordsRepo } from "../../repositories/repos/activityRecords_repo.ts";
import type { IAnthroRecordRepo } from "../../repositories/repos/anthroRecords_repo.ts";
import type { IUserProfileRepo } from "../../repositories/repos/userProfile_repo.ts";
export declare class GetUserDetailUseCase {
    private readonly users;
    private readonly anthropometrics;
    private readonly activities;
    private readonly today;
    constructor(users: IUserProfileRepo, anthropometrics: IAnthroRecordRepo, activities: IActivityRecordsRepo, today?: () => string);
    /** null si la matrícula no existe; en ese caso no se consulta nada más. */
    execute(userCode: string): Promise<IUserDetail | null>;
}
//# sourceMappingURL=getUserDetail.d.ts.map