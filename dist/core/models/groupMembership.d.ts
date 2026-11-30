export interface IGroupMembership {
    userCode: string;
    /** Grupo ULV (organigrama). */
    groupID: number | null;
    /** ISO 8601; null = sin fecha registrada (cuenta todo su historial). */
    groupSince: string | null;
    /** Grupo de actividad: caminata, running o ciclismo. */
    activityGroupID: number | null;
    activityGroupSince: string | null;
}
//# sourceMappingURL=groupMembership.d.ts.map