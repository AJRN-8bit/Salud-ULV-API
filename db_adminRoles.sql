-- ============================================================================
-- UC-003 · Rol de administrador
--
-- Historial de quién dio o quitó el rol de administrador, a quién y cuándo.
-- Se puede ejecutar varias veces: solo crea la tabla si no existe. No modifica
-- ningún dato.
--
-- No tiene llaves foráneas a propósito: el historial se conserva aunque alguna
-- de las dos cuentas se elimine.
--
-- El PRIMER administrador se asigna a mano (cambia la matrícula):
--
--   INSERT INTO SaludULV.UserRoles (UserUUID, RoleID)
--   SELECT u.UserUUID, r.RoleID FROM SaludULV.Users u
--   CROSS JOIN SaludULV.Roles r
--   WHERE u.UserCode = N'000000' AND r.Name = N'Admin';
-- ============================================================================

IF OBJECT_ID(N'SaludULV.AdminRoleChanges', N'U') IS NULL
BEGIN
    CREATE TABLE SaludULV.AdminRoleChanges (
        ChangeID   INT IDENTITY (1, 1) PRIMARY KEY,
        ActorUUID  UNIQUEIDENTIFIER NOT NULL,
        ActorCode  NVARCHAR (10)    NOT NULL,
        TargetUUID UNIQUEIDENTIFIER NOT NULL,
        TargetCode NVARCHAR (10)    NOT NULL,
        Action     NVARCHAR (10)    NOT NULL CHECK (Action IN (N'grant', N'revoke')),
        ChangedAt  DATETIME2        NOT NULL DEFAULT SYSUTCDATETIME()  -- UTC
    );
END
