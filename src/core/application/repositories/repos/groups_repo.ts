// UC-401 (cambios): getGroupsList devuelve el árbol; getGroupInfo,
// getGroupMembers y groupExists se sustituyen por getGroupChain y
// getGroupRoster (integrantes con su actividad); addMember indica si pudo unir;
// nuevas operaciones de los grupos de actividad.
import type {
  IActivityGroup,
  IGroup,
  IRoster,
} from "../../../models/groups.ts";

export interface IGroupRepo {
  userExists(userUUID: string): Promise<boolean>;

  /** Todo el árbol activo de grupos de ULV (ambos tipos), las raíces primero. */
  getGroupTree(): Promise<IGroup[]>;
  /** Árbol activo de grupos de ULV de un tipo de miembro, las raíces primero. */
  getGroupsList(typeID: number): Promise<IGroup[] | null>;
  /** El grupo y sus superiores: primero la raíz y al final el grupo pedido. */
  getGroupChain(groupID: number): Promise<IGroup[]>;
  getUserGroupID(userUUID: string): Promise<number | null>;
  getLowerLevelGroups(groupID: number): Promise<IGroup[] | null>;
  /** Solo une a quien no tiene grupo; false si no unió a nadie. */
  addMember(groupID: number, userUUID: string): Promise<boolean>;
  getGroupRoster(groupID: number): Promise<IRoster>;

  /** Grupos de actividad activos. */
  getActivityGroups(): Promise<IActivityGroup[]>;
  getActivityGroup(activityGroupID: number): Promise<IActivityGroup | null>;
  getUserActivityGroupID(userUUID: string): Promise<number | null>;
  /** null = salir del grupo. false si la persona no tiene fila de miembro. */
  setActivityGroup(
    userUUID: string,
    activityGroupID: number | null,
  ): Promise<boolean>;
  getActivityGroupRoster(activityGroup: IActivityGroup): Promise<IRoster>;
}
