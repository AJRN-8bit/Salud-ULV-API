import type { IAnthroRecord } from "../../../models/anthroRecord.ts";

// UC-301 (web): consulta de todos los registros (permite sustituirla en pruebas).
export interface IAnthroRecordRepo {
  /** Del más reciente al más antiguo; `age` es la guardada en la base. Con `userCode`, solo los suyos (UC-202). */
  listAll(userCode?: string): Promise<IAnthroRecord[]>;
}
