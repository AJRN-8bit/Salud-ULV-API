
## Ruta del archivo .env.example
[Ejemplo de variables de ambiente](.env.example)

## Ruta de configuración de fastify
[Ruta](src/features/server/fastifiy.ts)

## Ruta de configuración de database
[Ruta](src/features/external/mssql/config.ts)


## Actividades individuales y progreso de grupos (UC-402)

**Migración:** [db_activities.sql](db_activities.sql). **Borra** las tablas de sumatoria semanal; respalda antes. Requiere `db_groups.sql`.

| Método | Ruta | Uso |
|---|---|---|
| POST | `/exercise/{walk,running,cycling}` | Guarda una actividad; repetirla no la duplica. 422 si la velocidad promedio es imposible |
| DELETE | `/exercise/{walk,running,cycling}/:activityID` | Borra una actividad propia |
| GET | `/groups/me` | Mis grupos con las cifras de la semana y el mes en curso (hora del centro de México) y el total diario del grupo |

Las sumas de un grupo solo cuentan lo hecho desde que la persona está en él.

**Datos de prueba:** [db_groups_testData.sql](db_groups_testData.sql). **Pruebas de punta a punta:** `E2E_DB_NAME=SaludULV_Test_CI npm run test:e2e`.

## Datos personales (UC-502)

Sin migración: usa `Gender`, `DateOfBirth` y `Age` de `SaludULV.Members`. Requiere sesión y rol `Member`; la persona sale del token.

| Método | Ruta | Uso |
|---|---|---|
| GET | `/user/personal-info` | `data: { gender, dateOfBirth, age }`; `null` en lo no ingresado. La edad se calcula al consultar |
| PUT | `/user/personal-info` | `{ "gender": "male" o "female", "dateOfBirth": "AAAA-MM-DD" }`. Se puede repetir para cambiarlos. 400 formato inválido; 422 `INVALID_BIRTH_DATE` si la edad no está entre 5 y 120 |

## Panel web: consulta de usuarios

| Método | Ruta | Notas |
| --- | --- | --- |
| GET | `/admin/users` | Solo rol `Admin` (401 sin token, 403 sin el rol). Solo lectura. `data` es una lista con `userCode`, `firstname`, `surname`, `lastname`, `gender`, `dateOfBirth`, `age` (calculada al consultar), `memberType` (`Employee`/`Student`), `groupID`, `groupName` y `registeredAt`; lo no ingresado es `null`. No incluye correo ni identificadores internos |

| GET | `/admin/groups` | Solo rol `Admin`. Árbol completo de grupos activos (empleados y estudiantes): `groupID`, `parentGroupID`, `typeID`, `name`, `levelName`, `isJoinable` |
| GET | `/admin/groups/memberships` | Solo rol `Admin`. Solo lectura (UC-501 web). Una fila por persona que está en algún grupo: `userCode`, `groupID`, `groupSince`, `activityGroupID` y `activityGroupSince`; las fechas en ISO 8601 y `null` si no se registraron (se cuenta todo su historial) |
| GET | `/admin/anthropometrics` | Solo rol `Admin`. Solo lectura. Todos los registros antropométricos, del más reciente al más antiguo: `anthropometricID`, `userCode`, `firstname`, `surname`, `lastname`, `gender`, `dateOfBirth`, `age` (actual), `memberType`, `groupID`, `groupName`, `height` (cm), `weight` (kg), `smm` (kg), `fatMass` (kg), `bodyFatPercentage` (%), `bmi` (kg/m²), `whr` y `registeredAt`. Los avanzados en 0 significan sin dato |
| POST | `/admin/users/detail` | Solo rol `Admin`. Solo lectura (se usa POST para que la matrícula no quede en direcciones ni registros). Cuerpo: `{ userCode }` (1 a 10 caracteres). `data` es `{ user, anthropometrics, activities: { walk, running, cycling } }` de esa persona; `user` trae los campos de `/admin/users` más `email`. 404 `{ error: "User not found" }` si no existe; 400 si el cuerpo no es válido |

