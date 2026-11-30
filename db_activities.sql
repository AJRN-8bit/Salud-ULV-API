-- ============================================================================
-- UC-402 · Actividades individuales (una tabla por tipo)
--
-- Reemplaza la sumatoria semanal: la app envía cada actividad y las sumas se
-- calculan al consultar.
--
-- ATENCIÓN: BORRA las tablas *WeeklySummaries y sus datos. Respalda antes de
-- ejecutarlo en producción. Lo demás es aditivo y se puede repetir.
--   sqlcmd -S localhost -d SaludULV_Test -f 65001 -I -i db_activities.sql
-- Requiere db_script.sql y db_groups.sql.
--
-- Unidades de la app: duración en ms, distancia y elevación en metros, ritmo en
-- min/km, velocidad en m/s. RegisteredAt conserva la hora local del teléfono y
-- su desfase: la fecha local decide la semana y el mes.
-- ============================================================================

DROP TABLE IF EXISTS SaludULV.WalkWeeklySummaries;
DROP TABLE IF EXISTS SaludULV.RunningWeeklySummaries;
DROP TABLE IF EXISTS SaludULV.CyclingWeeklySummaries;
GO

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
GO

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
GO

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
GO

-- Desde cuándo está cada persona en sus grupos: las sumas del grupo solo
-- cuentan lo hecho a partir de ahí (NULL = todo). El historial no se borra.
IF COL_LENGTH(N'SaludULV.Members', N'GroupSince') IS NULL
    ALTER TABLE SaludULV.Members ADD GroupSince DATETIMEOFFSET(3) NULL;
IF COL_LENGTH(N'SaludULV.Members', N'ActivityGroupSince') IS NULL
    ALTER TABLE SaludULV.Members ADD ActivityGroupSince DATETIMEOFFSET(3) NULL;
GO


SELECT * FROM  SaludULV.WalkActivities

SELECT * FROM SaludULV.Anthropometrics
SELECT * FROM SaludULV.Members