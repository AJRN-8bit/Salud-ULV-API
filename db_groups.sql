-- ============================================================================
-- UC-401 · Grupos (archivo nuevo)
--
-- Los grupos que carga este script fueron REEMPLAZADOS por los del organigrama:
-- ejecuta después db_groups_orgchart.sql (después de db_activities.sql). Ese
-- script también quita la regla de que un grupo sea del mismo tipo que su padre
-- y permite unirse desde el nivel de dirección hacia abajo.
--
-- Cada persona puede estar en DOS grupos:
--
--   1) Su grupo de ULV (SaludULV.Groups, columna Members.GroupID). Es un árbol:
--      cada grupo apunta a su padre con ParentGroupID (NULL = raíz). Agregar un
--      nivel (facultad, área) es insertar filas; no cambia la tabla ni el
--      código. No se puede cambiar desde la app.
--
--        Empleados:   Rectoría > Vicerrectoría > Departamento > (Área)
--        Estudiantes: (Facultad) > Escuela
--
--   2) Un grupo de actividad (SaludULV.ActivityGroups, columna
--      Members.ActivityGroupID): Running, Caminata o Ciclismo, mezclando
--      estudiantes y empleados. Se puede salir y cambiar desde la app.
--
-- Migración ADITIVA: crea tablas nuevas, agrega Members.ActivityGroupID y las
-- restricciones, y carga los datos iniciales. No modifica ni borra datos. Se
-- puede ejecutar más de una vez (cada cosa se crea solo si no existe y los
-- datos solo se cargan en tablas vacías, así no deshace cambios hechos a mano).
--
-- Requiere db_script.sql (SaludULV.Members y SaludULV.MemberType). Para las
-- cifras de actividad de cada grupo requiere db_weeklyActivitySummaries.sql.
--   sqlcmd -S localhost -d SaludULV_Test -f 65001 -i db_groups.sql
--   (-f 65001 = el archivo es UTF-8; sin eso los acentos se guardan mal)
--
-- Corregir a mano un grupo de ULV mal elegido:
--   UPDATE SaludULV.Members SET GroupID = NULL WHERE UserUUID = '...';
-- ============================================================================

IF OBJECT_ID(N'SaludULV.Groups', N'U') IS NULL
BEGIN
    CREATE TABLE SaludULV.Groups (
        GroupID       INT IDENTITY (1, 1) NOT NULL,
        ParentGroupID INT            NULL,     -- NULL = raíz del árbol
        TypeID        SMALLINT       NOT NULL, -- SaludULV.MemberType
        Name          NVARCHAR (150) NOT NULL,
        Description   NVARCHAR (500) NULL,
        LevelName     NVARCHAR (30)  NOT NULL, -- Vicerrectoría, Departamento, Escuela...
        -- 0 = solo agrupa a otros, nadie puede unirse a él. Solo se entra al
        -- nivel más bajo (regla que además debe aplicar la API).
        IsJoinable    BIT            NOT NULL CONSTRAINT DF_Groups_IsJoinable DEFAULT 1,
        IsActive      BIT            NOT NULL CONSTRAINT DF_Groups_IsActive DEFAULT 1,
        CreatedAt     DATETIME2      NOT NULL CONSTRAINT DF_Groups_CreatedAt DEFAULT SYSUTCDATETIME(),

        CONSTRAINT PK_Groups PRIMARY KEY (GroupID),
        -- Permite exigir con claves foráneas que el tipo coincida.
        CONSTRAINT UQ_Groups_IdType UNIQUE (GroupID, TypeID),
        CONSTRAINT UQ_Groups_Sibling UNIQUE (ParentGroupID, TypeID, Name),
        CONSTRAINT FK_Groups_MemberType FOREIGN KEY (TypeID)
            REFERENCES SaludULV.MemberType (TypeID),
        -- El hijo tiene siempre el mismo tipo de miembro que su padre.
        CONSTRAINT FK_Groups_Parent FOREIGN KEY (ParentGroupID, TypeID)
            REFERENCES SaludULV.Groups (GroupID, TypeID),
        CONSTRAINT CK_Groups_NotOwnParent
            CHECK (ParentGroupID IS NULL OR ParentGroupID <> GroupID)
    );
