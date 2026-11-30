// UC-003 (web): rol de administrador.

export interface IAdminRoleChange {
  /** Quien hace el cambio (sale del token, nunca del cuerpo). */
  actorUUID: string;
  /** Matrícula de la persona a la que se le cambia el rol. */
  userCode: string;
  grant: boolean;
}

export type AdminRoleResult =
  | "changed"
  | "unchanged" // ya tenía (o no tenía) el rol: no se guarda nada
  | "not-found"
  | "self" // nadie se quita el rol a sí mismo
  | "actor-not-admin"
  | "last-admin"; // siempre debe quedar al menos uno

export interface IAdminRoleRepo {
  /** Se consulta en la base en cada petición que diga ser de un administrador. */
  isAdmin(userUUID: string): Promise<boolean>;
  /** Revisa las reglas, cambia el rol y guarda quién, a quién y cuándo. */
  changeRole(change: IAdminRoleChange): Promise<AdminRoleResult>;
}
