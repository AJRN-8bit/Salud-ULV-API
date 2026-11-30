-- ============================================================================
-- Grupos de ULV según el organigrama institucional
-- (aprobado por la Junta de Gobierno el 29 de octubre de 2025, voto G-0036-25)
--
-- REEMPLAZA los grupos de db_groups.sql. Haz un respaldo antes de ejecutarlo.
--   sqlcmd -S localhost -d SaludULV_Test -f 65001 -I -i db_groups_orgchart.sql
-- (requiere db_script.sql, db_groups.sql y db_activities.sql)
--
-- Qué cambia:
--   * Un solo árbol desde Rectoría. Todo es de empleados salvo las siete
--     escuelas, que son de estudiantes y cuelgan de la Secretaría Académica y
--     Vinculación. Por eso un grupo ya puede tener un padre de otro tipo.
--     Members sigue obligado a un grupo de SU tipo (FK_Members_Groups).
--   * Se puede unir a una dirección, coordinación o gerencia, o a cualquier
--     subárea. Rectoría y las vicerrectorías solo agrupan (IsJoinable = 0).
--   * Quien ya tenía grupo queda en el grupo del mismo nombre.
--   * No se incluyen juntas, consejos ni asistentes.
--
-- Se puede ejecutar más de una vez: si el organigrama ya está, no hace nada.
-- ============================================================================

SET NOCOUNT ON;
SET XACT_ABORT ON;

IF EXISTS (SELECT 1 FROM SaludULV.Groups WHERE Name = N'Dirección Plantel Tuxtla Gutiérrez')
BEGIN
    PRINT 'El organigrama ya está cargado: no se cambió nada.';
    RETURN;
END

DECLARE @student  SMALLINT = (SELECT TypeID FROM SaludULV.MemberType WHERE Name = N'Student');
DECLARE @employee SMALLINT = (SELECT TypeID FROM SaludULV.MemberType WHERE Name = N'Employee');

-- Nombre, grupo del que depende, nivel y si es de estudiantes.
DECLARE @tree TABLE (
    Name NVARCHAR(150) PRIMARY KEY, Parent NVARCHAR(150) NULL,
    Depth INT, LevelName NVARCHAR(30), IsStudent BIT);

