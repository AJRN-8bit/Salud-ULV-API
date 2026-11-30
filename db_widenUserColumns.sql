-- ============================================================================
--  Ampliar las columnas de texto de SaludULV.Users
--  (inicio de sesión / registro: cambio de la API y la app, noviembre 2026)
-- ============================================================================
--  Problema: db_script.sql limita Nombre=15, Apellido=25, 2º apellido=25 y
--  Correo=50, pero la API y la app aceptan 50 / 80 / 80 / 254. Un nombre como
--  "Juan Francisco Javier" o un correo institucional largo no cabía y el
--  registro fallaba (antes con un error 500; ahora la API ya responde con un
--  mensaje claro por campo, pero la persona sigue sin poder registrarse).
--
--  Esto SOLO AMPLÍA columnas: no borra ni modifica datos, no cambia si aceptan
--  NULL ni sus valores por omisión. Se puede ejecutar más de una vez (solo
--  amplía si la columna es más corta). La matrícula (UserCode) se queda en 10.
--
--  IMPORTANTE: esta migración NO se ejecuta sola. Revisa las medidas actuales
--  con la consulta de abajo y ejecútala tú en la base de producción (haz una
--  copia de seguridad antes, como con cualquier cambio de esquema).
--
--  Las medidas de la API/app (y de estos ALTER) salen de:
--    src/features/server/routes/authRoutes.ts  (maxLength del registro)
-- ============================================================================

-- 1) Medidas actuales (solo consulta)
SELECT COLUMN_NAME AS [Columna],
       CHARACTER_MAXIMUM_LENGTH AS [Medida actual],
       IS_NULLABLE AS [Acepta NULL]
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = 'SaludULV' AND TABLE_NAME = 'Users'
  AND COLUMN_NAME IN ('UserCode', 'Firstname', 'Surname', 'Lastname', 'Email');
GO

-- 2) Ampliación (conserva la aceptación de NULL de cada columna)
IF COL_LENGTH('SaludULV.Users', 'Firstname') / 2 < 50
    ALTER TABLE SaludULV.Users ALTER COLUMN Firstname NVARCHAR(50) NULL;
GO
IF COL_LENGTH('SaludULV.Users', 'Surname') / 2 < 80
    ALTER TABLE SaludULV.Users ALTER COLUMN Surname NVARCHAR(80) NULL;
GO
IF COL_LENGTH('SaludULV.Users', 'Lastname') / 2 < 80
    ALTER TABLE SaludULV.Users ALTER COLUMN Lastname NVARCHAR(80) NULL;
GO
-- Email tiene restricción UNIQUE: ampliar la medida de un NVARCHAR está permitido
-- con índice (254 caracteres = 508 bytes, por debajo del límite de 900).
IF COL_LENGTH('SaludULV.Users', 'Email') / 2 < 254
    ALTER TABLE SaludULV.Users ALTER COLUMN Email NVARCHAR(254) NOT NULL;
GO

-- 3) Comprobación
SELECT COLUMN_NAME AS [Columna],
       CHARACTER_MAXIMUM_LENGTH AS [Medida nueva],
       IS_NULLABLE AS [Acepta NULL]
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = 'SaludULV' AND TABLE_NAME = 'Users'
  AND COLUMN_NAME IN ('UserCode', 'Firstname', 'Surname', 'Lastname', 'Email');
GO
