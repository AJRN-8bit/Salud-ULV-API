"use strict";
// UC-401 (archivo nuevo): errores de negocio de los grupos que el controlador
// traduce a una respuesta clara (en lugar de un 500 genérico).
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupError = void 0;
class GroupError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.name = "GroupError";
        this.code = code;
    }
}
exports.GroupError = GroupError;
//# sourceMappingURL=groupErrors.js.map