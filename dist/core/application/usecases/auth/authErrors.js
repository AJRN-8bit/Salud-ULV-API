"use strict";
// Errores de negocio del registro/inicio de sesión que el controlador traduce a
// una respuesta clara (en lugar de un 500 genérico).
Object.defineProperty(exports, "__esModule", { value: true });
exports.LastAdminError = exports.FieldTooLongError = void 0;
/** Un dato no cabe en su columna de SaludULV.Users. */
class FieldTooLongError extends Error {
    field;
    maxLength;
    constructor(field, maxLength) {
        super(`Field "${field}" is too long` +
            (maxLength !== undefined ? ` (max ${maxLength})` : ""));
        this.name = "FieldTooLongError";
        this.field = field;
        this.maxLength = maxLength;
    }
}
exports.FieldTooLongError = FieldTooLongError;
// UC-003: siempre debe quedar al menos un administrador.
class LastAdminError extends Error {
    constructor() {
        super("Last administrator");
        this.name = "LastAdminError";
    }
}
exports.LastAdminError = LastAdminError;
//# sourceMappingURL=authErrors.js.map