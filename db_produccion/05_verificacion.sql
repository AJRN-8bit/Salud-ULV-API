-- ============================================================================
-- 05 · VERIFICACIÓN (solo consulta). Todo debe decir OK.
-- ============================================================================

SET NOCOUNT ON;

DECLARE @r TABLE (Orden INT IDENTITY, Estado NVARCHAR(10), Comprobacion NVARCHAR(200));

INSERT INTO @r
SELECT CASE WHEN OBJECT_ID(N'SaludULV.' + v.t, N'U') IS NULL THEN N'FALTA' ELSE N'OK' END,
       N'Tabla SaludULV.' + v.t
FROM (VALUES (N'Users'), (N'Roles'), (N'UserRoles'), (N'MemberType'), (N'Members'), (N'Anthropometrics'),
             (N'Groups'), (N'ActivityGroups'), (N'GroupImages'), (N'AdminRoleChanges'),
             (N'WalkActivities'), (N'RunningActivities'), (N'CyclingActivities')) v(t);

INSERT INTO @r
SELECT CASE WHEN COL_LENGTH(N'SaludULV.Members', v.c) IS NULL THEN N'FALTA' ELSE N'OK' END,
       N'Columna Members.' + v.c
FROM (VALUES (N'GroupID'), (N'ActivityGroupID'), (N'GroupSince'), (N'ActivityGroupSince')) v(c);

INSERT INTO @r
SELECT CASE WHEN COL_LENGTH(N'SaludULV.Users', v.c) / 2 >= v.n THEN N'OK' ELSE N'FALTA' END,
       N'Medida de Users.' + v.c
FROM (VALUES (N'Firstname', 50), (N'Surname', 80), (N'Lastname', 80), (N'Email', 254)) v(c, n);

INSERT INTO @r
SELECT CASE WHEN OBJECT_ID(N'SaludULV.' + v.t, N'U') IS NULL THEN N'OK' ELSE N'SOBRA' END,
       N'Tabla vieja borrada: ' + v.t
FROM (VALUES (N'Rectory'), (N'Vicerectory'), (N'Departments'), (N'Areas'), (N'AcademicGroups'),
             (N'GroupCategories'), (N'MemberGroups'), (N'Students'), (N'AcademicSemesters')) v(t);

INSERT INTO @r
SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE is_not_trusted = 1 OR is_disabled = 1)
            THEN N'OK' ELSE N'REVISAR' END, N'Llaves foráneas activas y verificadas';

IF OBJECT_ID(N'SaludULV.Groups', N'U') IS NOT NULL AND OBJECT_ID(N'SaludULV.ActivityGroups', N'U') IS NOT NULL
BEGIN
    DECLARE @groups INT, @activity INT;
    EXEC sp_executesql N'SELECT @g = COUNT(*) FROM SaludULV.Groups; SELECT @a = COUNT(*) FROM SaludULV.ActivityGroups;',
        N'@g INT OUTPUT, @a INT OUTPUT', @g = @groups OUTPUT, @a = @activity OUTPUT;
    INSERT INTO @r VALUES (CASE WHEN @groups >= 94 THEN N'OK' ELSE N'FALTA' END,
        N'Grupos de ULV: ' + CAST(@groups AS NVARCHAR(10)) + N' (esperados 94)');
    INSERT INTO @r VALUES (CASE WHEN @activity >= 3 THEN N'OK' ELSE N'FALTA' END,
        N'Grupos de actividad: ' + CAST(@activity AS NVARCHAR(10)) + N' (esperados 3)');
END

INSERT INTO @r
SELECT CASE WHEN COUNT(*) > 0 THEN N'OK' ELSE N'FALTA' END,
       N'Administradores: ' + CAST(COUNT(*) AS NVARCHAR(10))
FROM SaludULV.UserRoles ur INNER JOIN SaludULV.Roles r ON r.RoleID = ur.RoleID
WHERE r.Name = N'Admin';

SELECT Estado, Comprobacion FROM @r ORDER BY Orden;

-- Compara con lo que anotaste en 00: estas cifras no deben haber bajado.
SELECT (SELECT COUNT(*) FROM SaludULV.Users) AS Usuarios,
       (SELECT COUNT(*) FROM SaludULV.UserRoles) AS RolesAsignados,
       (SELECT COUNT(*) FROM SaludULV.Members) AS Members,
       (SELECT COUNT(*) FROM SaludULV.Anthropometrics) AS Antropometricos;
