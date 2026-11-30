import type { IGroupMembership } from "../../../models/groupMembership.ts";

// UC-501 (web): contrato de la consulta (permite sustituirla en las pruebas).
export interface IGroupMembershipRepo {
  /** Solo las personas que están en algún grupo. */
  listMemberships(): Promise<IGroupMembership[]>;
}