INSERT INTO @tree (Name, Parent, Depth, LevelName, IsStudent) VALUES
    (N'Rectoría', NULL, 0, N'Rectoría', 0),

    (N'Vicerrectoría Académica', N'Rectoría', 1, N'Vicerrectoría', 0),
    (N'Vicerrectoría Estudiantil', N'Rectoría', 1, N'Vicerrectoría', 0),
    (N'Vicerrectoría Administrativa y Financiera', N'Rectoría', 1, N'Vicerrectoría', 0),
    (N'Dirección de Desarrollo Institucional', N'Rectoría', 1, N'Dirección', 0),
    (N'Dirección Plantel Tuxtla Gutiérrez', N'Rectoría', 1, N'Dirección', 0),
    (N'Dirección Colegio Linda Vista', N'Rectoría', 1, N'Dirección', 0),

    -- Área académica
    (N'Secretaría Académica y Vinculación', N'Vicerrectoría Académica', 2, N'Departamento', 0),
    (N'Dirección de Excelencia Académica', N'Vicerrectoría Académica', 2, N'Departamento', 0),
    (N'Dirección de Investigación y Posgrado', N'Vicerrectoría Académica', 2, N'Departamento', 0),
    (N'Gestoría y Servicios Escolares', N'Vicerrectoría Académica', 2, N'Departamento', 0),
    (N'Biblioteca y Difusión Cultural', N'Vicerrectoría Académica', 2, N'Departamento', 0),
    (N'Dirección Campus Virtual', N'Vicerrectoría Académica', 2, N'Departamento', 0),

    (N'Escuela de Enfermería', N'Secretaría Académica y Vinculación', 3, N'Escuela', 1),
    (N'Escuela de Nutrición', N'Secretaría Académica y Vinculación', 3, N'Escuela', 1),
    (N'Escuela de Psicología Clínica y de la Salud', N'Secretaría Académica y Vinculación', 3, N'Escuela', 1),
    (N'Escuela de Ciencias de la Educación', N'Secretaría Académica y Vinculación', 3, N'Escuela', 1),
    (N'Escuela de Ciencias Administrativas', N'Secretaría Académica y Vinculación', 3, N'Escuela', 1),
    (N'Escuela de Ingeniería', N'Secretaría Académica y Vinculación', 3, N'Escuela', 1),
    (N'Escuela de Teología', N'Secretaría Académica y Vinculación', 3, N'Escuela', 1),
    (N'Laboratorio Escolar', N'Secretaría Académica y Vinculación', 3, N'Área', 0),
    (N'Academia de Música', N'Secretaría Académica y Vinculación', 3, N'Área', 0),

    (N'Diseño Curricular', N'Dirección de Excelencia Académica', 3, N'Área', 0),
    (N'Evaluación, Acreditación y Enlace Jurídico Académico', N'Dirección de Excelencia Académica', 3, N'Área', 0),
    (N'Docencia e Innovación Didáctica', N'Dirección de Excelencia Académica', 3, N'Área', 0),
    (N'Centro White', N'Biblioteca y Difusión Cultural', 3, N'Área', 0),

    -- Área estudiantil
    (N'Coordinación Espiritual', N'Vicerrectoría Estudiantil', 2, N'Departamento', 0),
    (N'Coordinación de Bienestar Estudiantil', N'Vicerrectoría Estudiantil', 2, N'Departamento', 0),
    (N'Coordinación de Salud Institucional', N'Vicerrectoría Estudiantil', 2, N'Departamento', 0),
    (N'Coordinación del Centro LIDER', N'Vicerrectoría Estudiantil', 2, N'Departamento', 0),
    (N'Seguridad Institucional', N'Vicerrectoría Estudiantil', 2, N'Departamento', 0),

    (N'Capellanía Universitaria', N'Coordinación Espiritual', 3, N'Área', 0),
    (N'Capellanía Nivel Medio', N'Coordinación Espiritual', 3, N'Área', 0),
    (N'Ministerios Juveniles', N'Coordinación Espiritual', 3, N'Área', 0),
    (N'Preceptoría Hogar de Señoritas Universitarias', N'Coordinación de Bienestar Estudiantil', 3, N'Área', 0),
    (N'Preceptoría Hogar de Varones Universitarios', N'Coordinación de Bienestar Estudiantil', 3, N'Área', 0),
    (N'Preceptoría Hogar de Varones Nivel Medio', N'Coordinación de Bienestar Estudiantil', 3, N'Área', 0),
    (N'Preceptoría Hogar de Señoritas Nivel Medio', N'Coordinación de Bienestar Estudiantil', 3, N'Área', 0),
    (N'Preceptoría de Externos', N'Coordinación de Bienestar Estudiantil', 3, N'Área', 0),
    (N'Jefatura de Servicio de Alimentos', N'Coordinación de Bienestar Estudiantil', 3, N'Área', 0),
    (N'Jefatura de Servicio Médico Estudiantil', N'Coordinación de Salud Institucional', 3, N'Área', 0),
    (N'Centro de Orientación y Atención Estudiantil Psicológica', N'Coordinación de Salud Institucional', 3, N'Área', 0),
    (N'Taller de Bicicletas', N'Coordinación de Salud Institucional', 3, N'Área', 0),
    (N'Gimnasio', N'Coordinación de Salud Institucional', 3, N'Área', 0),
    (N'Vida Útil', N'Coordinación del Centro LIDER', 3, N'Área', 0),
    (N'Club Kerusso', N'Coordinación del Centro LIDER', 3, N'Área', 0),
    (N'Asociación Estudiantil', N'Coordinación del Centro LIDER', 3, N'Área', 0),

    -- Área administrativa y financiera
    (N'Dirección Financiera', N'Vicerrectoría Administrativa y Financiera', 2, N'Departamento', 0),
    (N'Dirección de Infraestructura y Servicios Generales', N'Vicerrectoría Administrativa y Financiera', 2, N'Departamento', 0),
    (N'Dirección de Tecnología y Seguridad Informática', N'Vicerrectoría Administrativa y Financiera', 2, N'Departamento', 0),
    (N'Gerencia de Industrias', N'Vicerrectoría Administrativa y Financiera', 2, N'Departamento', 0),
    (N'Staff Administrativo y Financiero', N'Vicerrectoría Administrativa y Financiera', 2, N'Departamento', 0),
    (N'Dirección de Gestión Integral del Talento Humano', N'Vicerrectoría Administrativa y Financiera', 2, N'Departamento', 0),

    (N'Jefatura de Contadores', N'Dirección Financiera', 3, N'Área', 0),
    (N'Jefatura de Finanzas Estudiantiles', N'Dirección Financiera', 3, N'Área', 0),
    (N'Nómina', N'Dirección Financiera', 3, N'Área', 0),
    (N'Cajas', N'Dirección Financiera', 3, N'Área', 0),
    (N'Logística, Compras y Almacén', N'Dirección Financiera', 3, N'Área', 0),
    (N'Lavandería, Huéspedes y Limpieza', N'Dirección Financiera', 3, N'Área', 0),
    (N'Ganadería', N'Dirección Financiera', 3, N'Área', 0),
    (N'Jefatura de Diseño y Ejecución de Proyectos, Movilidad', N'Dirección de Infraestructura y Servicios Generales', 3, N'Área', 0),
    (N'Jefatura de Mantenimiento, Talleres y Plantel', N'Dirección de Infraestructura y Servicios Generales', 3, N'Área', 0),
    (N'Panadería', N'Gerencia de Industrias', 3, N'Área', 0),
    (N'Planta de Agua', N'Gerencia de Industrias', 3, N'Área', 0),
    (N'Hortalizas', N'Gerencia de Industrias', 3, N'Área', 0),
    (N'Snack', N'Gerencia de Industrias', 3, N'Área', 0),
    (N'Costura', N'Gerencia de Industrias', 3, N'Área', 0),
    (N'Tienda', N'Gerencia de Industrias', 3, N'Área', 0),
    (N'Apiario', N'Gerencia de Industrias', 3, N'Área', 0),
    (N'Papelería', N'Gerencia de Industrias', 3, N'Área', 0),
    (N'Asuntos Jurídicos', N'Staff Administrativo y Financiero', 3, N'Área', 0),
    (N'Auditoría Interna', N'Staff Administrativo y Financiero', 3, N'Área', 0),
    (N'Asuntos Fiscales', N'Staff Administrativo y Financiero', 3, N'Área', 0),
    (N'Costos', N'Staff Administrativo y Financiero', 3, N'Área', 0),

    -- Desarrollo institucional
    (N'Jefatura de Vinculación con el Medio', N'Dirección de Desarrollo Institucional', 2, N'Departamento', 0),
    (N'Jefatura de Promoción y Admisiones', N'Dirección de Desarrollo Institucional', 2, N'Departamento', 0),
    (N'Jefatura de Identidad Corporativa y Medios', N'Dirección de Desarrollo Institucional', 2, N'Departamento', 0),
    (N'Jefatura de Efectividad e Innovación', N'Dirección de Desarrollo Institucional', 2, N'Departamento', 0),
    (N'Instituto de Misiones', N'Jefatura de Vinculación con el Medio', 3, N'Área', 0),
    (N'Educación Ambiental y Biodiversidad', N'Jefatura de Vinculación con el Medio', 3, N'Área', 0),
    (N'Relaciones Públicas y Recaudación de Fondos', N'Jefatura de Vinculación con el Medio', 3, N'Área', 0),
    (N'Ventas y Admisión', N'Jefatura de Promoción y Admisiones', 3, N'Área', 0),
    (N'Radio ULV', N'Jefatura de Identidad Corporativa y Medios', 3, N'Área', 0),

    -- Plantel Tuxtla Gutiérrez
    (N'Secretaría Académica', N'Dirección Plantel Tuxtla Gutiérrez', 2, N'Departamento', 0),
    (N'Contabilidad', N'Dirección Plantel Tuxtla Gutiérrez', 2, N'Departamento', 0),
    (N'Capellanía', N'Dirección Plantel Tuxtla Gutiérrez', 2, N'Departamento', 0),
    (N'Coordinación de Vida Estudiantil', N'Dirección Plantel Tuxtla Gutiérrez', 2, N'Departamento', 0),
    (N'Coordinación de Contaduría Pública', N'Secretaría Académica', 3, N'Área', 0),
    (N'Coordinación de Enfermería', N'Secretaría Académica', 3, N'Área', 0),
    (N'Coordinación de Pedagogía', N'Secretaría Académica', 3, N'Área', 0),
    (N'Biblioteca', N'Secretaría Académica', 3, N'Área', 0),
    (N'Servicios Escolares', N'Secretaría Académica', 3, N'Área', 0),

    -- Colegio Linda Vista
    (N'Subdirección de Nivel Medio', N'Dirección Colegio Linda Vista', 2, N'Departamento', 0),
    (N'Subdirección de Primaria y Preescolar', N'Dirección Colegio Linda Vista', 2, N'Departamento', 0);

