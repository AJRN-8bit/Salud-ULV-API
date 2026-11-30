import type { IUserSummary } from "../../../models/userSummary.ts";
export interface IUserSummaryRepo {
    /** `age` es la guardada en la base; el caso de uso la actualiza. */
    listAll(): Promise<IUserSummary[]>;
}
//# sourceMappingURL=userSummary_repo.d.ts.map