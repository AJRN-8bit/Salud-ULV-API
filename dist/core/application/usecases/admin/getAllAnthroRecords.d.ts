import type { IAnthroRecord } from "../../../models/anthroRecord.ts";
import type { IAnthroRecordRepo } from "../../repositories/repos/anthroRecords_repo.ts";
export declare class GetAllAnthroRecordsUseCase {
    private readonly repository;
    private readonly today;
    constructor(repository: IAnthroRecordRepo, today?: () => string);
    execute(): Promise<IAnthroRecord[]>;
}
//# sourceMappingURL=getAllAnthroRecords.d.ts.map