-- Nombres anteriores que cambiaron.
DECLARE @renamed TABLE (OldName NVARCHAR(150) PRIMARY KEY, NewName NVARCHAR(150));
INSERT INTO @renamed VALUES
    (N'Dirección de Infraestructura', N'Dirección de Infraestructura y Servicios Generales'),
    (N'Escuela de Ingeniería en Desarrollo de Software', N'Escuela de Ingeniería');

BEGIN TRANSACTION;

DECLARE @previous TABLE (
    UserUUID UNIQUEIDENTIFIER, Name NVARCHAR(150), TypeID SMALLINT, GroupSince DATETIMEOFFSET(3));
INSERT INTO @previous
SELECT m.UserUUID, g.Name, m.TypeID, m.GroupSince
FROM SaludULV.Members m
INNER JOIN SaludULV.Groups g ON g.GroupID = m.GroupID;

UPDATE SaludULV.Members SET GroupID = NULL, GroupSince = NULL WHERE GroupID IS NOT NULL;

-- El padre ya no tiene que ser del mismo tipo que el hijo.
IF OBJECT_ID(N'SaludULV.FK_Groups_Parent', N'F') IS NOT NULL
    ALTER TABLE SaludULV.Groups DROP CONSTRAINT FK_Groups_Parent;
DELETE FROM SaludULV.Groups;
ALTER TABLE SaludULV.Groups ADD CONSTRAINT FK_Groups_Parent
    FOREIGN KEY (ParentGroupID) REFERENCES SaludULV.Groups (GroupID);

