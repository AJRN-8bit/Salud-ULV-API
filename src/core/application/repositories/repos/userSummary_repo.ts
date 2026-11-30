import type { IUserSummary } from "../../../models/userSummary.ts";

// Contrato de la consulta de cuentas (permite sustituirla en las pruebas).
export interface IUserSummaryRepo {
  /** `age` es la guardada en la base; el caso de uso la actualiza. */
  listAll(): Promise<IUserSummary[]>;
}
