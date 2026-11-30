import type { IAnthroRecordRepo } from "../../../../core/application/repositories/repos/anthroRecords_repo.ts";
import type { IAnthroRecord } from "../../../../core/models/anthroRecord.ts";
export default class AnthroRecordRepo implements IAnthroRecordRepo {
    listAll(userCode?: string): Promise<IAnthroRecord[]>;
}
//# sourceMappingURL=anthroRecords_repo.d.ts.map