-- ============================================================================
-- 01 · RESPALDO COMPLETO de la base seleccionada
--
-- Crea el archivo .bak en la carpeta de respaldos del SERVIDOR de base de datos
-- (no en tu computadora) y comprueba que se pueda leer. No cambia la base.
-- ANOTA LA RUTA que imprime: es la que se usa para volver atrás.
--
-- Si tu servidor es Azure SQL Database este comando no existe: usa la copia o
-- el "point in time restore" del portal.
-- ============================================================================

SET NOCOUNT ON;

DECLARE @folder NVARCHAR(400) = CAST(SERVERPROPERTY('InstanceDefaultBackupPath') AS NVARCHAR(400));
-- Si quieres otra carpeta, escríbela aquí:
-- SET @folder = N'/var/opt/mssql/data';

IF @folder IS NULL
    SELECT TOP (1) @folder = LEFT(physical_name, LEN(physical_name) - PATINDEX(N'%[\/]%', REVERSE(physical_name)))
    FROM sys.database_files WHERE type = 0;

DECLARE @file NVARCHAR(600) = @folder
    + CASE WHEN RIGHT(@folder, 1) IN (N'/', N'\') THEN N''
           WHEN CHARINDEX(N'\', @folder) > 0 THEN N'\' ELSE N'/' END
    + DB_NAME() + N'_antes_migracion_' + FORMAT(GETDATE(), 'yyyyMMdd_HHmmss') + N'.bak';

DECLARE @db SYSNAME = DB_NAME();

BACKUP DATABASE @db TO DISK = @file WITH COPY_ONLY, CHECKSUM, INIT;
RESTORE VERIFYONLY FROM DISK = @file WITH CHECKSUM;

PRINT N'Respaldo verificado: ' + @file;
SELECT @file AS ArchivoDeRespaldo;
