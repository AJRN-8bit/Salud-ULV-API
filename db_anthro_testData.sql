-- ============================================================================
-- DATOS DE PRUEBA: antropometría (solo bases de prueba)
--
-- Para UC-301 y UC-302 del panel web. Elige @people cuentas ficticias de
-- db_users_testData.sql (seed####@example.test) y les crea de 1 a 8 registros
-- inventados repartidos en el último año, con cambios graduales por persona.
-- Cerca del 10 % de los registros queda sin datos avanzados (en 0) y algunas
-- personas no tienen género, para ver "Sin dato" y "Sin clasificar".
-- Los valores respetan los límites de captura de la app. No toca registros de
-- otras cuentas.
--
--   sqlcmd -S localhost -d SaludULV_Test -f 65001 -I -i db_anthro_testData.sql
--
-- Se puede ejecutar de nuevo: borra solo los suyos y crea otros.
--
-- Para quitarlos:
--   DELETE a FROM SaludULV.Anthropometrics a
--   INNER JOIN SaludULV.Users u ON u.UserUUID = a.UserUUID
--   WHERE u.Email LIKE N'seed[0-9][0-9][0-9][0-9]@example.test';
--
-- IMPORTANTE: esta tabla no borra en cascada. Quita estos registros ANTES de
-- borrar las cuentas ficticias o de volver a ejecutar db_users_testData.sql.
-- ============================================================================

SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() NOT LIKE N'%Test%'
    THROW 50000, 'db_anthro_testData.sql solo se ejecuta en una base de prueba', 1;

DECLARE @people        INT = 150;
DECLARE @withoutGender INT = 8;   -- de las @people

BEGIN TRANSACTION;

DELETE a
FROM SaludULV.Anthropometrics a
INNER JOIN SaludULV.Users u ON u.UserUUID = a.UserUUID
WHERE u.Email LIKE N'seed[0-9][0-9][0-9][0-9]@example.test';

-- Personas elegidas al azar. Los números al azar se guardan una vez por persona.
DECLARE @chosen TABLE (
    UserUUID UNIQUEIDENTIFIER, Gender NVARCHAR(15),
    RSex INT, RHeight INT, RBmiA INT, RBmiB INT, RFat INT, RMuscle INT, RWaist INT,
    RCountA INT, RCountB INT, RDrift INT);

;WITH Seed AS (
    SELECT u.UserUUID, m.Gender,
           ROW_NUMBER() OVER (PARTITION BY CASE WHEN m.Gender IS NULL THEN 0 ELSE 1 END ORDER BY NEWID()) AS Position
    FROM SaludULV.Users u
    INNER JOIN SaludULV.Members m ON m.UserUUID = u.UserUUID
    WHERE u.Email LIKE N'seed[0-9][0-9][0-9][0-9]@example.test'
)
INSERT INTO @chosen
SELECT UserUUID, Gender,
    CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647,
    CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647,
    CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647,
    CHECKSUM(NEWID()) & 2147483647
FROM Seed
WHERE (Gender IS NULL AND Position <= @withoutGender)
   OR (Gender IS NOT NULL AND Position <= @people - @withoutGender);

-- Punto de partida de cada persona, según el sexo (sin género: al azar).
DECLARE @base TABLE (
    UserUUID UNIQUEIDENTIFIER, Records INT, Height FLOAT, Bmi FLOAT,
    Fat FLOAT, FatMass FLOAT, Muscle FLOAT, Whr FLOAT, Drift FLOAT);

INSERT INTO @base
SELECT c.UserUUID,
    (c.RCountA % 8 + c.RCountB % 8) / 2 + 1,
    h.Height, b.Bmi, f.Fat,
    1 + (f.Fat - 5) * 13.0 / 35 + (c.RWaist % 300) / 100.0 - 1.5,
    CASE WHEN s.IsMale = 1 THEN 30 + (h.Height - 160) * 0.25 + (c.RMuscle % 1000) / 100.0 - 4
                           ELSE 22 + (h.Height - 150) * 0.22 + (c.RMuscle % 800) / 100.0 - 3 END,
    CASE WHEN s.IsMale = 1 THEN 0.84 + (b.Bmi - 25) * 0.010 + (c.RWaist % 140) / 1000.0 - 0.07
                           ELSE 0.74 + (b.Bmi - 25) * 0.009 + (c.RWaist % 160) / 1000.0 - 0.08 END,
    -- Kilos que cambia entre un registro y el siguiente; en general, a la baja.
    (c.RDrift % 120) / 100.0 - 0.8
FROM @chosen c
CROSS APPLY (SELECT CASE WHEN c.Gender = N'male' OR (c.Gender IS NULL AND c.RSex % 2 = 0)
                         THEN 1 ELSE 0 END AS IsMale) s
CROSS APPLY (SELECT CASE WHEN s.IsMale = 1 THEN 160 + c.RHeight % 29 ELSE 150 + c.RHeight % 26 END AS Height) h
CROSS APPLY (SELECT 16.5 + ((c.RBmiA % 1000) + (c.RBmiB % 1000)) * 9.5 / 1000.0 AS Bmi) b
CROSS APPLY (SELECT CASE WHEN s.IsMale = 1 THEN 8 ELSE 20 END
                  + (b.Bmi - 20) * CASE WHEN s.IsMale = 1 THEN 1.4 ELSE 1.3 END
                  + (c.RFat % 800) / 100.0 - 4 AS Fat) f;

-- Un renglón por registro: el año se divide en tantos tramos como registros
-- tenga la persona, y el último tramo es el más reciente.
DECLARE @record TABLE (
    UserUUID UNIQUEIDENTIFIER, Number INT, Records INT, RDay INT, RHour INT, RNoise INT, RBasic INT);

INSERT INTO @record
SELECT b.UserUUID, n.Number, b.Records,
    CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647,
    CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647
FROM @base b
INNER JOIN (VALUES (1), (2), (3), (4), (5), (6), (7), (8)) n (Number) ON n.Number <= b.Records;

INSERT INTO SaludULV.Anthropometrics
    (AnthropometricID, UserUUID, Height, Weight, SMM, FatMass, BodyFatPercentage, BMI, WHR, RegisteredAt)
SELECT NEWID(), r.UserUUID, b.Height, w.Weight,
    -- Sin datos avanzados: los cuatro van en 0, como los registros antiguos.
    CASE WHEN r.RBasic % 100 < 10 THEN 0 ELSE
        (SELECT MIN(v) FROM (VALUES (50.0), ((SELECT MAX(v) FROM (VALUES (20.0), (b.Muscle - d.Delta * 0.1)) x (v)))) y (v)) END,
    CASE WHEN r.RBasic % 100 < 10 THEN 0 ELSE
        (SELECT MIN(v) FROM (VALUES (15.0), ((SELECT MAX(v) FROM (VALUES (0.5), (b.FatMass + d.Delta * 0.35)) x (v)))) y (v)) END,
    CASE WHEN r.RBasic % 100 < 10 THEN 0 ELSE
        (SELECT MIN(v) FROM (VALUES (40.0), ((SELECT MAX(v) FROM (VALUES (5.0), (b.Fat + d.Delta * 0.6)) x (v)))) y (v)) END,
    ROUND(w.Weight / SQUARE(b.Height / 100.0), 1),
    CASE WHEN r.RBasic % 100 < 10 THEN 0 ELSE
        (SELECT MIN(v) FROM (VALUES (1.5), ((SELECT MAX(v) FROM (VALUES (0.5), (b.Whr + d.Delta * 0.004)) x (v)))) y (v)) END,
    t.RegisteredAt
FROM @record r
INNER JOIN @base b ON b.UserUUID = r.UserUUID
-- Cambio acumulado desde el primer registro, con un poco de variación.
CROSS APPLY (SELECT b.Drift * (r.Number - 1) + (r.RNoise % 100) / 100.0 - 0.5 AS Delta) d
CROSS APPLY (SELECT CAST(ROUND(b.Bmi * SQUARE(b.Height / 100.0) + d.Delta, 1) AS DECIMAL(5, 1)) AS Weight) w
CROSS APPLY (SELECT 360 / r.Records AS Slot) s
-- Hora entre las 14:00 y las 23:00 UTC (mañana y tarde en México), desde ayer hacia atrás.
CROSS APPLY (SELECT CAST(DATEADD(MINUTE, 840 + r.RHour % 540,
                 CAST(CAST(DATEADD(DAY, -(1 + s.Slot * (r.Records - r.Number) + r.RDay % s.Slot), GETUTCDATE()) AS DATE)
                      AS DATETIME)) AS DATETIME) AS RegisteredAt) t;

COMMIT TRANSACTION;

SELECT COUNT(*) AS RegistrosDePrueba, COUNT(DISTINCT a.UserUUID) AS Personas
FROM SaludULV.Anthropometrics a
INNER JOIN SaludULV.Users u ON u.UserUUID = a.UserUUID
WHERE u.Email LIKE N'seed[0-9][0-9][0-9][0-9]@example.test';
