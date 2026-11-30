// Errores de negocio del registro/inicio de sesión que el controlador traduce a
// una respuesta clara (en lugar de un 500 genérico).

export interface UserFieldLimits {
  firstname?: number;
  surname?: number;
  lastname?: number;
  email?: number;
  userCode?: number;
}

/** Un dato no cabe en su columna de SaludULV.Users. */
export class FieldTooLongError extends Error {
  readonly field: string;
  readonly maxLength: number | undefined;

  constructor(field: string, maxLength?: number) {
    super(
      `Field "${field}" is too long` +
        (maxLength !== undefined ? ` (max ${maxLength})` : ""),
    );
    this.name = "FieldTooLongError";
    this.field = field;
    this.maxLength = maxLength;
  }
}

// UC-003: siempre debe quedar al menos un administrador.
export class LastAdminError extends Error {
  constructor() {
    super("Last administrator");
    this.name = "LastAdminError";
  }
}
