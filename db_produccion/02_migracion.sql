-- ============================================================================
-- 02 · MIGRACIÓN de la base que ya existe a la estructura actual
--
-- Antes: 00_revision_previa.sql y 01_respaldo.sql. Detén la API mientras corre.
-- Selecciona la base de producción y ejecuta TODO el archivo (sin seleccionar
-- partes).
--
-- Es TODO O NADA: va en una sola transacción. Si algo falla, la base queda
-- exactamente como estaba. Se puede ejecutar más de una vez.
--
-- Qué hace:
--   1) Amplía nombre, apellidos y correo en SaludULV.Users.
--   2) Crea las tablas de grupos, actividades, imágenes de grupo y bitácora de
--      administradores, y las columnas nuevas de SaludULV.Members.
--   3) BORRA las tablas viejas de grupos (Rectory, Vicerectory, Departments,
--      Areas, AcademicGroups, GroupCategories, MemberGroups, Students,
--      AcademicSemesters).
-- NO borra usuarios, roles ni datos antropométricos.
-- Los nombres de los grupos se cargan después con 03_grupos.sql.
-- ============================================================================

SET NOCOUNT ON;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 30000;
SET ANSI_NULLS, ANSI_PADDING, ANSI_WARNINGS, ARITHABORT, CONCAT_NULL_YIELDS_NULL, QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;

-- ---------------------------------------------------------------- OPCIONES --
DECLARE @SoloSimular         BIT = 0; -- 1 = hace todo y al final lo deshace (ensayo)
DECLARE @TengoRespaldo       BIT = 0; -- 1 = ya tienes respaldo aunque el servidor no lo registre
DECLARE @PermitirBorrarDatos BIT = 0; -- 1 = aceptas perder datos de grupos viejos de personas
-- ----------------------------------------------------------------------------

DECLARE @msg NVARCHAR(2000), @sql NVARCHAR(MAX), @n INT;

