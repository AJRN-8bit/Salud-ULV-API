-- ============================================================================
--  Diagnóstico (y reparación opcional) de cuentas a medias
--  (inicio de sesión / registro: cambio de la API y la app, noviembre 2026)
-- ============================================================================
--  Contexto: la API abría y cerraba el mismo pool de conexiones en cada
--  consulta; con varias personas a la vez un registro podía caerse DESPUÉS de
--  crear el usuario y ANTES de asignarle rol y tipo. Esas cuentas existen pero
--  están incompletas ("ya existe" al registrarse, error al iniciar sesión).
--
--  Con la API nueva:
--    · el registro es una sola transacción (ya no deja cuentas a medias), y
--    · al iniciar sesión, una cuenta SIN ningún rol recibe el rol Member y una
--      sin fila en Members recibe una vacía (TypeID NULL).
--  Este script te permite verlas y repararlas de una vez, sin esperar a que cada
--  persona vuelva a entrar.
--
--  La parte 1 solo CONSULTA. La parte 2 solo INSERTA lo que falta (no borra ni
--  modifica nada) y está comentada: descoméntala cuando hayas revisado la 1.
--  No toca contraseñas ni cuentas con roles. Nunca asigna Admin.
-- ============================================================================

-- 1A) Cuentas sin ningún rol
SELECT u.UserUUID, u.UserCode, u.Email, u.CreatedAt
FROM SaludULV.Users u
WHERE NOT EXISTS (SELECT 1 FROM SaludULV.UserRoles ur WHERE ur.UserUUID = u.UserUUID)
ORDER BY u.CreatedAt DESC;
GO

-- 1B) Cuentas sin fila en Members (sin tipo de miembro ni grupo)
SELECT u.UserUUID, u.UserCode, u.Email, u.CreatedAt
FROM SaludULV.Users u
WHERE NOT EXISTS (SELECT 1 FROM SaludULV.Members m WHERE m.UserUUID = u.UserUUID)
ORDER BY u.CreatedAt DESC;
GO

-- 1C) Cuentas con nombre o apellido NULL (la app nueva ya las tolera; la vieja no)
SELECT UserUUID, UserCode, Email, Firstname, Surname, Lastname
FROM SaludULV.Users
WHERE Firstname IS NULL OR Surname IS NULL OR Lastname IS NULL;
GO

-- 1D) Usuarios con más de una fila en Members (la tabla no tiene clave primaria)
SELECT UserUUID, COUNT(*) AS Filas
FROM SaludULV.Members
GROUP BY UserUUID
HAVING COUNT(*) > 1;
GO

-- 1E) Matrículas que la app NO deja registrar (solo hasta 6 dígitos): informativo
SELECT UserUUID, UserCode, Email
FROM SaludULV.Users
WHERE LEN(UserCode) > 6 OR UserCode LIKE '%[^0-9]%';
GO

-- ----------------------------------------------------------------------------
--  2) REPARACIÓN (opcional). Quita los comentarios /* ... */ para ejecutarla.
-- ----------------------------------------------------------------------------
/*
BEGIN TRANSACTION;

-- Rol Member a quien no tiene ninguno
INSERT INTO SaludULV.UserRoles (UserUUID, RoleID)
SELECT u.UserUUID, r.RoleID
FROM SaludULV.Users u
CROSS JOIN SaludULV.Roles r
WHERE r.Name = N'Member'
  AND NOT EXISTS (SELECT 1 FROM SaludULV.UserRoles ur WHERE ur.UserUUID = u.UserUUID);
PRINT CONCAT('Roles agregados: ', @@ROWCOUNT);

-- Fila vacía en Members a quien no tiene (TypeID NULL: el tipo real no se puede
-- adivinar; la persona o un administrador lo asigna después)
INSERT INTO SaludULV.Members (UserUUID, TypeID)
SELECT u.UserUUID, NULL
FROM SaludULV.Users u
WHERE NOT EXISTS (SELECT 1 FROM SaludULV.Members m WHERE m.UserUUID = u.UserUUID);
PRINT CONCAT('Filas de miembro agregadas: ', @@ROWCOUNT);

-- Revisa los dos números de arriba y confirma o deshaz:
COMMIT TRANSACTION;   -- o: ROLLBACK TRANSACTION;
*/
GO
