-- ============================================================================
-- 04 · PRIMER ADMINISTRADOR (entra al panel web)
--
-- La persona ya debe tener su cuenta. Escribe su matrícula abajo y ejecuta.
-- Los demás administradores se dan después desde la web.
-- ============================================================================

SET NOCOUNT ON;

DECLARE @matricula NVARCHAR(10) = N''; -- <-- escribe aquí la matrícula

DECLARE @user UNIQUEIDENTIFIER = (SELECT UserUUID FROM SaludULV.Users WHERE UserCode = @matricula);
DECLARE @role INT = (SELECT RoleID FROM SaludULV.Roles WHERE Name = N'Admin');

IF @user IS NULL
    THROW 50000, N'No hay ninguna cuenta con esa matrícula (¿la escribiste en @matricula?).', 1;

IF NOT EXISTS (SELECT 1 FROM SaludULV.UserRoles WHERE UserUUID = @user AND RoleID = @role)
    INSERT INTO SaludULV.UserRoles (UserUUID, RoleID) VALUES (@user, @role);

-- Quién es administrador ahora
SELECT u.UserCode, u.Firstname, u.Surname, u.Email
FROM SaludULV.Users u
INNER JOIN SaludULV.UserRoles ur ON ur.UserUUID = u.UserUUID
WHERE ur.RoleID = @role;