La web necesita su origen en `CORS_ORIGINS`.

### Grupos según el organigrama

`db_groups_orgchart.sql` reemplaza los grupos iniciales por los del organigrama. Un grupo puede colgar de otro de distinto tipo (las escuelas, de estudiantes, cuelgan de un departamento de empleados). `GET /groups/get/:memberType` entrega solo los grupos de ese tipo, colgados de su superior más cercano del mismo tipo (el estudiante recibe las escuelas como raíces). Se puede unir a cualquier grupo con `isJoinable` (dirección o más abajo), aunque tenga subáreas; Rectoría y las vicerrectorías solo agrupan.

## Imagen de los grupos y periodo año (UC-403 / UC-402)

**Migración:** [db_groupImages.sql](db_groupImages.sql) (solo agrega una tabla; ejecutar con `sqlcmd -I`).

| Método | Ruta | Uso |
|---|---|---|
| GET | `/groups/images/:kind/:id` | Con sesión. `kind`: `ulv` o `activity`. Devuelve el JPG propio o, en un grupo ULV, el del superior más cercano. 404 `IMAGE_NOT_FOUND` |
| GET | `/admin/groups/images` | Solo `Admin`. Imágenes propias: `{ kind, id, version }` |
| PUT | `/admin/groups/images/:kind/:id` | Solo `Admin`. Cuerpo: el JPG (`Content-Type: image/jpeg`), 16:9, de 320 a 1280 px de ancho y hasta 400 KB. Se guarda sin metadatos. 404, 413, 415 o 422 `INVALID_IMAGE` |
| DELETE | `/admin/groups/images/:kind/:id` | Solo `Admin`. Quita la imagen propia |

`GET /groups/me` agrega en cada grupo `image` (`{ id, version }` o `null`; `id` es el grupo del que viene), `year`, `monthlySeries` (total del grupo por mes) y la cifra `year` en `totals` y `effort`. Son campos nuevos: las versiones anteriores de la app los ignoran.

**Producción:** respaldar, ejecutar la migración, desplegar la API y después la web y la app. Sin la tabla, los grupos se muestran sin imagen, pero subirlas falla.

## Pruebas

```bash
npm test                                           # unitarias y de rutas (repositorios en memoria)
E2E_DB_NAME=SaludULV_Test npm run test:e2e         # app (Flutter) → API → SQL Server
```

La prueba de punta a punta crea la base indicada si no existe (el nombre debe contener `Test`; nunca usa la de `.env`), levanta la API sobre ella, ejecuta la prueba de Flutter de `../salud_ulv_app/test/e2e` y compara lo guardado en SQL Server. Elimina solo el usuario de prueba que crea.

`tests/e2e/httpRequests.e2e.test.ts` toma las consultas `POST /exercise/weekly-summary/*` de `httpRequests.http` (comentadas o no), las envía a la API y comprueba las filas guardadas en la base de prueba; así los ejemplos del archivo se mantienen válidos.


## Inicio de sesión, registro y OTP (corrección de noviembre 2026)

Problemas que veían los usuarios y su causa (comprobados con SQL Server real, ver `tests/e2e/authScenarios.e2e.test.ts`):

