-- ============================================================================
-- UC-401 · EJEMPLO para agregar facultades (archivo nuevo)
--
-- OBSOLETO con db_groups_orgchart.sql: las escuelas ahora cuelgan de la
-- Secretaría Académica y Vinculación, como en el organigrama. No lo ejecutes.
--
-- ATENCIÓN: el nombre de la facultad y las escuelas que contiene son de
-- EJEMPLO. Cámbialos por los reales antes de ejecutarlo. No se ejecuta solo.
--
-- Requiere db_groups.sql. Se puede ejecutar más de una vez.
--   sqlcmd -S localhost -d SaludULV_DB -f 65001 -i db_groups_faculties_example.sql
-- Para otra facultad: copia el archivo y cambia @facultyName y la lista.
-- ============================================================================

SET XACT_ABORT ON;
BEGIN TRANSACTION;

DECLARE @student SMALLINT = (SELECT TypeID FROM SaludULV.MemberType WHERE Name = N'Student');
DECLARE @facultyName NVARCHAR (150) = N'Facultad de Ciencias de la Salud';

-- 1) La facultad: raíz del árbol de estudiantes. IsJoinable = 0: solo agrupa.
IF NOT EXISTS (SELECT 1 FROM SaludULV.Groups
               WHERE TypeID = @student AND ParentGroupID IS NULL AND Name = @facultyName)
    INSERT INTO SaludULV.Groups (ParentGroupID, TypeID, Name, LevelName, IsJoinable)
    VALUES (NULL, @student, @facultyName, N'Facultad', 0);

DECLARE @faculty INT = (SELECT GroupID FROM SaludULV.Groups
                        WHERE TypeID = @student AND ParentGroupID IS NULL AND Name = @facultyName);

-- 2) Meter escuelas que ya existen dentro de la facultad. Quien ya pertenecía a
--    una escuela sigue en ella: solo cambia de quién depende la escuela.
UPDATE SaludULV.Groups
SET ParentGroupID = @faculty
WHERE TypeID = @student AND LevelName = N'Escuela'
  AND Name IN (N'Escuela de Enfermería',
               N'Escuela de Nutrición',
               N'Escuela de Psicología Clínica y de la Salud');

-- 3) (Opcional) Agregar una escuela NUEVA dentro de la facultad: quita los "--".
-- INSERT INTO SaludULV.Groups (ParentGroupID, TypeID, Name, LevelName)
-- VALUES (@faculty, @student, N'Escuela de ...', N'Escuela');

COMMIT TRANSACTION;
GO

-- Comprobación: árbol de estudiantes
WITH Tree AS (
    SELECT GroupID, 0 AS Depth, Name,
           CAST(Name AS NVARCHAR (MAX)) AS SortPath
    FROM SaludULV.Groups
    WHERE ParentGroupID IS NULL
      AND TypeID = (SELECT TypeID FROM SaludULV.MemberType WHERE Name = N'Student')
    UNION ALL
    SELECT child.GroupID, parent.Depth + 1, child.Name,
           parent.SortPath + N' / ' + child.Name
    FROM SaludULV.Groups child
    INNER JOIN Tree parent ON child.ParentGroupID = parent.GroupID
)
SELECT GroupID, REPLICATE(N'    ', Depth) + Name AS [Árbol]
FROM Tree
ORDER BY SortPath;
GO