END
GO

-- ====================
--  Datos iniciales (los nombres salen de db_dataInsertion.sql)
-- ====================
IF NOT EXISTS (SELECT 1 FROM SaludULV.Groups)
BEGIN
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;

    DECLARE @employee SMALLINT = (SELECT TypeID FROM SaludULV.MemberType WHERE Name = N'Employee');
    DECLARE @student  SMALLINT = (SELECT TypeID FROM SaludULV.MemberType WHERE Name = N'Student');
    DECLARE @rectory INT, @academic INT, @studentAffairs INT, @administrative INT;

    INSERT INTO SaludULV.Groups (ParentGroupID, TypeID, Name, LevelName, IsJoinable)
    VALUES (NULL, @employee, N'Rectoría', N'Rectoría', 0);
    SET @rectory = SCOPE_IDENTITY();

    INSERT INTO SaludULV.Groups (ParentGroupID, TypeID, Name, LevelName, IsJoinable)
    VALUES (@rectory, @employee, N'Vicerrectoría Académica', N'Vicerrectoría', 0);
    SET @academic = SCOPE_IDENTITY();

    INSERT INTO SaludULV.Groups (ParentGroupID, TypeID, Name, LevelName, IsJoinable)
    VALUES (@rectory, @employee, N'Vicerrectoría Estudiantil', N'Vicerrectoría', 0);
    SET @studentAffairs = SCOPE_IDENTITY();

    INSERT INTO SaludULV.Groups (ParentGroupID, TypeID, Name, LevelName, IsJoinable)
    VALUES (@rectory, @employee, N'Vicerrectoría Administrativa y Financiera', N'Vicerrectoría', 0);
    SET @administrative = SCOPE_IDENTITY();

    INSERT INTO SaludULV.Groups (ParentGroupID, TypeID, Name, LevelName)
    VALUES
        (@academic, @employee, N'Secretaría Académica y Vinculación', N'Departamento'),
        (@academic, @employee, N'Dirección de Excelencia Académica', N'Departamento'),
        (@academic, @employee, N'Dirección de Investigación y Posgrado', N'Departamento'),
        (@academic, @employee, N'Gestoría y Servicios Escolares', N'Departamento'),
        (@academic, @employee, N'Biblioteca y Difusión Cultural', N'Departamento'),
        (@academic, @employee, N'Dirección Campus Virtual', N'Departamento'),

        (@studentAffairs, @employee, N'Coordinación Espiritual', N'Departamento'),
        (@studentAffairs, @employee, N'Coordinación de Bienestar Estudiantil', N'Departamento'),
        (@studentAffairs, @employee, N'Coordinación de Salud Institucional', N'Departamento'),
        (@studentAffairs, @employee, N'Coordinación del Centro LIDER', N'Departamento'),
        (@studentAffairs, @employee, N'Seguridad Institucional', N'Departamento'),

        (@administrative, @employee, N'Dirección de Gestión Integral del Talento Humano', N'Departamento'),
        (@administrative, @employee, N'Dirección Financiera', N'Departamento'),
        (@administrative, @employee, N'Dirección de Infraestructura', N'Departamento'),
        (@administrative, @employee, N'Dirección de Tecnología y Seguridad Informática', N'Departamento'),
        (@administrative, @employee, N'Gerencia de Industrias', N'Departamento'),
        (@administrative, @employee, N'Staff Administrativo y Financiero', N'Departamento');

    -- Estudiantes: las escuelas quedan como raíz hasta que se agreguen las
    -- facultades (ver db_groups_faculties_example.sql).
    INSERT INTO SaludULV.Groups (ParentGroupID, TypeID, Name, LevelName)
    VALUES
        (NULL, @student, N'Escuela de Enfermería', N'Escuela'),
        (NULL, @student, N'Escuela de Nutrición', N'Escuela'),
        (NULL, @student, N'Escuela de Psicología Clínica y de la Salud', N'Escuela'),
        (NULL, @student, N'Escuela de Ciencias de la Educación', N'Escuela'),
        (NULL, @student, N'Escuela de Ciencias Administrativas', N'Escuela'),
        (NULL, @student, N'Escuela de Ingeniería en Desarrollo de Software', N'Escuela'),
        (NULL, @student, N'Escuela de Teología', N'Escuela');

    COMMIT TRANSACTION;
