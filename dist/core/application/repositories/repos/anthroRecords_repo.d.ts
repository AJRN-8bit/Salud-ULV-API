import type { IAnthroRecord } from "../../../models/anthroRecord.ts";
export interface IAnthroRecordRepo {
    /** Del más reciente al más antiguo; `age` es la guardada en la base. Con `userCode`, solo los suyos (UC-202). */
    listAll(userCode?: string): Promise<IAnthroRecord[]>;
}
//# sourceMappingURL=anthroRecords_repo.d.ts.map