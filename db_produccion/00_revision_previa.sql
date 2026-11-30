-- ============================================================================
-- 00 · REVISIÓN PREVIA (solo consulta: NO cambia nada)
--
-- Selecciona la base de PRODUCCIÓN y ejecuta todo el archivo. Devuelve:
--   1) Un informe: OK / AVISO / DETIENE.
--   2) Las tablas que tiene hoy la base, con sus filas.
--   3) Las columnas de cada tabla.
-- Si aparece algún DETIENE, no sigas: guarda los tres resultados y revísalos.
-- Guarda también las filas de cada tabla para compararlas al final.
-- ============================================================================

SET NOCOUNT ON;

DECLARE @r TABLE (Orden INT IDENTITY, Estado NVARCHAR(10), Tema NVARCHAR(60), Detalle NVARCHAR(600));

-- Dónde se está ejecutando
INSERT INTO @r VALUES (N'INFO', N'Base de datos', DB_NAME() + N' en ' + @@SERVERNAME
    + N' · SQL Server ' + CAST(SERVERPROPERTY('ProductVersion') AS NVARCHAR(30)));

IF OBJECT_ID(N'SaludULV.Users', N'U') IS NULL
    INSERT INTO @r VALUES (N'DETIENE', N'Base de datos', N'Aquí no existe SaludULV.Users: no es la base de Salud ULV.');

IF (SELECT compatibility_level FROM sys.databases WHERE name = DB_NAME()) < 130
    INSERT INTO @r VALUES (N'DETIENE', N'Compatibilidad', N'El nivel de compatibilidad es menor que 130 (SQL Server 2016).');

IF ISNULL(IS_ROLEMEMBER(N'db_owner'), 0) = 0 AND ISNULL(IS_ROLEMEMBER(N'db_ddladmin'), 0) = 0
    INSERT INTO @r VALUES (N'DETIENE', N'Permisos', N'Este usuario no puede crear ni cambiar tablas. Entra con un usuario db_owner.');

-- Columnas que la migración da por hechas
DECLARE @need TABLE (Tabla SYSNAME, Columna SYSNAME, Tipo SYSNAME NULL);
INSERT INTO @need VALUES
    (N'Users', N'UserUUID', N'uniqueidentifier'), (N'Users', N'UserCode', NULL),
    (N'Users', N'Firstname', NULL), (N'Users', N'Surname', NULL), (N'Users', N'Lastname', NULL),
    (N'Users', N'Email', NULL), (N'Users', N'PasswordHash', NULL), (N'Users', N'CreatedAt', NULL),
    (N'Roles', N'RoleID', NULL), (N'Roles', N'Name', NULL),
    (N'UserRoles', N'UserUUID', NULL), (N'UserRoles', N'RoleID', NULL),
    (N'MemberType', N'TypeID', N'smallint'), (N'MemberType', N'Name', NULL),
    (N'Members', N'UserUUID', NULL), (N'Members', N'DateOfBirth', NULL), (N'Members', N'Age', NULL),
    (N'Members', N'Gender', NULL), (N'Members', N'TypeID', N'smallint');

INSERT INTO @r
SELECT N'DETIENE', N'Estructura base',
       N'Falta o tiene otro tipo: SaludULV.' + n.Tabla + N'.' + n.Columna + ISNULL(N' (' + n.Tipo + N')', N'')
FROM @need n
WHERE NOT EXISTS (
    SELECT 1 FROM sys.columns c
    INNER JOIN sys.types t ON t.user_type_id = c.user_type_id
    WHERE c.object_id = OBJECT_ID(N'SaludULV.' + n.Tabla, N'U') AND c.name = n.Columna
      AND (n.Tipo IS NULL OR t.name = n.Tipo));

IF COL_LENGTH(N'SaludULV.Members', N'GroupID') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.columns c INNER JOIN sys.types t ON t.user_type_id = c.user_type_id
                   WHERE c.object_id = OBJECT_ID(N'SaludULV.Members') AND c.name = N'GroupID' AND t.name = N'int')
    INSERT INTO @r VALUES (N'DETIENE', N'Estructura base', N'SaludULV.Members.GroupID no es de tipo int.');

IF OBJECT_ID(N'SaludULV.Anthropometrics', N'U') IS NULL
    INSERT INTO @r VALUES (N'AVISO', N'Antropométricos', N'No existe SaludULV.Anthropometrics: la migración la creará vacía.');
ELSE
    INSERT INTO @r
    SELECT N'DETIENE', N'Antropométricos', N'Falta la columna SaludULV.Anthropometrics.' + v.c
    FROM (VALUES (N'AnthropometricID'), (N'UserUUID'), (N'Height'), (N'Weight'), (N'SMM'), (N'FatMass'),
                 (N'BodyFatPercentage'), (N'BMI'), (N'WHR'), (N'RegisteredAt')) v(c)
    WHERE COL_LENGTH(N'SaludULV.Anthropometrics', v.c) IS NULL;

-- Una tabla Groups con otra forma chocaría con la nueva
IF OBJECT_ID(N'SaludULV.Groups', N'U') IS NOT NULL
   AND (COL_LENGTH(N'SaludULV.Groups', N'ParentGroupID') IS NULL
        OR COL_LENGTH(N'SaludULV.Groups', N'IsJoinable') IS NULL
        OR COL_LENGTH(N'SaludULV.Groups', N'LevelName') IS NULL)
    INSERT INTO @r VALUES (N'DETIENE', N'Grupos', N'Ya existe SaludULV.Groups con una estructura distinta.');

