import type { IUserSummary } from "../../../models/userSummary.ts";
import type { IUserSummaryRepo } from "../../repositories/repos/userSummary_repo.ts";
export declare class GetAllUsersUseCase {
    private readonly repository;
    private readonly today;
    constructor(repository: IUserSummaryRepo, today?: () => string);
    /** La edad guardada envejece: si hay fecha de nacimiento se calcula al consultar. */
    execute(): Promise<IUserSummary[]>;
}
//# sourceMappingURL=getAllUsers.d.ts.map