| Síntoma | Causa | Corrección |
| --- | --- | --- |
| Login/registro fallaban "a algunos" (500) | Los repositorios abrían y **cerraban el mismo pool** en cada consulta; con 2+ peticiones a la vez una cerraba el pool de la otra (30 logins simultáneos: 25 errores) | `SharedConnectionPool` (`features/external/mssql/config.ts`): el pool queda abierto; `close()` ya no lo destruye |
| Cuenta existente que ya no deja registrar ni entrar bien | El alta eran 3 llamadas sueltas; si fallaba la 2ª quedaba un usuario **sin rol ni tipo** (token con `roles: null`) | Alta en **una transacción** (`registerAccount`); al iniciar sesión/renovar, una cuenta sin rol recibe `Member` y sin fila de miembro recibe una vacía (`ensureMemberAccess`, nunca otorga Admin) |
| Registro con error 500 "No fue posible crear la cuenta" | Las columnas de `Users` miden Nombre 15 / Apellido 25 / 2º apellido 25 / Correo 50, y la API aceptaba 50/80/80/254 | La API lee las medidas reales de la base y responde `400 {"error":"Field too long","field":"firstname","maxLength":15}`; [db_widenUserColumns.sql](db_widenUserColumns.sql) amplía las columnas (lo ejecuta quien administra la BD) |
| Código de verificación que no llega | Cada envío iniciaba sesión en el proveedor (sin reutilizar el token), un fallo pasajero no se reintentaba y la API podía tardar 20 s mientras la app se rendía a los 10 s | `OtpService`: token del proveedor reutilizado 20 min, un reintento (401/403/429/5xx/red) y presupuesto total de 12 s |
| Matrícula/correo "no válido" aunque existe | Espacios/caracteres invisibles al pegar y comparaciones que dependían de la colación de la BD; `findByCode` usaba `userCode` (falla en BD que distingue mayúsculas) | Se normaliza la entrada y se compara sin distinguir mayúsculas (`COLLATE Latin1_General_100_CI_AS`); identificadores corregidos |

Cuentas ya dañadas: [db_authDiagnostics.sql](db_authDiagnostics.sql) las lista (solo consulta) y trae una reparación opcional comentada.

Pruebas: `npm test` (unitarias) y `E2E_DB_NAME=SaludULV_Test npm run test:e2e`. `authScenarios.e2e.test.ts` se puede repetir en bases con otra colación (p. ej. una que distinga mayúsculas) creando la base con `COLLATE` y pasando su nombre en `E2E_DB_NAME`.

## Límites de peticiones

### Código por correo

`POST /auth/otp/send` y `POST /auth/otp/verify` tienen límite (`src/features/server/middleware/otpRateLimit.ts`, constante `OTP_LIMITS`):

| Qué | Máximo |
| --- | --- |
| Envíos al mismo correo | 5 en 15 min y 15 al día |
| Envíos desde la misma IP | 100 en 15 min |
| Verificaciones del mismo correo (un código correcto reinicia la cuenta) | 10 en 15 min |
| Verificaciones desde la misma IP | 300 en 15 min |

Al pasar el límite responde `429 {"error":"Too many requests","retryAfter":600}` (segundos) con el encabezado `Retry-After`, sin llamar al proveedor. Un fallo del proveedor no se le cuenta al correo.

### Inicio de sesión

`POST /auth/login` cuenta solo los intentos fallidos (`server/middleware/loginRateLimit.ts`, constante `LOGIN_LIMITS`), en 15 min: 10 por cuenta e IP, 50 por cuenta y 100 por IP. Al pasar el límite responde el mismo `429`, aunque la contraseña sea correcta; al iniciar sesión se olvidan los fallos de la cuenta. El correo y la matrícula se cuentan por separado.

### Proxy y memoria

Detrás de un proxy hay que poner `TRUST_PROXY=true` para que funcione el límite por IP; se usa la última dirección de `X-Forwarded-For`. Los contadores están en memoria: se reinician con la API y suponen una sola instancia.

## Rol de administrador (UC-003)

**Antes de desplegar** hay que ejecutar [db_adminRoles.sql](db_adminRoles.sql) (crea `SaludULV.AdminRoleChanges`, el historial; no cambia datos). El primer administrador se asigna a mano; el script trae el ejemplo.

`POST /admin/users/role` (solo Admin) con `{"userCode":"123456","admin":true}` da o quita el rol. Responde `200 {data:{userCode,isAdmin}}`, `404` si la matrícula no existe, `403` si quien lo pide ya no es admin y `409` si intenta quitarse el rol a sí mismo o dejar al sistema sin administradores. Quién hace el cambio sale del token. `POST /admin/users/detail` ahora incluye `user.isAdmin`.

El rol `Admin` del token ya no basta: `authenticateRequest` lo confirma en la base en cada petición que lo traiga, así a quien se le quita pierde el acceso al momento. `DELETE /auth/deleteAcc` responde `409` si es la cuenta del único administrador.
