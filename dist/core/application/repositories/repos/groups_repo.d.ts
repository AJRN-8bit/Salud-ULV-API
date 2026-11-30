import type { IActivityGroup, IGroup, IRoster } from "../../../models/groups.ts";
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
    setActivityGroup(userUUID: string, activityGroupID: number | null): Promise<boolean>;
    getActivityGroupRoster(activityGroup: IActivityGroup): Promise<IRoster>;
}
//# sourceMappingURL=groups_repo.d.ts.map