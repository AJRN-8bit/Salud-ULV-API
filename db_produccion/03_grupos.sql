-- ============================================================================
-- 03 · GRUPOS: los 94 grupos de ULV del organigrama (voto G-0036-25) y los 3
--      grupos de actividad, tal como están en la base de pruebas.
--
-- Va después de 02_migracion.sql. Sirve también para replicarlos en otra base.
--
-- Es TODO O NADA y se puede ejecutar más de una vez: agrega los que faltan y
-- acomoda los de esta lista (de quién dependen, nivel y si se puede unir).
-- No borra grupos, no quita a nadie de su grupo ni toca las imágenes.
--
-- El archivo es UTF-8. Con sqlcmd usa -f 65001 (si no, los acentos se dañan; el
-- script lo detecta y se detiene).
-- ============================================================================

SET NOCOUNT ON;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 30000;
SET ANSI_NULLS, ANSI_PADDING, ANSI_WARNINGS, ARITHABORT, CONCAT_NULL_YIELDS_NULL, QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;

DECLARE @msg NVARCHAR(2000);

BEGIN TRY
    IF LEN(N'áéíóú') <> 5 OR UNICODE(N'í') <> 237
        THROW 50000, N'El archivo se leyo con otra codificacion. Abrelo como UTF-8 (sqlcmd: -f 65001).', 1;

    IF OBJECT_ID(N'SaludULV.Groups', N'U') IS NULL OR OBJECT_ID(N'SaludULV.ActivityGroups', N'U') IS NULL
        THROW 50000, N'Primero ejecuta 02_migracion.sql.', 1;

    DECLARE @student  SMALLINT = (SELECT TypeID FROM SaludULV.MemberType WHERE Name = N'Student');
    DECLARE @employee SMALLINT = (SELECT TypeID FROM SaludULV.MemberType WHERE Name = N'Employee');

    -- Nombre, grupo del que depende, nivel del árbol, tipo de nivel y si es de estudiantes.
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

    DECLARE @activity TABLE (Name NVARCHAR(150), Description NVARCHAR(500), ActivityType NVARCHAR(10));
    INSERT INTO @activity VALUES
        (N'Running', N'Para quienes salen a correr.', N'running'),
        (N'Caminata', N'Para quienes caminan.', N'walk'),
        (N'Ciclismo', N'Para quienes andan en bicicleta.', N'cycling');

    BEGIN TRANSACTION;

    -- Nombres anteriores que cambiaron (solo si venían de db_groups.sql).
    UPDATE g SET g.Name = r.NewName
    FROM SaludULV.Groups g
    INNER JOIN (VALUES
        (N'Dirección de Infraestructura', N'Dirección de Infraestructura y Servicios Generales'),
        (N'Escuela de Ingeniería en Desarrollo de Software', N'Escuela de Ingeniería')) r(OldName, NewName)
        ON r.OldName = g.Name
    WHERE NOT EXISTS (SELECT 1 FROM SaludULV.Groups x WHERE x.Name = r.NewName);

    -- Nivel por nivel, para conocer el id de cada padre.
    DECLARE @depth INT = 0, @added INT = 0;
    WHILE @depth <= 3
    BEGIN
        UPDATE g
        SET g.ParentGroupID = p.GroupID,
            g.TypeID = CASE WHEN t.IsStudent = 1 THEN @student ELSE @employee END,
            g.LevelName = t.LevelName,
            g.IsJoinable = CASE WHEN t.LevelName IN (N'Rectoría', N'Vicerrectoría') THEN 0 ELSE 1 END
        FROM SaludULV.Groups g
        INNER JOIN @tree t ON t.Name = g.Name
        LEFT JOIN SaludULV.Groups p ON p.Name = t.Parent
        WHERE t.Depth = @depth;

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
        WHERE t.Depth = @depth
          AND NOT EXISTS (SELECT 1 FROM SaludULV.Groups g WHERE g.Name = t.Name);
        SET @added += @@ROWCOUNT;

        SET @depth += 1;
    END

    INSERT INTO SaludULV.ActivityGroups (Name, Description, ActivityType)
    SELECT a.Name, a.Description, a.ActivityType FROM @activity a
    WHERE NOT EXISTS (SELECT 1 FROM SaludULV.ActivityGroups g WHERE g.Name = a.Name);

    -- Todos presentes, una sola vez y colgando de quien corresponde.
    IF (SELECT COUNT(*) FROM @tree) <> 94
       OR (SELECT COUNT(*) FROM @tree t
           INNER JOIN SaludULV.Groups g ON g.Name = t.Name
           LEFT JOIN SaludULV.Groups p ON p.GroupID = g.ParentGroupID
           WHERE ISNULL(p.Name, N'') = ISNULL(t.Parent, N'')) <> 94
        THROW 50001, N'El árbol de grupos no quedó como la lista (¿hay nombres repetidos?).', 1;

    COMMIT TRANSACTION;

    PRINT N'Grupos listos. Agregados: ' + CAST(@added AS NVARCHAR(10));

    SELECT (SELECT COUNT(*) FROM SaludULV.Groups) AS GruposULV,
           (SELECT COUNT(*) FROM SaludULV.ActivityGroups) AS GruposDeActividad;

    -- Grupos que están en la base y no en esta lista (se dejan como están).
    SELECT g.GroupID, g.Name AS GrupoFueraDeLaLista
    FROM SaludULV.Groups g
    WHERE NOT EXISTS (SELECT 1 FROM @tree t WHERE t.Name = g.Name);
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    SET @msg = N'NO SE CARGÓ NADA. Línea ' + CAST(ERROR_LINE() AS NVARCHAR(10)) + N': ' + ERROR_MESSAGE();
    THROW 50000, @msg, 1;
END CATCH
