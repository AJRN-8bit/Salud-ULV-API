-- ============================================================================
-- UC-401 · DATOS DE PRUEBA para el ranking de los grupos (solo bases de prueba)
--
-- Crea 8 estudiantes ficticios (matrícula DEMO01..DEMO08) en el grupo ULV y en
-- los grupos de actividad, con actividades de la semana y el mes en curso. DEMO08
-- no envía registros. No pueden iniciar sesión. Se puede ejecutar de nuevo (por
-- ejemplo otra semana): borra solo sus usuarios DEMO y los vuelve a crear.
--
--   sqlcmd -S localhost -d SaludULV_Test -f 65001 -I -i db_groups_testData.sql
--
-- Para quitarlos:
--   DELETE FROM SaludULV.Users WHERE Email LIKE N'demo0_@example.test';
-- ============================================================================

SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() NOT LIKE N'%Test%'
    THROW 50000, 'db_groups_testData.sql solo se ejecuta en una base de prueba', 1;

BEGIN TRANSACTION;

-- Miembros y sumatorias se borran en cascada.
DELETE FROM SaludULV.Users WHERE Email LIKE N'demo0_@example.test';

DECLARE @student SMALLINT = (SELECT TypeID FROM SaludULV.MemberType WHERE Name = N'Student');
DECLARE @member INT = (SELECT RoleID FROM SaludULV.Roles WHERE Name = N'Member');
DECLARE @school INT = (SELECT GroupID FROM SaludULV.Groups
                       WHERE TypeID = @student
                         AND Name = N'Escuela de Ingeniería en Desarrollo de Software');

-- Hoy en la universidad, y el lunes de la semana en curso (1900-01-01 fue lunes).
DECLARE @today DATE = CAST(SYSDATETIMEOFFSET() AT TIME ZONE 'Central Standard Time (Mexico)' AS DATE);
DECLARE @monday DATE = DATEADD(DAY, -(DATEDIFF(DAY, '19000101', @today) % 7), @today);

DECLARE @demo TABLE (
    UserUUID UNIQUEIDENTIFIER, Code NVARCHAR(10), Firstname NVARCHAR(15),
    Activity NVARCHAR(10), Meters DECIMAL(12, 3));

INSERT INTO @demo VALUES
    (NEWID(), N'DEMO01', N'Ana',     N'walk',    8200),
    (NEWID(), N'DEMO02', N'Bruno',   N'walk',    21500),
    (NEWID(), N'DEMO03', N'Carla',   N'walk',    3400),
    (NEWID(), N'DEMO04', N'Diego',   N'walk',    14800),
    (NEWID(), N'DEMO05', N'Elena',   N'running', 32000),
    (NEWID(), N'DEMO06', N'Fabián',  N'running', 11000),
    (NEWID(), N'DEMO07', N'Gabriela', N'cycling', 47000),
    (NEWID(), N'DEMO08', N'Hugo',    N'walk',    NULL);

INSERT INTO SaludULV.Users
    (UserUUID, UserCode, Firstname, Surname, Lastname, Email, PasswordHash, CreatedAt)
SELECT UserUUID, Code, Firstname, N'Prueba', N'',
       LOWER(Code) + N'@example.test', N'sin-contrasena', SYSUTCDATETIME()
FROM @demo;

INSERT INTO SaludULV.UserRoles (UserUUID, RoleID)
SELECT UserUUID, @member FROM @demo;

INSERT INTO SaludULV.Members (UserUUID, TypeID, GroupID, ActivityGroupID)
SELECT d.UserUUID, @student, @school, a.ActivityGroupID
FROM @demo d
INNER JOIN SaludULV.ActivityGroups a ON a.ActivityType = d.Activity;

-- Cada quien reparte sus metros en varios días: la mitad hoy, un cuarto el lunes
-- de esta semana y otro cuarto hace 10 días (cuenta en el mes si cae en él).
DECLARE @plan TABLE (Day DATE, Share DECIMAL (4, 2));
INSERT INTO @plan VALUES (@today, 0.50), (@monday, 0.25), (DATEADD(DAY, -10, @today), 0.25);

DECLARE @done TABLE (UserUUID UNIQUEIDENTIFIER, Activity NVARCHAR(10), At DATETIMEOFFSET(3), Meters DECIMAL (12, 3));
INSERT INTO @done
SELECT d.UserUUID, d.Activity,
       CAST(CAST(p.Day AS DATETIME2) AS DATETIME2) AT TIME ZONE 'Central Standard Time (Mexico)',
       d.Meters * p.Share
FROM @demo d CROSS JOIN @plan p
WHERE d.Meters IS NOT NULL;

INSERT INTO SaludULV.WalkActivities
    (ActivityID, UserUUID, RegisteredAt, DurationMs, CaloriesBurned, Distance,
     AvgPace, ElevationGain, AvgCadence, Steps, AvgSteps, RecordingMode)
SELECT NEWID(), UserUUID, At, Meters * 600, Meters * 0.05, Meters, 10, 0, 100,
       CAST(Meters * 1.31 AS INT), Meters * 1.31, N'manual'
FROM @done WHERE Activity = N'walk';

INSERT INTO SaludULV.RunningActivities
    (ActivityID, UserUUID, RegisteredAt, DurationMs, CaloriesBurned, Distance,
     AvgPace, ElevationGain, AvgCadence, Speed, AvgSpeed)
SELECT NEWID(), UserUUID, At, Meters * 360, Meters * 0.07, Meters, 6, 0, 165, 4, 2.8
FROM @done WHERE Activity = N'running';

INSERT INTO SaludULV.CyclingActivities
    (ActivityID, UserUUID, RegisteredAt, DurationMs, CaloriesBurned, Distance,
     AvgPace, ElevationGain, AvgCadence, Speed, AvgSpeed, AvgElevationGain)
SELECT NEWID(), UserUUID, At, Meters * 180, Meters * 0.03, Meters, 3, 0, 80, 9, 5.5, 0
FROM @done WHERE Activity = N'cycling';

COMMIT TRANSACTION;
