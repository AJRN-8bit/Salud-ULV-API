"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.lockAdminChanges = lockAdminChanges;
// UC-003: los cambios de administradores se hacen de uno en uno. Sin esto, dos
// peticiones a la vez podrían dejar el sistema sin ningún administrador. El
// bloqueo se libera solo al terminar la transacción.
const mssql_1 = __importDefault(require("mssql"));
async function lockAdminChanges(transaction) {
    await new mssql_1.default.Request(transaction).query(`
    DECLARE @result INT;
    EXEC @result = sp_getapplock @Resource = N'SaludULV.AdminRole',
      @LockMode = N'Exclusive', @LockOwner = N'Transaction', @LockTimeout = 5000;
    IF @result < 0 THROW 51000, 'Could not lock administrator changes', 1;
  `);
}
//# sourceMappingURL=adminLock.js.map