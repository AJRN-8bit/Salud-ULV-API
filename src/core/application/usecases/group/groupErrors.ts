// UC-401 (archivo nuevo): errores de negocio de los grupos que el controlador
// traduce a una respuesta clara (en lugar de un 500 genérico).

export type GroupErrorCode =
  | "GROUP_NOT_FOUND"
  | "GROUP_NOT_JOINABLE"
  | "ALREADY_IN_GROUP"
  | "GROUP_ACCESS_DENIED"
  | "MEMBER_NOT_FOUND"
  // UC-403: imagen del grupo.
  | "INVALID_IMAGE"
  | "IMAGE_NOT_FOUND";

export class GroupError extends Error {
  readonly code: GroupErrorCode;

  constructor(code: GroupErrorCode, message: string) {
    super(message);
    this.name = "GroupError";
    this.code = code;
  }
}
