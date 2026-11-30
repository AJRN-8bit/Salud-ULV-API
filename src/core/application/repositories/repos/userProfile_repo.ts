import type { IUserProfile } from "../../../models/userDetail.ts";

// UC-202 (web): una sola cuenta (permite sustituirla en las pruebas).
export interface IUserProfileRepo {
  /** null si no existe la matrícula. `age` es la guardada en la base. */
  findByCode(userCode: string): Promise<IUserProfile | null>;
}
