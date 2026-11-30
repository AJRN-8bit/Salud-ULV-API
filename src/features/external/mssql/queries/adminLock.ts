// UC-003: los cambios de administradores se hacen de uno en uno. Sin esto, dos
// peticiones a la vez podrían dejar el sistema sin ningún administrador. El
// bloqueo se libera solo al terminar la transacción.
import sql from "mssql";

export async function lockAdminChanges(transaction: sql.Transaction): Promise<void> {
  await new sql.Request(transaction).query(`
    DECLARE @result INT;
    EXEC @result = sp_getapplock @Resource = N'SaludULV.AdminRole',
      @LockMode = N'Exclusive', @LockOwner = N'Transaction', @LockTimeout = 5000;
    IF @result < 0 THROW 51000, 'Could not lock administrator changes', 1;
  `);
}