BEGIN TRY
    -- ============================================================ COMPROBAR ==
    IF OBJECT_ID(N'SaludULV.Users', N'U') IS NULL OR OBJECT_ID(N'SaludULV.Members', N'U') IS NULL
       OR OBJECT_ID(N'SaludULV.MemberType', N'U') IS NULL OR OBJECT_ID(N'SaludULV.Roles', N'U') IS NULL
       OR OBJECT_ID(N'SaludULV.UserRoles', N'U') IS NULL
        THROW 50000, N'Esta no es la base de Salud ULV (faltan sus tablas base). Revisa qué base está seleccionada.', 1;

    IF COL_LENGTH(N'SaludULV.Members', N'TypeID') IS NULL OR COL_LENGTH(N'SaludULV.Members', N'Gender') IS NULL
       OR COL_LENGTH(N'SaludULV.Members', N'DateOfBirth') IS NULL OR COL_LENGTH(N'SaludULV.Members', N'Age') IS NULL
        THROW 50000, N'SaludULV.Members no tiene las columnas esperadas. Ejecuta 00_revision_previa.sql.', 1;

    IF OBJECT_ID(N'SaludULV.Groups', N'U') IS NOT NULL
       AND (COL_LENGTH(N'SaludULV.Groups', N'ParentGroupID') IS NULL
            OR COL_LENGTH(N'SaludULV.Groups', N'IsJoinable') IS NULL
            OR COL_LENGTH(N'SaludULV.Groups', N'LevelName') IS NULL)
        THROW 50000, N'Ya existe SaludULV.Groups con otra estructura. No se cambió nada.', 1;

    IF @TengoRespaldo = 0 AND @SoloSimular = 0
    BEGIN
        DECLARE @backup DATETIME = NULL;
        BEGIN TRY
            EXEC sp_executesql N'SELECT @d = MAX(backup_finish_date) FROM msdb.dbo.backupset
                                 WHERE database_name = DB_NAME() AND type = ''D''',
                N'@d DATETIME OUTPUT', @d = @backup OUTPUT;
        END TRY
        BEGIN CATCH
            SET @backup = NULL;
        END CATCH
        IF @backup IS NULL OR @backup < DATEADD(HOUR, -24, GETDATE())
            THROW 50000, N'No hay un respaldo de las últimas 24 horas. Ejecuta 01_respaldo.sql (o pon @TengoRespaldo = 1 si lo hiciste de otra forma).', 1;
    END

    DECLARE @old TABLE (Orden INT, Tabla SYSNAME);
    INSERT INTO @old VALUES (1, N'Areas'), (2, N'Departments'), (3, N'Vicerectory'), (4, N'Rectory'),
        (5, N'AcademicGroups'), (6, N'MemberGroups'), (7, N'GroupCategories'),
        (8, N'Students'), (9, N'AcademicSemesters');

    SELECT @n = ISNULL(SUM(p.rows), 0) FROM sys.partitions p
    WHERE p.index_id IN (0, 1)
      AND p.object_id IN (OBJECT_ID(N'SaludULV.MemberGroups'), OBJECT_ID(N'SaludULV.Students'));
    IF @n > 0 AND @PermitirBorrarDatos = 0
        THROW 50000, N'MemberGroups o Students tienen datos de personas. Revísalos y, si aceptas borrarlos, pon @PermitirBorrarDatos = 1.', 1;

    BEGIN TRANSACTION;

    -- ============================================================ CATÁLOGOS ==
    INSERT INTO SaludULV.Roles (Name)
    SELECT v.n FROM (VALUES (N'Admin'), (N'Member')) v(n)
    WHERE NOT EXISTS (SELECT 1 FROM SaludULV.Roles r WHERE r.Name = v.n);

    INSERT INTO SaludULV.MemberType (Name)
    SELECT v.n FROM (VALUES (N'Employee'), (N'Student')) v(n)
    WHERE NOT EXISTS (SELECT 1 FROM SaludULV.MemberType t WHERE t.Name = v.n);

    -- ============================================== 1) COLUMNAS DE USUARIOS ==
    -- Solo amplía; conserva la colación y si acepta NULL.
    SET @sql = N'';
    SELECT @sql += N'ALTER TABLE SaludULV.Users ALTER COLUMN ' + QUOTENAME(c.name)
           + N' NVARCHAR(' + CAST(w.Largo AS NVARCHAR(10)) + N') COLLATE ' + c.collation_name
           + CASE WHEN c.is_nullable = 1 THEN N' NULL; ' ELSE N' NOT NULL; ' END
    FROM (VALUES (N'Firstname', 50), (N'Surname', 80), (N'Lastname', 80), (N'Email', 254)) w(Columna, Largo)
    INNER JOIN sys.columns c ON c.object_id = OBJECT_ID(N'SaludULV.Users') AND c.name = w.Columna
    WHERE c.max_length <> -1 AND c.max_length / 2 < w.Largo;
    EXEC (@sql);

    -- ===================================================== ANTROPOMÉTRICOS ==
    IF OBJECT_ID(N'SaludULV.Anthropometrics', N'U') IS NULL
        CREATE TABLE SaludULV.Anthropometrics (
            AnthropometricID  UNIQUEIDENTIFIER PRIMARY KEY,
            UserUUID          UNIQUEIDENTIFIER NOT NULL,
            Height            DECIMAL (5, 2)   NOT NULL,
            Weight            DECIMAL (5, 2)   NOT NULL,
            SMM               DECIMAL (5, 2)   NOT NULL,
            FatMass           DECIMAL (5, 2)   NOT NULL,
            BodyFatPercentage DECIMAL (5, 2)   NOT NULL,
            BMI               DECIMAL (5, 2)   NOT NULL,
            WHR               DECIMAL (5, 2)   NOT NULL,
            RegisteredAt      DATETIME         NOT NULL,
            FOREIGN KEY (UserUUID) REFERENCES SaludULV.Users (UserUUID)
        );

    -- ======================================================= 2) GRUPOS ULV ==
    IF OBJECT_ID(N'SaludULV.Groups', N'U') IS NULL
    BEGIN
        -- Un GroupID anterior apunta a las tablas viejas: se guarda y se limpia.
        IF COL_LENGTH(N'SaludULV.Members', N'GroupID') IS NOT NULL
        BEGIN
            EXEC sp_executesql N'SELECT @c = COUNT(*) FROM SaludULV.Members WHERE GroupID IS NOT NULL',
                N'@c INT OUTPUT', @c = @n OUTPUT;
            IF @n > 0
            BEGIN
                IF @PermitirBorrarDatos = 0
                    THROW 50000, N'Hay personas con un grupo del esquema viejo. Si aceptas que vuelvan a elegirlo, pon @PermitirBorrarDatos = 1 (se guarda una copia).', 1;

                IF OBJECT_ID(N'SaludULV.Migracion_GruposAnteriores', N'U') IS NULL
                    CREATE TABLE SaludULV.Migracion_GruposAnteriores (
                        UserUUID UNIQUEIDENTIFIER NOT NULL,
                        GroupIDAnterior INT NOT NULL,
                        TypeID SMALLINT NULL,
                        GuardadoEn DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
                    );
                EXEC (N'INSERT INTO SaludULV.Migracion_GruposAnteriores (UserUUID, GroupIDAnterior, TypeID)
                        SELECT UserUUID, GroupID, TypeID FROM SaludULV.Members WHERE GroupID IS NOT NULL;
                        UPDATE SaludULV.Members SET GroupID = NULL WHERE GroupID IS NOT NULL;');
                PRINT N'Se guardaron los grupos anteriores en SaludULV.Migracion_GruposAnteriores: ' + CAST(@n AS NVARCHAR(10));
            END
        END

        CREATE TABLE SaludULV.Groups (
            GroupID       INT IDENTITY (1, 1) NOT NULL,
            ParentGroupID INT            NULL,     -- NULL = raíz del árbol
            TypeID        SMALLINT       NOT NULL, -- SaludULV.MemberType
            Name          NVARCHAR (150) NOT NULL,
            Description   NVARCHAR (500) NULL,
            LevelName     NVARCHAR (30)  NOT NULL,
            IsJoinable    BIT            NOT NULL CONSTRAINT DF_Groups_IsJoinable DEFAULT 1,
            IsActive      BIT            NOT NULL CONSTRAINT DF_Groups_IsActive DEFAULT 1,
            CreatedAt     DATETIME2      NOT NULL CONSTRAINT DF_Groups_CreatedAt DEFAULT SYSUTCDATETIME(),
            CONSTRAINT PK_Groups PRIMARY KEY (GroupID),
            CONSTRAINT UQ_Groups_IdType UNIQUE (GroupID, TypeID),
            CONSTRAINT UQ_Groups_Sibling UNIQUE (ParentGroupID, TypeID, Name),
            CONSTRAINT FK_Groups_MemberType FOREIGN KEY (TypeID) REFERENCES SaludULV.MemberType (TypeID),
            CONSTRAINT CK_Groups_NotOwnParent CHECK (ParentGroupID IS NULL OR ParentGroupID <> GroupID)
        );
    END

    -- El padre puede ser de otro tipo (las escuelas cuelgan de un área de empleados).
    IF (SELECT COUNT(*) FROM sys.foreign_key_columns
        WHERE constraint_object_id = OBJECT_ID(N'SaludULV.FK_Groups_Parent', N'F')) > 1
        ALTER TABLE SaludULV.Groups DROP CONSTRAINT FK_Groups_Parent;

    IF OBJECT_ID(N'SaludULV.FK_Groups_Parent', N'F') IS NULL
        ALTER TABLE SaludULV.Groups ADD CONSTRAINT FK_Groups_Parent
            FOREIGN KEY (ParentGroupID) REFERENCES SaludULV.Groups (GroupID);

    -- =================================================== GRUPOS DE ACTIVIDAD ==
    IF OBJECT_ID(N'SaludULV.ActivityGroups', N'U') IS NULL
        CREATE TABLE SaludULV.ActivityGroups (
            ActivityGroupID INT IDENTITY (1, 1) NOT NULL,
            Name            NVARCHAR (150) NOT NULL,
            Description     NVARCHAR (500) NULL,
            ActivityType    NVARCHAR (10)  NOT NULL,
            IsActive        BIT            NOT NULL CONSTRAINT DF_ActivityGroups_IsActive DEFAULT 1,
            CreatedAt       DATETIME2      NOT NULL CONSTRAINT DF_ActivityGroups_CreatedAt DEFAULT SYSUTCDATETIME(),
            CONSTRAINT PK_ActivityGroups PRIMARY KEY (ActivityGroupID),
            CONSTRAINT UQ_ActivityGroups_Name UNIQUE (Name),
            CONSTRAINT CK_ActivityGroups_Type CHECK (ActivityType IN (N'walk', N'running', N'cycling'))
        );

    -- ============================================================= MEMBERS ==
    IF COL_LENGTH(N'SaludULV.Members', N'GroupID') IS NULL
        ALTER TABLE SaludULV.Members ADD GroupID INT NULL;
    IF COL_LENGTH(N'SaludULV.Members', N'ActivityGroupID') IS NULL
        ALTER TABLE SaludULV.Members ADD ActivityGroupID INT NULL;
    IF COL_LENGTH(N'SaludULV.Members', N'GroupSince') IS NULL
        ALTER TABLE SaludULV.Members ADD GroupSince DATETIMEOFFSET(3) NULL;
    IF COL_LENGTH(N'SaludULV.Members', N'ActivityGroupSince') IS NULL
        ALTER TABLE SaludULV.Members ADD ActivityGroupSince DATETIMEOFFSET(3) NULL;

    -- Llaves viejas de Members hacia las tablas que se van a borrar.
    SET @sql = N'';
    SELECT @sql += N'ALTER TABLE SaludULV.Members DROP CONSTRAINT ' + QUOTENAME(f.name) + N'; '
    FROM sys.foreign_keys f
    WHERE f.parent_object_id = OBJECT_ID(N'SaludULV.Members')
      AND OBJECT_SCHEMA_NAME(f.referenced_object_id) = N'SaludULV'
      AND OBJECT_NAME(f.referenced_object_id) IN (SELECT Tabla FROM @old);
    EXEC (@sql);

    -- EXEC: las columnas recién agregadas aún no existen al compilar este lote.
    IF OBJECT_ID(N'SaludULV.CK_Members_GroupNeedsType', N'C') IS NULL
        EXEC (N'ALTER TABLE SaludULV.Members ADD CONSTRAINT CK_Members_GroupNeedsType
                CHECK (GroupID IS NULL OR TypeID IS NOT NULL);');
    IF OBJECT_ID(N'SaludULV.FK_Members_Groups', N'F') IS NULL
        EXEC (N'ALTER TABLE SaludULV.Members ADD CONSTRAINT FK_Members_Groups
                FOREIGN KEY (GroupID, TypeID) REFERENCES SaludULV.Groups (GroupID, TypeID);');
    IF OBJECT_ID(N'SaludULV.FK_Members_ActivityGroups', N'F') IS NULL
        EXEC (N'ALTER TABLE SaludULV.Members ADD CONSTRAINT FK_Members_ActivityGroups
                FOREIGN KEY (ActivityGroupID) REFERENCES SaludULV.ActivityGroups (ActivityGroupID);');

    -- ========================================================= ACTIVIDADES ==
    IF OBJECT_ID(N'SaludULV.WalkActivities', N'U') IS NULL
    BEGIN
        CREATE TABLE SaludULV.WalkActivities (
            ActivityID     UNIQUEIDENTIFIER  NOT NULL,
            UserUUID       UNIQUEIDENTIFIER  NOT NULL,
            RegisteredAt   DATETIMEOFFSET(3) NOT NULL,
            DurationMs     BIGINT            NOT NULL,
            CaloriesBurned DECIMAL (10, 2)   NOT NULL,
            Distance       DECIMAL (12, 3)   NOT NULL,
            AvgPace        DECIMAL (12, 3)   NOT NULL,
            ElevationGain  DECIMAL (12, 3)   NOT NULL,
            AvgCadence     DECIMAL (12, 3)   NOT NULL,
            HeartRate      DECIMAL (8, 2)    NULL,
            Steps          INT               NOT NULL,
            AvgSteps       DECIMAL (12, 3)   NOT NULL,
            RecordingMode  NVARCHAR (10)     NOT NULL,
            ReceivedAt     DATETIME2         NOT NULL CONSTRAINT DF_WalkActivities_ReceivedAt DEFAULT SYSUTCDATETIME(),
            CONSTRAINT PK_WalkActivities PRIMARY KEY (ActivityID),
            CONSTRAINT FK_WalkActivities_Users FOREIGN KEY (UserUUID)
                REFERENCES SaludULV.Users (UserUUID) ON DELETE CASCADE,
            CONSTRAINT CK_WalkActivities_Values CHECK (DurationMs >= 0 AND Distance >= 0 AND Steps >= 0),
            CONSTRAINT CK_WalkActivities_Mode CHECK (RecordingMode IN (N'manual', N'automatic'))
        );
        CREATE INDEX IX_WalkActivities_User ON SaludULV.WalkActivities (UserUUID, RegisteredAt) INCLUDE (Distance, Steps);
    END

    IF OBJECT_ID(N'SaludULV.RunningActivities', N'U') IS NULL
    BEGIN
        CREATE TABLE SaludULV.RunningActivities (
            ActivityID     UNIQUEIDENTIFIER  NOT NULL,
            UserUUID       UNIQUEIDENTIFIER  NOT NULL,
            RegisteredAt   DATETIMEOFFSET(3) NOT NULL,
            DurationMs     BIGINT            NOT NULL,
            CaloriesBurned DECIMAL (10, 2)   NOT NULL,
            Distance       DECIMAL (12, 3)   NOT NULL,
            AvgPace        DECIMAL (12, 3)   NOT NULL,
            ElevationGain  DECIMAL (12, 3)   NOT NULL,
            AvgCadence     DECIMAL (12, 3)   NOT NULL,
            HeartRate      DECIMAL (8, 2)    NULL,
            Speed          DECIMAL (10, 3)   NOT NULL,
            AvgSpeed       DECIMAL (10, 3)   NOT NULL,
            ReceivedAt     DATETIME2         NOT NULL CONSTRAINT DF_RunningActivities_ReceivedAt DEFAULT SYSUTCDATETIME(),
            CONSTRAINT PK_RunningActivities PRIMARY KEY (ActivityID),
            CONSTRAINT FK_RunningActivities_Users FOREIGN KEY (UserUUID)
                REFERENCES SaludULV.Users (UserUUID) ON DELETE CASCADE,
            CONSTRAINT CK_RunningActivities_Values CHECK (DurationMs >= 0 AND Distance >= 0)
        );
        CREATE INDEX IX_RunningActivities_User ON SaludULV.RunningActivities (UserUUID, RegisteredAt) INCLUDE (Distance);
    END

    IF OBJECT_ID(N'SaludULV.CyclingActivities', N'U') IS NULL
    BEGIN
        CREATE TABLE SaludULV.CyclingActivities (
            ActivityID       UNIQUEIDENTIFIER  NOT NULL,
            UserUUID         UNIQUEIDENTIFIER  NOT NULL,
            RegisteredAt     DATETIMEOFFSET(3) NOT NULL,
            DurationMs       BIGINT            NOT NULL,
            CaloriesBurned   DECIMAL (10, 2)   NOT NULL,
            Distance         DECIMAL (12, 3)   NOT NULL,
            AvgPace          DECIMAL (12, 3)   NOT NULL,
            ElevationGain    DECIMAL (12, 3)   NOT NULL,
            AvgCadence       DECIMAL (12, 3)   NOT NULL,
            HeartRate        DECIMAL (8, 2)    NULL,
            Speed            DECIMAL (10, 3)   NOT NULL,
            AvgSpeed         DECIMAL (10, 3)   NOT NULL,
            AvgElevationGain DECIMAL (12, 3)   NOT NULL,
            ReceivedAt       DATETIME2         NOT NULL CONSTRAINT DF_CyclingActivities_ReceivedAt DEFAULT SYSUTCDATETIME(),
            CONSTRAINT PK_CyclingActivities PRIMARY KEY (ActivityID),
            CONSTRAINT FK_CyclingActivities_Users FOREIGN KEY (UserUUID)
                REFERENCES SaludULV.Users (UserUUID) ON DELETE CASCADE,
            CONSTRAINT CK_CyclingActivities_Values CHECK (DurationMs >= 0 AND Distance >= 0)
        );
        CREATE INDEX IX_CyclingActivities_User ON SaludULV.CyclingActivities (UserUUID, RegisteredAt) INCLUDE (Distance);
    END

    -- ==================================================== IMÁGENES DE GRUPO ==
    IF OBJECT_ID(N'SaludULV.GroupImages', N'U') IS NULL
    BEGIN
        CREATE TABLE SaludULV.GroupImages (
            ImageID         INT IDENTITY (1, 1) NOT NULL,
            GroupID         INT NULL,
            ActivityGroupID INT NULL,
            Image           VARBINARY (MAX) NOT NULL,
            Version         CHAR (16)       NOT NULL,
            UpdatedAt       DATETIME2       NOT NULL CONSTRAINT DF_GroupImages_UpdatedAt DEFAULT SYSUTCDATETIME(),
            CONSTRAINT PK_GroupImages PRIMARY KEY (ImageID),
            CONSTRAINT FK_GroupImages_Group FOREIGN KEY (GroupID)
                REFERENCES SaludULV.Groups (GroupID) ON DELETE CASCADE,
            CONSTRAINT FK_GroupImages_ActivityGroup FOREIGN KEY (ActivityGroupID)
                REFERENCES SaludULV.ActivityGroups (ActivityGroupID) ON DELETE CASCADE,
            CONSTRAINT CK_GroupImages_OneOwner CHECK (
                (GroupID IS NULL AND ActivityGroupID IS NOT NULL) OR
                (GroupID IS NOT NULL AND ActivityGroupID IS NULL))
        );
        CREATE UNIQUE INDEX UX_GroupImages_Group
            ON SaludULV.GroupImages (GroupID) WHERE GroupID IS NOT NULL;
        CREATE UNIQUE INDEX UX_GroupImages_ActivityGroup
            ON SaludULV.GroupImages (ActivityGroupID) WHERE ActivityGroupID IS NOT NULL;
    END

    -- ============================================= BITÁCORA DE ADMINISTRADOR ==
    IF OBJECT_ID(N'SaludULV.AdminRoleChanges', N'U') IS NULL
        CREATE TABLE SaludULV.AdminRoleChanges (
            ChangeID   INT IDENTITY (1, 1) PRIMARY KEY,
            ActorUUID  UNIQUEIDENTIFIER NOT NULL,
            ActorCode  NVARCHAR (10)    NOT NULL,
            TargetUUID UNIQUEIDENTIFIER NOT NULL,
            TargetCode NVARCHAR (10)    NOT NULL,
            Action     NVARCHAR (10)    NOT NULL CHECK (Action IN (N'grant', N'revoke')),
            ChangedAt  DATETIME2        NOT NULL DEFAULT SYSUTCDATETIME()
        );

    -- ============================================ 3) BORRAR TABLAS VIEJAS ==
    IF EXISTS (SELECT 1 FROM sys.foreign_keys f
               WHERE OBJECT_SCHEMA_NAME(f.referenced_object_id) = N'SaludULV'
                 AND OBJECT_NAME(f.referenced_object_id) IN (SELECT Tabla FROM @old)
                 AND OBJECT_NAME(f.parent_object_id) NOT IN (SELECT Tabla FROM @old))
       OR EXISTS (SELECT 1 FROM sys.sql_expression_dependencies d
                  WHERE d.referenced_schema_name = N'SaludULV'
                    AND d.referenced_entity_name IN (SELECT Tabla FROM @old)
                    AND OBJECT_NAME(d.referencing_id) NOT IN (SELECT Tabla FROM @old))
        THROW 50000, N'Algo fuera de las tablas viejas depende de ellas. Ejecuta 00_revision_previa.sql para ver qué es.', 1;

    -- Primero las llaves entre ellas, después las tablas.
    SET @sql = N'';
    SELECT @sql += N'ALTER TABLE SaludULV.' + QUOTENAME(OBJECT_NAME(f.parent_object_id))
                 + N' DROP CONSTRAINT ' + QUOTENAME(f.name) + N'; '
    FROM sys.foreign_keys f
    WHERE OBJECT_SCHEMA_NAME(f.parent_object_id) = N'SaludULV'
      AND OBJECT_NAME(f.parent_object_id) IN (SELECT Tabla FROM @old);
    EXEC (@sql);

    SET @sql = N'';
    SELECT @sql += N'DROP TABLE SaludULV.' + QUOTENAME(Tabla) + N'; '
    FROM @old
    WHERE OBJECT_ID(N'SaludULV.' + Tabla, N'U') IS NOT NULL
    ORDER BY Orden;
    EXEC (@sql);

    -- ============================================================== FINAL ==
    IF @SoloSimular = 1
    BEGIN
        ROLLBACK TRANSACTION;
        PRINT N'ENSAYO correcto: todo se pudo hacer y se deshizo. Pon @SoloSimular = 0 para aplicarlo.';
    END
    ELSE
    BEGIN
        COMMIT TRANSACTION;
        PRINT N'MIGRACIÓN APLICADA. Sigue con 03_grupos.sql.';
    END
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    SET @msg = N'NO SE APLICÓ NADA. Línea ' + CAST(ERROR_LINE() AS NVARCHAR(10)) + N': ' + ERROR_MESSAGE();
    THROW 50000, @msg, 1;
END CATCH
