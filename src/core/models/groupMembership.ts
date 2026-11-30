// UC-501 (web): a qué grupos pertenece cada persona y desde cuándo. La fecha de
// ingreso sirve para contar solo lo hecho estando en el grupo, como en la app.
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
