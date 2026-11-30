-- ============================================================================
-- DATOS DE PRUEBA: al menos 3 usuarios en cada grupo (solo bases de prueba)
--
-- Para cada grupo donde se puede estar y tiene menos de @minimum personas,
-- crea los usuarios ficticios que le faltan (del tipo del grupo). No mueve ni
-- borra a nadie, así que se puede ejecutar las veces que haga falta.
--
--   sqlcmd -S localhost -d SaludULV_Test -f 65001 -I -i db_users_testData_minimum.sql
--
-- Siguen la numeración de db_users_testData.sql (matrícula T1....,
-- seed####@example.test), así que se quitan con la misma consulta:
--   DELETE FROM SaludULV.Users WHERE Email LIKE N'seed[0-9][0-9][0-9][0-9]@example.test';
-- Si vuelves a ejecutar db_users_testData.sql (borra y recrea), ejecuta este
-- después.
-- ============================================================================

SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() NOT LIKE N'%Test%'
    THROW 50000, 'db_users_testData_minimum.sql solo se ejecuta en una base de prueba', 1;

DECLARE @minimum INT = 3;

BEGIN TRANSACTION;

DECLARE @student SMALLINT = (SELECT TypeID FROM SaludULV.MemberType WHERE Name = N'Student');
DECLARE @member  INT      = (SELECT RoleID FROM SaludULV.Roles WHERE Name = N'Member');
DECLARE @today   DATE     = CAST(SYSDATETIMEOFFSET() AT TIME ZONE 'Central Standard Time (Mexico)' AS DATE);
DECLARE @last    INT      = ISNULL((SELECT MAX(CAST(SUBSTRING(Email, 5, 4) AS INT)) FROM SaludULV.Users
                                    WHERE Email LIKE N'seed[0-9][0-9][0-9][0-9]@example.test'), 0);

DECLARE @female TABLE (Id INT IDENTITY (0, 1), Name NVARCHAR(15));
INSERT INTO @female (Name) VALUES
    (N'Ana'), (N'María'), (N'Sofía'), (N'Valeria'), (N'Camila'), (N'Daniela'), (N'Fernanda'), (N'Lucía'),
    (N'Ximena'), (N'Regina'), (N'Paola'), (N'Andrea'), (N'Gabriela'), (N'Karla'), (N'Itzel'), (N'Mónica');

DECLARE @male TABLE (Id INT IDENTITY (0, 1), Name NVARCHAR(15));
INSERT INTO @male (Name) VALUES
    (N'José'), (N'Luis'), (N'Carlos'), (N'Juan'), (N'Miguel'), (N'Diego'), (N'Emiliano'), (N'Santiago'),
    (N'Ángel'), (N'Raúl'), (N'Héctor'), (N'Iván'), (N'Jorge'), (N'Óscar'), (N'Pablo'), (N'Andrés');

DECLARE @surnames TABLE (Id INT IDENTITY (0, 1), Name NVARCHAR(25));
INSERT INTO @surnames (Name) VALUES
    (N'Hernández'), (N'García'), (N'Martínez'), (N'López'), (N'González'), (N'Pérez'), (N'Rodríguez'),
    (N'Sánchez'), (N'Ramírez'), (N'Cruz'), (N'Gómez'), (N'Flores'), (N'Morales'), (N'Vázquez'),
    (N'Jiménez'), (N'Reyes'), (N'Díaz'), (N'Torres'), (N'Gutiérrez'), (N'Ruiz'), (N'Mendoza'),
    (N'Aguilar'), (N'Ortiz'), (N'Castillo'), (N'Moreno'), (N'Santiz'), (N'Zenteno'), (N'Nucamendi');

-- Una fila por cada persona que falta. Los números al azar se guardan una vez.
DECLARE @new TABLE (
    N INT IDENTITY (1, 1), UserUUID UNIQUEIDENTIFIER, GroupID INT, TypeID SMALLINT,
    RGender INT, RName INT, RSurname INT, RLastname INT, RAge INT, RDay INT, RCreated INT);

;WITH Numbers AS (
    SELECT TOP (@minimum) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS I FROM sys.all_objects
), Counts AS (
    SELECT g.GroupID, g.TypeID, COUNT(m.UserUUID) AS Total
    FROM SaludULV.Groups g
    LEFT JOIN SaludULV.Members m ON m.GroupID = g.GroupID
    WHERE g.IsJoinable = 1 AND g.IsActive = 1
    GROUP BY g.GroupID, g.TypeID
)
INSERT INTO @new (UserUUID, GroupID, TypeID, RGender, RName, RSurname, RLastname, RAge, RDay, RCreated)
SELECT NEWID(), c.GroupID, c.TypeID,
    CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647,
    CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647,
    CHECKSUM(NEWID()) & 2147483647
FROM Counts c
INNER JOIN Numbers n ON n.I <= @minimum - c.Total
ORDER BY c.GroupID;

IF @last + (SELECT COUNT(*) FROM @new) > 9999
    THROW 50001, 'No quedan matrículas de prueba libres', 1;

DECLARE @people TABLE (
    Number INT, UserUUID UNIQUEIDENTIFIER, GroupID INT, TypeID SMALLINT, Gender NVARCHAR(15),
    Firstname NVARCHAR(15), Surname NVARCHAR(25), Lastname NVARCHAR(25),
    DateOfBirth DATE, Age TINYINT, CreatedAt DATETIME);

INSERT INTO @people
SELECT @last + p.N, p.UserUUID, p.GroupID, p.TypeID, g.Gender,
    CASE WHEN g.Gender = N'male' THEN m.Name ELSE f.Name END,
    s1.Name, s2.Name,
    DATEADD(DAY, -(p.RDay % 365), DATEADD(YEAR, -a.Age, @today)), a.Age,
    DATEADD(MINUTE, -(p.RCreated % 525600), GETUTCDATE())
FROM @new p
CROSS APPLY (SELECT CASE WHEN p.RGender % 2 = 0 THEN N'female' ELSE N'male' END AS Gender) g
-- Estudiantes de 17 a 28 años; empleados de 22 a 65.
CROSS APPLY (SELECT CASE WHEN p.TypeID = @student THEN 17 + p.RAge % 12 ELSE 22 + p.RAge % 44 END AS Age) a
INNER JOIN @female f ON f.Id = p.RName % (SELECT COUNT(*) FROM @female)
INNER JOIN @male m ON m.Id = p.RName % (SELECT COUNT(*) FROM @male)
INNER JOIN @surnames s1 ON s1.Id = p.RSurname % (SELECT COUNT(*) FROM @surnames)
INNER JOIN @surnames s2 ON s2.Id = p.RLastname % (SELECT COUNT(*) FROM @surnames);

INSERT INTO SaludULV.Users
    (UserUUID, UserCode, Firstname, Surname, Lastname, Email, PasswordHash, CreatedAt)
SELECT UserUUID, N'T' + CAST(10000 + Number AS NVARCHAR(5)), Firstname, Surname, Lastname,
       N'seed' + RIGHT(N'0000' + CAST(Number AS NVARCHAR(4)), 4) + N'@example.test',
       N'sin-contrasena', CreatedAt
FROM @people;

INSERT INTO SaludULV.UserRoles (UserUUID, RoleID)
SELECT UserUUID, @member FROM @people;

INSERT INTO SaludULV.Members (UserUUID, TypeID, GroupID, Gender, DateOfBirth, Age, GroupSince)
SELECT UserUUID, TypeID, GroupID, Gender, DateOfBirth, Age, TODATETIMEOFFSET(CreatedAt, '+00:00')
FROM @people;

COMMIT TRANSACTION;

SELECT COUNT(*) AS UsuariosCreados FROM @people;
