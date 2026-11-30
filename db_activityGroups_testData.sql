-- ============================================================================
-- DATOS DE PRUEBA para la sección web "Grupos" (solo bases de prueba)
--
-- Reparte cuentas de relleno de db_users_testData.sql (correo
-- seed####@example.test) en los grupos de actividad: 40 en Running, 25 en
-- Ciclismo y 60 en Caminata. Entra primero quien ya tiene actividades de ese
-- tipo y su fecha de ingreso queda entre 2 y 7 meses atrás, para comprobar que
-- solo cuenta lo hecho desde entonces. No toca otras cuentas ni sus
-- actividades.
--
--   sqlcmd -S localhost -d SaludULV_Test -f 65001 -I -i db_activityGroups_testData.sql
--
-- Se puede ejecutar de nuevo: vuelve a repartirlos. Para quitarlos:
--   UPDATE m SET ActivityGroupID = NULL, ActivityGroupSince = NULL
--   FROM SaludULV.Members m INNER JOIN SaludULV.Users u ON u.UserUUID = m.UserUUID
--   WHERE u.Email LIKE N'seed[0-9][0-9][0-9][0-9]@example.test';
-- ============================================================================

SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() NOT LIKE N'%Test%'
    THROW 50000, 'db_activityGroups_testData.sql solo se ejecuta en una base de prueba', 1;

BEGIN TRANSACTION;

UPDATE m SET ActivityGroupID = NULL, ActivityGroupSince = NULL
FROM SaludULV.Members m
INNER JOIN SaludULV.Users u ON u.UserUUID = m.UserUUID
WHERE u.Email LIKE N'seed[0-9][0-9][0-9][0-9]@example.test';

-- Quién ha hecho cada actividad.
DECLARE @practices TABLE (UserUUID UNIQUEIDENTIFIER, ActivityType NVARCHAR(10));
INSERT INTO @practices
SELECT UserUUID, N'walk' FROM SaludULV.WalkActivities
UNION SELECT UserUUID, N'running' FROM SaludULV.RunningActivities
UNION SELECT UserUUID, N'cycling' FROM SaludULV.CyclingActivities;

-- Cuántos entran a cada grupo; caminata al final porque es la más común.
DECLARE @plan TABLE (Step INT, ActivityType NVARCHAR(10), Total INT);
INSERT INTO @plan VALUES (1, N'running', 40), (2, N'cycling', 25), (3, N'walk', 60);

DECLARE @step INT = 1, @type NVARCHAR(10), @total INT, @group INT;
WHILE @step <= 3
BEGIN
    SELECT @type = ActivityType, @total = Total FROM @plan WHERE Step = @step;
    SET @group = (SELECT ActivityGroupID FROM SaludULV.ActivityGroups WHERE ActivityType = @type);

    UPDATE SaludULV.Members
    SET ActivityGroupID = @group,
        ActivityGroupSince = DATEADD(DAY, -(60 + (CHECKSUM(NEWID()) & 2147483647) % 150), SYSDATETIMEOFFSET())
    WHERE UserUUID IN (
        SELECT TOP (@total) u.UserUUID
        FROM SaludULV.Users u
        INNER JOIN SaludULV.Members m ON m.UserUUID = u.UserUUID
        WHERE u.Email LIKE N'seed[0-9][0-9][0-9][0-9]@example.test' AND m.ActivityGroupID IS NULL
        ORDER BY CASE WHEN EXISTS (
                     SELECT 1 FROM @practices p WHERE p.UserUUID = u.UserUUID AND p.ActivityType = @type
                 ) THEN 0 ELSE 1 END, NEWID()
    );

    SET @step += 1;
END;

COMMIT TRANSACTION;

SELECT CONCAT(g.Name, N': ', COUNT(m.UserUUID), N' integrantes') AS Reparto
FROM SaludULV.ActivityGroups g
LEFT JOIN SaludULV.Members m ON m.ActivityGroupID = g.ActivityGroupID
GROUP BY g.ActivityGroupID, g.Name
ORDER BY g.ActivityGroupID;
