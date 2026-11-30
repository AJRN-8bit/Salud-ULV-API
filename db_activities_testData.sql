-- ============================================================================
-- DATOS DE PRUEBA para el panel web "Ejercicios" (solo bases de prueba)
--
-- Crea actividades INVENTADAS de caminata, running y ciclismo de los últimos
-- 6 meses para 140 de las cuentas de relleno de db_users_testData.sql
-- (correo seed####@example.test). No toca actividades de otras cuentas.
--
--   * Frecuencia cardiaca inventada en cerca del 70 % (la app aún no la capta);
--     el resto queda vacío para ver "Sin dato".
--   * Igual que la app: en ciclismo la cadencia es 0 y en caminata el promedio
--     de pasos es la misma cifra que la cadencia.
--   * Unidades: duración en ms, distancia y elevación en metros, ritmo en
--     min/km, velocidad en m/s.
--
--   sqlcmd -S localhost -d SaludULV_Test -f 65001 -I -i db_activities_testData.sql
--
-- Se puede ejecutar de nuevo: borra solo sus actividades y crea otras. Sus
-- identificadores empiezan con FEEDFACE. Para quitarlas:
--   DELETE FROM SaludULV.WalkActivities    WHERE CONVERT(CHAR(36), ActivityID) LIKE 'FEEDFACE-%';
--   DELETE FROM SaludULV.RunningActivities WHERE CONVERT(CHAR(36), ActivityID) LIKE 'FEEDFACE-%';
--   DELETE FROM SaludULV.CyclingActivities WHERE CONVERT(CHAR(36), ActivityID) LIKE 'FEEDFACE-%';
-- (También se borran en cascada al quitar las cuentas de relleno.)
--
-- Estas actividades cuentan en los avances de los grupos de la base de prueba.
-- ============================================================================

SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() NOT LIKE N'%Test%'
    THROW 50000, 'db_activities_testData.sql solo se ejecuta en una base de prueba', 1;

BEGIN TRANSACTION;

DELETE FROM SaludULV.WalkActivities    WHERE CONVERT(CHAR(36), ActivityID) LIKE 'FEEDFACE-%';
DELETE FROM SaludULV.RunningActivities WHERE CONVERT(CHAR(36), ActivityID) LIKE 'FEEDFACE-%';
DELETE FROM SaludULV.CyclingActivities WHERE CONVERT(CHAR(36), ActivityID) LIKE 'FEEDFACE-%';

-- Personas que hacen ejercicio, con un peso y un "nivel" propios.
DECLARE @people TABLE (N INT, UserUUID UNIQUEIDENTIFIER, Weight FLOAT, Level FLOAT);

-- Primero se eligen 140 al azar y después se numeran del 1 al 140.
INSERT INTO @people
SELECT
    ROW_NUMBER() OVER (ORDER BY chosen.UserUUID), chosen.UserUUID,
    52 + (CHECKSUM(NEWID()) & 2147483647) % 40,
    0.85 + ((CHECKSUM(NEWID()) & 2147483647) % 31) / 100.0
FROM (
    SELECT TOP (140) u.UserUUID
    FROM SaludULV.Users u
    WHERE u.Email LIKE N'seed[0-9][0-9][0-9][0-9]@example.test'
    ORDER BY NEWID()
) chosen;

IF NOT EXISTS (SELECT 1 FROM @people)
    THROW 50001, 'No hay cuentas de relleno: ejecuta primero db_users_testData.sql', 1;

-- Cuántas actividades de cada tipo y sus rangos.
DECLARE @types TABLE (
    Kind CHAR(1), Total INT,
    MinMinutes INT, MaxMinutes INT,
    MinSpeed FLOAT, MaxSpeed FLOAT, Limit FLOAT,  -- m/s
    Met FLOAT, MinCadence INT, MaxCadence INT, MinHeart INT, MaxHeart INT);

INSERT INTO @types VALUES
    ('W', 700, 12, 75,  0.90, 1.70,  3.2, 3.5,  85, 125,  88, 125),
    ('R', 380, 15, 65,  2.20, 3.80,  8.5, 9.0, 150, 185, 132, 176),
    ('C', 260, 20, 110, 3.60, 7.20, 22.0, 7.0,   0,   0, 112, 162);

-- Los números al azar se guardan una vez por actividad.
DECLARE @r TABLE (
    Kind CHAR(1), RPerson INT, RDay INT, RMinute INT, RDuration INT, RSpeed INT, RMax INT,
    RElevation INT, RCadence INT, RHeart INT, RHasHeart INT, RMode INT, RNoise INT,
    ActivityID UNIQUEIDENTIFIER);

;WITH Numbers AS (
    SELECT TOP (1000) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS N
    FROM sys.all_objects a CROSS JOIN sys.all_objects b
)
INSERT INTO @r
SELECT t.Kind,
    CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647,
    CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647,
    CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647,
    CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647,
    CAST('FEEDFACE' + SUBSTRING(CONVERT(CHAR(36), NEWID()), 9, 28) AS UNIQUEIDENTIFIER)
FROM @types t
INNER JOIN Numbers n ON n.N <= t.Total;

DECLARE @a TABLE (
    Kind CHAR(1), ActivityID UNIQUEIDENTIFIER, UserUUID UNIQUEIDENTIFIER, RegisteredAt DATETIMEOFFSET(3),
    Seconds INT, Calories FLOAT, Distance FLOAT, Pace FLOAT, Elevation FLOAT, Cadence FLOAT,
    Heart INT, Speed FLOAT, AvgSpeed FLOAT, Mode NVARCHAR(10));

DECLARE @count INT = (SELECT COUNT(*) FROM @people);
DECLARE @today DATE = CAST(SYSDATETIMEOFFSET() AT TIME ZONE 'Central Standard Time (Mexico)' AS DATE);

INSERT INTO @a
SELECT
    r.Kind, r.ActivityID, p.UserUUID,
    -- Entre las 06:00 y las 20:59, hora del centro de México.
    TODATETIMEOFFSET(DATEADD(MINUTE, 360 + r.RMinute % 900,
        CAST(DATEADD(DAY, -d.DaysAgo, @today) AS DATETIME2(3))), '-06:00'),
    m.Seconds,
    t.Met * p.Weight * m.Seconds / 3600.0 * (0.9 + (r.RNoise % 21) / 100.0),
    s.AvgSpeed * m.Seconds,
    (m.Seconds / 60.0) / NULLIF(s.AvgSpeed * m.Seconds / 1000.0, 0),
    s.AvgSpeed * m.Seconds / 1000.0 * (2 + r.RElevation % 13),
    CASE WHEN t.MaxCadence = 0 THEN 0 ELSE t.MinCadence + r.RCadence % (t.MaxCadence - t.MinCadence + 1) END,
    CASE WHEN r.RHasHeart % 100 < 30 THEN NULL
         -- Más rápido, más pulso.
         ELSE t.MinHeart + (t.MaxHeart - t.MinHeart) * (0.7 * (r.RSpeed % 101) / 100.0 + 0.3 * (r.RHeart % 101) / 100.0) END,
    CASE WHEN s.AvgSpeed * (1.15 + (r.RMax % 36) / 100.0) > t.Limit THEN t.Limit
         ELSE s.AvgSpeed * (1.15 + (r.RMax % 36) / 100.0) END,
    s.AvgSpeed,
    CASE WHEN r.RMode % 100 < 40 THEN N'automatic' ELSE N'manual' END
FROM @r r
INNER JOIN @types t ON t.Kind = r.Kind
INNER JOIN @people p ON p.N = 1 + r.RPerson % @count
-- El menor de dos al azar: hay más actividades en las semanas recientes.
CROSS APPLY (SELECT CASE WHEN r.RDay % 180 < (r.RDay / 180) % 180 THEN r.RDay % 180
                         ELSE (r.RDay / 180) % 180 END AS DaysAgo) d
-- Con el tiempo las personas aguantan un poco más (para ver tendencias).
CROSS APPLY (SELECT CAST(60 * (t.MinMinutes + r.RDuration % (t.MaxMinutes - t.MinMinutes + 1))
                         * (1.15 - 0.30 * d.DaysAgo / 180.0) AS INT) AS Seconds) m
CROSS APPLY (SELECT (t.MinSpeed + (t.MaxSpeed - t.MinSpeed) * (r.RSpeed % 101) / 100.0)
                    * (0.92 + 0.08 * p.Level) AS AvgSpeed) s;

INSERT INTO SaludULV.WalkActivities
    (ActivityID, UserUUID, RegisteredAt, DurationMs, CaloriesBurned, Distance, AvgPace, ElevationGain,
     AvgCadence, HeartRate, Steps, AvgSteps, RecordingMode)
SELECT ActivityID, UserUUID, RegisteredAt, Seconds * CAST(1000 AS BIGINT), Calories, Distance, Pace, Elevation,
       Cadence, Heart, CAST(Cadence * Seconds / 60.0 AS INT), Cadence, Mode
FROM @a WHERE Kind = 'W';

INSERT INTO SaludULV.RunningActivities
    (ActivityID, UserUUID, RegisteredAt, DurationMs, CaloriesBurned, Distance, AvgPace, ElevationGain,
     AvgCadence, HeartRate, Speed, AvgSpeed)
SELECT ActivityID, UserUUID, RegisteredAt, Seconds * CAST(1000 AS BIGINT), Calories, Distance, Pace, Elevation,
       Cadence, Heart, Speed, AvgSpeed
FROM @a WHERE Kind = 'R';

INSERT INTO SaludULV.CyclingActivities
    (ActivityID, UserUUID, RegisteredAt, DurationMs, CaloriesBurned, Distance, AvgPace, ElevationGain,
     AvgCadence, HeartRate, Speed, AvgSpeed, AvgElevationGain)
SELECT ActivityID, UserUUID, RegisteredAt, Seconds * CAST(1000 AS BIGINT), Calories, Distance, Pace, Elevation,
       Cadence, Heart, Speed, AvgSpeed, Elevation / NULLIF(Distance / 1000.0, 0)
FROM @a WHERE Kind = 'C';

COMMIT TRANSACTION;

SELECT N'Caminata' AS Tipo, COUNT(*) AS Actividades, COUNT(DISTINCT UserUUID) AS Personas, COUNT(HeartRate) AS ConPulso
FROM SaludULV.WalkActivities WHERE CONVERT(CHAR(36), ActivityID) LIKE 'FEEDFACE-%'
UNION ALL
SELECT N'Running', COUNT(*), COUNT(DISTINCT UserUUID), COUNT(HeartRate)
FROM SaludULV.RunningActivities WHERE CONVERT(CHAR(36), ActivityID) LIKE 'FEEDFACE-%'
UNION ALL
SELECT N'Ciclismo', COUNT(*), COUNT(DISTINCT UserUUID), COUNT(HeartRate)
FROM SaludULV.CyclingActivities WHERE CONVERT(CHAR(36), ActivityID) LIKE 'FEEDFACE-%';