-- Datos de personas que la migración tendría que borrar
DECLARE @old TABLE (Tabla SYSNAME, DePersonas BIT);
INSERT INTO @old VALUES (N'Areas', 0), (N'Departments', 0), (N'Vicerectory', 0), (N'Rectory', 0),
    (N'AcademicGroups', 0), (N'GroupCategories', 0), (N'AcademicSemesters', 0),
    (N'MemberGroups', 1), (N'Students', 1);

INSERT INTO @r
SELECT CASE WHEN o.DePersonas = 1 AND SUM(p.rows) > 0 THEN N'DETIENE' ELSE N'AVISO' END,
       N'Tabla vieja que se borrará',
       N'SaludULV.' + o.Tabla + N' · filas: ' + CAST(SUM(p.rows) AS NVARCHAR(20))
       + CASE WHEN o.DePersonas = 1 AND SUM(p.rows) > 0
              THEN N' · tiene datos de personas: revisa antes de usar @PermitirBorrarDatos' ELSE N'' END
FROM @old o
INNER JOIN sys.partitions p ON p.object_id = OBJECT_ID(N'SaludULV.' + o.Tabla, N'U') AND p.index_id IN (0, 1)
GROUP BY o.Tabla, o.DePersonas;

IF OBJECT_ID(N'SaludULV.Groups', N'U') IS NULL AND COL_LENGTH(N'SaludULV.Members', N'GroupID') IS NOT NULL
BEGIN
    DECLARE @withGroup INT;
    EXEC sp_executesql N'SELECT @n = COUNT(*) FROM SaludULV.Members WHERE GroupID IS NOT NULL',
        N'@n INT OUTPUT', @n = @withGroup OUTPUT;
    IF @withGroup > 0
        INSERT INTO @r VALUES (N'DETIENE', N'Grupo anterior',
            CAST(@withGroup AS NVARCHAR(20)) + N' persona(s) tienen un GroupID del esquema viejo. Con @PermitirBorrarDatos = 1 '
            + N'se guarda una copia en SaludULV.Migracion_GruposAnteriores y vuelven a elegir grupo.');
END

-- Cosas que dependen de las tablas viejas
INSERT INTO @r
SELECT N'DETIENE', N'Dependencia', N'La llave ' + f.name + N' de ' + OBJECT_NAME(f.parent_object_id)
       + N' apunta a la tabla vieja ' + OBJECT_NAME(f.referenced_object_id)
FROM sys.foreign_keys f
WHERE OBJECT_SCHEMA_NAME(f.referenced_object_id) = N'SaludULV'
  AND OBJECT_NAME(f.referenced_object_id) IN (SELECT Tabla FROM @old)
  AND OBJECT_NAME(f.parent_object_id) NOT IN (SELECT Tabla FROM @old)
  AND OBJECT_NAME(f.parent_object_id) <> N'Members';

INSERT INTO @r
SELECT DISTINCT N'DETIENE', N'Dependencia',
       OBJECT_NAME(d.referencing_id) + N' (vista, procedimiento...) usa la tabla vieja ' + d.referenced_entity_name
FROM sys.sql_expression_dependencies d
WHERE d.referenced_schema_name = N'SaludULV' AND d.referenced_entity_name IN (SELECT Tabla FROM @old)
  AND OBJECT_NAME(d.referencing_id) NOT IN (SELECT Tabla FROM @old);

-- Avisos sobre las cuentas (no detienen la migración)
IF OBJECT_ID(N'SaludULV.Members', N'U') IS NOT NULL
   AND EXISTS (SELECT 1 FROM SaludULV.Members GROUP BY UserUUID HAVING COUNT(*) > 1)
    INSERT INTO @r VALUES (N'AVISO', N'Cuentas', N'Hay personas con más de una fila en Members.');

-- Respaldo reciente
BEGIN TRY
    DECLARE @backup DATETIME;
    EXEC sp_executesql N'SELECT @d = MAX(backup_finish_date) FROM msdb.dbo.backupset
                         WHERE database_name = DB_NAME() AND type = ''D''',
        N'@d DATETIME OUTPUT', @d = @backup OUTPUT;
    INSERT INTO @r VALUES (CASE WHEN @backup > DATEADD(HOUR, -24, GETDATE()) THEN N'OK' ELSE N'AVISO' END,
        N'Respaldo', N'Último respaldo completo: ' + ISNULL(CONVERT(NVARCHAR(30), @backup, 120), N'ninguno registrado'));
END TRY
BEGIN CATCH
    INSERT INTO @r VALUES (N'AVISO', N'Respaldo', N'No se pudo leer el historial de respaldos.');
END CATCH

IF NOT EXISTS (SELECT 1 FROM @r WHERE Estado = N'DETIENE')
    INSERT INTO @r VALUES (N'OK', N'Resultado', N'No hay nada que impida la migración. Sigue con 01_respaldo.sql.');
ELSE
    INSERT INTO @r VALUES (N'DETIENE', N'Resultado', N'Resuelve los puntos DETIENE antes de migrar.');

SELECT Estado, Tema, Detalle FROM @r ORDER BY Orden;

SELECT s.name + N'.' + t.name AS Tabla, SUM(p.rows) AS Filas
FROM sys.tables t
INNER JOIN sys.schemas s ON s.schema_id = t.schema_id
INNER JOIN sys.partitions p ON p.object_id = t.object_id AND p.index_id IN (0, 1)
GROUP BY s.name, t.name
ORDER BY Tabla;

SELECT TABLE_SCHEMA + N'.' + TABLE_NAME AS Tabla, COLUMN_NAME AS Columna, DATA_TYPE AS Tipo,
       CHARACTER_MAXIMUM_LENGTH AS Medida, IS_NULLABLE AS AceptaNulo
FROM INFORMATION_SCHEMA.COLUMNS
ORDER BY TABLE_SCHEMA, TABLE_NAME, ORDINAL_POSITION;
