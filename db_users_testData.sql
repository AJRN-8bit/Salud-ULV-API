-- ============================================================================
-- DATOS DE PRUEBA para el panel web "Consultar usuarios" (solo bases de prueba)
--
-- Crea 300 usuarios ficticios con datos aleatorios: matrícula T10001..T10300,
-- correo seed0001..seed0300@example.test, nombre, género, fecha de nacimiento,
-- tipo de miembro, grupo ULV y fecha de registro del último año. Una parte
-- queda sin algún dato a propósito, para ver cómo se muestra "Sin dato".
-- No pueden iniciar sesión y no se les crean datos de salud ni actividades.
--
--   sqlcmd -S localhost -d SaludULV_Test -f 65001 -I -i db_users_testData.sql
--
-- Se puede ejecutar de nuevo: borra solo sus usuarios y crea otros. Para
-- cambiar la cantidad, edita @total (máximo 9999).
--
-- Para quitarlos:
--   DELETE FROM SaludULV.Users WHERE Email LIKE N'seed[0-9][0-9][0-9][0-9]@example.test';
--
-- Con estos usuarios cargados aparecen como integrantes en los grupos; corre
-- las pruebas de punta a punta contra SaludULV_Test_CI.
-- ============================================================================

SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() NOT LIKE N'%Test%'
    THROW 50000, 'db_users_testData.sql solo se ejecuta en una base de prueba', 1;

DECLARE @total INT = 300;

BEGIN TRANSACTION;

-- Miembros y roles se borran en cascada.
DELETE FROM SaludULV.Users WHERE Email LIKE N'seed[0-9][0-9][0-9][0-9]@example.test';

DECLARE @student  SMALLINT = (SELECT TypeID FROM SaludULV.MemberType WHERE Name = N'Student');
DECLARE @employee SMALLINT = (SELECT TypeID FROM SaludULV.MemberType WHERE Name = N'Employee');
DECLARE @member   INT      = (SELECT RoleID FROM SaludULV.Roles WHERE Name = N'Member');
DECLARE @today    DATE     = CAST(SYSDATETIMEOFFSET() AT TIME ZONE 'Central Standard Time (Mexico)' AS DATE);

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

-- Grupos donde se puede estar: activos y unibles (dirección o más abajo).
DECLARE @leaf TABLE (Id INT, TypeID SMALLINT, GroupID INT);
INSERT INTO @leaf
SELECT ROW_NUMBER() OVER (PARTITION BY g.TypeID ORDER BY g.GroupID) - 1, g.TypeID, g.GroupID
FROM SaludULV.Groups g
WHERE g.IsJoinable = 1 AND g.IsActive = 1;

-- Los números al azar se guardan una vez por persona (& 2147483647 evita negativos).
DECLARE @r TABLE (
    N INT, UserUUID UNIQUEIDENTIFIER,
    RType INT, RGender INT, RName INT, RSurname INT, RLastname INT,
    RAge INT, RDay INT, RNoBirth INT, RNoGroup INT, RGroupA INT, RGroupB INT, RCreated INT);

;WITH Numbers AS (
    SELECT TOP (@total) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS N
    FROM sys.all_objects a CROSS JOIN sys.all_objects b
)
INSERT INTO @r
SELECT N, NEWID(),
    CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647,
    CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647,
    CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647,
    CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647, CHECKSUM(NEWID()) & 2147483647
FROM Numbers;

DECLARE @people TABLE (
    N INT, UserUUID UNIQUEIDENTIFIER, TypeID SMALLINT, Gender NVARCHAR(15),
    Firstname NVARCHAR(15), Surname NVARCHAR(25), Lastname NVARCHAR(25),
    DateOfBirth DATE, Age TINYINT, GroupID INT, CreatedAt DATETIME);

INSERT INTO @people
SELECT
    r.N, r.UserUUID, t.TypeID, g.Gender,
    -- Quien no registró género igual tiene nombre.
    CASE WHEN g.Gender = N'male' OR (g.Gender IS NULL AND r.RName % 2 = 0) THEN m.Name ELSE f.Name END,
    s1.Name, s2.Name,
    CASE WHEN r.RNoBirth % 100 < 8 THEN NULL ELSE b.DateOfBirth END,
    CASE WHEN r.RNoBirth % 100 < 8 THEN NULL ELSE a.Age END,
    CASE WHEN r.RNoGroup % 100 < 8 THEN NULL ELSE l.GroupID END,
    DATEADD(MINUTE, -(r.RCreated % 525600), GETUTCDATE())
FROM @r r
-- 70 % estudiantes, 27 % empleados, 3 % sin tipo (y por eso sin grupo).
CROSS APPLY (SELECT CASE WHEN r.RType % 100 < 70 THEN @student
                         WHEN r.RType % 100 < 97 THEN @employee END AS TypeID) t
CROSS APPLY (SELECT CASE WHEN r.RGender % 100 < 52 THEN N'female'
                         WHEN r.RGender % 100 < 96 THEN N'male' END AS Gender) g
-- Estudiantes de 17 a 28 años; los demás de 22 a 65.
CROSS APPLY (SELECT CASE WHEN t.TypeID = @student THEN 17 + r.RAge % 12 ELSE 22 + r.RAge % 44 END AS Age) a
CROSS APPLY (SELECT DATEADD(DAY, -(r.RDay % 365), DATEADD(YEAR, -a.Age, @today)) AS DateOfBirth) b
INNER JOIN @female f ON f.Id = r.RName % (SELECT COUNT(*) FROM @female)
INNER JOIN @male m ON m.Id = r.RName % (SELECT COUNT(*) FROM @male)
INNER JOIN @surnames s1 ON s1.Id = r.RSurname % (SELECT COUNT(*) FROM @surnames)
INNER JOIN @surnames s2 ON s2.Id = r.RLastname % (SELECT COUNT(*) FROM @surnames)
-- El menor de dos al azar: unos grupos quedan con más gente que otros.
OUTER APPLY (SELECT COUNT(*) AS Total FROM @leaf WHERE TypeID = t.TypeID) c
LEFT JOIN @leaf l ON l.TypeID = t.TypeID
    AND l.Id = CASE WHEN r.RGroupA % NULLIF(c.Total, 0) < r.RGroupB % NULLIF(c.Total, 0)
                    THEN r.RGroupA % NULLIF(c.Total, 0)
                    ELSE r.RGroupB % NULLIF(c.Total, 0) END;

INSERT INTO SaludULV.Users
    (UserUUID, UserCode, Firstname, Surname, Lastname, Email, PasswordHash, CreatedAt)
SELECT UserUUID, N'T' + CAST(10000 + N AS NVARCHAR(5)), Firstname, Surname, Lastname,
       N'seed' + RIGHT(N'0000' + CAST(N AS NVARCHAR(4)), 4) + N'@example.test',
       N'sin-contrasena', CreatedAt
FROM @people;

INSERT INTO SaludULV.UserRoles (UserUUID, RoleID)
SELECT UserUUID, @member FROM @people;

INSERT INTO SaludULV.Members (UserUUID, TypeID, GroupID, Gender, DateOfBirth, Age, GroupSince)
SELECT UserUUID, TypeID, GroupID, Gender, DateOfBirth, Age,
       CASE WHEN GroupID IS NULL THEN NULL ELSE TODATETIMEOFFSET(CreatedAt, '+00:00') END
FROM @people;

COMMIT TRANSACTION;

SELECT COUNT(*) AS UsuariosDePrueba
FROM SaludULV.Users WHERE Email LIKE N'seed[0-9][0-9][0-9][0-9]@example.test';
