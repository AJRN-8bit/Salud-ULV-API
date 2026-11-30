# Salud ULV · Pasar la base de datos a producción

Lleva la base que ya existe a la misma estructura que la de pruebas, sin borrar
usuarios, roles ni datos antropométricos.

## Antes de empezar

- Un usuario de SQL Server con permiso `db_owner` (y de respaldo).
- Elige una hora de poco uso y **detén la API** mientras migras.
- Abre cada archivo en SSMS o Azure Data Studio, **selecciona la base de
  producción** en la lista de arriba y ejecuta el archivo completo.

## Pasos, en orden

| # | Archivo | Qué hace | Cambia la base |
|---|---|---|---|
| 0 | `00_revision_previa.sql` | Informe OK / AVISO / DETIENE, tablas y columnas | No |
| 1 | `01_respaldo.sql` | Respaldo completo verificado. **Anota la ruta** | No |
| 2 | `02_migracion.sql` | Crea y amplía lo nuevo, borra las tablas viejas de grupos | Sí |
| 3 | `03_grupos.sql` | 94 grupos de ULV y 3 de actividad | Sí |
| 4 | `04_primer_admin.sql` | Escribe la matrícula del primer administrador | Sí |
| 5 | `05_verificacion.sql` | Todo debe decir OK | No |

Si el paso 0 muestra **DETIENE**, no sigas. Guarda sus tres resultados para
revisarlos.

Los pasos 2 y 3 son *todo o nada*: si fallan, no queda nada a medias. Se pueden
repetir sin duplicar datos.

### Ensayo (recomendado)

En `02_migracion.sql` cambia `@SoloSimular BIT = 0` por `1` y ejecútalo: hace todo
y lo deshace. Si termina con "ENSAYO correcto", regresa el valor a `0`.

Mejor aún: restaura el respaldo con otro nombre y haz los seis pasos ahí primero.

### Opciones de `02_migracion.sql`

| Opción | Cuándo ponerla en 1 |
|---|---|
| `@SoloSimular` | Para ensayar |
| `@TengoRespaldo` | Respaldaste de otra forma y el servidor no lo registra |
| `@PermitirBorrarDatos` | Solo si revisaste el DETIENE de datos de personas en tablas viejas y aceptas perderlos |

### Con línea de comandos

Igual para cada archivo (te pedirá la contraseña):

```bash
sqlcmd -S SERVIDOR -d BASE -U USUARIO -C -b -f 65001 -i 00_revision_previa.sql
```

## Después de la base

1. **API.** En sus variables de entorno revisa `CORS_ORIGINS` (dirección del panel
   web) y `TRUST_PROXY=true` (CapRover). Genera y sube la versión nueva:
   ```bash
   npm run build:production
   ```
2. **Web.**
3. **App.** Publícala solo cuando la API ya esté arriba. Las versiones viejas de
   la app pueden dejar de enviar datos: publica la nueva enseguida.

Si la API entra a la base con un usuario que **no** es `db_owner` y tiene permisos
tabla por tabla, dale permisos sobre las nuevas (cambia el nombre del usuario):

```sql
GRANT SELECT, INSERT, UPDATE, DELETE ON SCHEMA::SaludULV TO usuario_de_la_api;
```

## Volver atrás

Restaura el respaldo del paso 1. Se pierde todo lo registrado después de él.

```sql
USE master;
ALTER DATABASE [BASE] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
RESTORE DATABASE [BASE] FROM DISK = N'RUTA_DEL_PASO_1.bak' WITH REPLACE;
ALTER DATABASE [BASE] SET MULTI_USER;
```

## Qué cambia

- **Se amplían** en `Users`: nombre (50), apellidos (80) y correo (254).
- **Tablas nuevas:** `Groups`, `ActivityGroups`, `GroupImages`,
  `AdminRoleChanges`, `WalkActivities`, `RunningActivities`,
  `CyclingActivities`.
- **Columnas nuevas** en `Members`: `ActivityGroupID`, `GroupSince`,
  `ActivityGroupSince`.
- **Se borran:** `Rectory`, `Vicerectory`, `Departments`, `Areas`,
  `AcademicGroups`, `GroupCategories`, `MemberGroups`, `Students`,
  `AcademicSemesters`.
- **No se copian** datos de la base de pruebas (usuarios, actividades ni imágenes
  de grupos). Las imágenes se suben desde la web.

Los `db_*.sql` de la carpeta de arriba son de desarrollo: **no** los ejecutes en
producción (algunos cargan datos de prueba).
