-- ============================================================================
-- UC-403 · Imagen de los grupos (archivo nuevo)
--
-- Una imagen por grupo, de ULV (SaludULV.Groups) o de actividad
-- (SaludULV.ActivityGroups). Se guarda en la base para que entre en los
-- respaldos y no se pierda al volver a desplegar la API.
--
-- Migración ADITIVA: solo crea una tabla; no modifica ni borra datos. Se puede
-- ejecutar más de una vez. Requiere db_groups.sql.
--   sqlcmd -S localhost -d SaludULV_Test -f 65001 -I -i db_groupImages.sql
--   (-I = QUOTED_IDENTIFIER, necesario para los índices filtrados)
-- ============================================================================

SET QUOTED_IDENTIFIER ON;

IF OBJECT_ID(N'SaludULV.GroupImages', N'U') IS NULL
BEGIN
    CREATE TABLE SaludULV.GroupImages (
        ImageID         INT IDENTITY (1, 1) NOT NULL,
        GroupID         INT NULL,
        ActivityGroupID INT NULL,
        Image           VARBINARY (MAX) NOT NULL, -- JPG 16:9, ya sin metadatos
        Version         CHAR (16)       NOT NULL, -- huella del contenido (caché)
        UpdatedAt       DATETIME2       NOT NULL CONSTRAINT DF_GroupImages_UpdatedAt DEFAULT SYSUTCDATETIME(),

        CONSTRAINT PK_GroupImages PRIMARY KEY (ImageID),
        CONSTRAINT FK_GroupImages_Group FOREIGN KEY (GroupID)
            REFERENCES SaludULV.Groups (GroupID) ON DELETE CASCADE,
        CONSTRAINT FK_GroupImages_ActivityGroup FOREIGN KEY (ActivityGroupID)
            REFERENCES SaludULV.ActivityGroups (ActivityGroupID) ON DELETE CASCADE,
        -- Es de un grupo ULV o de uno de actividad, nunca de los dos.
        CONSTRAINT CK_GroupImages_OneOwner CHECK (
            (GroupID IS NULL AND ActivityGroupID IS NOT NULL) OR
            (GroupID IS NOT NULL AND ActivityGroupID IS NULL))
    );

    CREATE UNIQUE INDEX UX_GroupImages_Group
        ON SaludULV.GroupImages (GroupID) WHERE GroupID IS NOT NULL;
    CREATE UNIQUE INDEX UX_GroupImages_ActivityGroup
        ON SaludULV.GroupImages (ActivityGroupID) WHERE ActivityGroupID IS NOT NULL;
END