END
GO

-- ====================
--  Pertenencia al grupo de ULV
-- ====================
-- Members.GroupID ya existía sin relación. Con estas dos reglas un miembro solo
-- puede apuntar a un grupo de SU tipo (empleado / estudiante). Si esta parte
-- fallara es que hay GroupID antiguos sin grupo:
--   SELECT UserUUID, GroupID, TypeID FROM SaludULV.Members WHERE GroupID IS NOT NULL;
IF OBJECT_ID(N'SaludULV.CK_Members_GroupNeedsType', N'C') IS NULL
    ALTER TABLE SaludULV.Members ADD CONSTRAINT CK_Members_GroupNeedsType
        CHECK (GroupID IS NULL OR TypeID IS NOT NULL);
GO

IF OBJECT_ID(N'SaludULV.FK_Members_Groups', N'F') IS NULL
    ALTER TABLE SaludULV.Members ADD CONSTRAINT FK_Members_Groups
        FOREIGN KEY (GroupID, TypeID) REFERENCES SaludULV.Groups (GroupID, TypeID);
GO

-- ====================
--  Grupos de actividad
-- ====================
IF OBJECT_ID(N'SaludULV.ActivityGroups', N'U') IS NULL
BEGIN
    CREATE TABLE SaludULV.ActivityGroups (
        ActivityGroupID INT IDENTITY (1, 1) NOT NULL,
        Name            NVARCHAR (150) NOT NULL,
        Description     NVARCHAR (500) NULL,
        -- Qué sumatoria semanal se muestra de cada integrante.
        ActivityType    NVARCHAR (10)  NOT NULL,
        IsActive        BIT            NOT NULL CONSTRAINT DF_ActivityGroups_IsActive DEFAULT 1,
        CreatedAt       DATETIME2      NOT NULL CONSTRAINT DF_ActivityGroups_CreatedAt DEFAULT SYSUTCDATETIME(),

        CONSTRAINT PK_ActivityGroups PRIMARY KEY (ActivityGroupID),
        CONSTRAINT UQ_ActivityGroups_Name UNIQUE (Name),
        CONSTRAINT CK_ActivityGroups_Type CHECK (ActivityType IN (N'walk', N'running', N'cycling'))
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM SaludULV.ActivityGroups)
    INSERT INTO SaludULV.ActivityGroups (Name, Description, ActivityType)
    VALUES
        (N'Running', N'Para quienes salen a correr.', N'running'),
        (N'Caminata', N'Para quienes caminan.', N'walk'),
        (N'Ciclismo', N'Para quienes andan en bicicleta.', N'cycling');
GO

IF COL_LENGTH(N'SaludULV.Members', N'ActivityGroupID') IS NULL
    ALTER TABLE SaludULV.Members ADD ActivityGroupID INT NULL;
GO

IF OBJECT_ID(N'SaludULV.FK_Members_ActivityGroups', N'F') IS NULL
    ALTER TABLE SaludULV.Members ADD CONSTRAINT FK_Members_ActivityGroups
        FOREIGN KEY (ActivityGroupID) REFERENCES SaludULV.ActivityGroups (ActivityGroupID);
GO