-- Nivel por nivel, para conocer el id de cada padre.
DECLARE @depth INT = 0;
WHILE @depth <= 3
BEGIN
    INSERT INTO SaludULV.Groups (ParentGroupID, TypeID, Name, Description, LevelName, IsJoinable)
    SELECT p.GroupID,
           CASE WHEN t.IsStudent = 1 THEN @student ELSE @employee END,
           t.Name,
           CASE WHEN t.Name = N'Coordinación del Centro LIDER'
                THEN N'Liderazgo y Desarrollo Estudiantil Responsable' END,
           t.LevelName,
           CASE WHEN t.LevelName IN (N'Rectoría', N'Vicerrectoría') THEN 0 ELSE 1 END
    FROM @tree t
    LEFT JOIN SaludULV.Groups p ON p.Name = t.Parent
    WHERE t.Depth = @depth;

    SET @depth += 1;
END

IF (SELECT COUNT(*) FROM SaludULV.Groups) <> (SELECT COUNT(*) FROM @tree)
    THROW 50001, 'No se cargaron todos los grupos', 1;

UPDATE m
SET m.GroupID = g.GroupID, m.GroupSince = p.GroupSince
FROM SaludULV.Members m
INNER JOIN @previous p ON p.UserUUID = m.UserUUID
LEFT JOIN @renamed r ON r.OldName = p.Name
INNER JOIN SaludULV.Groups g ON g.Name = COALESCE(r.NewName, p.Name) AND g.TypeID = p.TypeID;

COMMIT TRANSACTION;

SELECT (SELECT COUNT(*) FROM SaludULV.Groups) AS Grupos,
       (SELECT COUNT(*) FROM @previous) AS TeniaGrupo,
       (SELECT COUNT(*) FROM @previous p
        INNER JOIN SaludULV.Members m ON m.UserUUID = p.UserUUID
        WHERE m.GroupID IS NOT NULL) AS Conservado;
