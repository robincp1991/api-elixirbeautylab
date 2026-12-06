# Cheat sheet de operaciones

Ejecuta estos comandos desde la raíz del repositorio en PowerShell. El proyecto fija pnpm `9.10.0`.

## Instalar dependencias

```powershell
pnpm install
```

Cloudflare usa instalación reproducible con:

```powershell
pnpm install --frozen-lockfile
```

## Desarrollo local

```powershell
pnpm exec wrangler dev
```

Abrir la documentación local en `http://localhost:8787/docs`; el esquema OpenAPI está en `http://localhost:8787/openapi.json`.

Para autenticación local, copia `.dev.vars.example` a `.dev.vars` y usa secretos aleatorios distintos. `.dev.vars` está ignorado por Git y no se debe subir.

## Migraciones D1 locales

Ver el estado:

```powershell
pnpm exec wrangler d1 migrations list DB --local
```

Aplicar las migraciones pendientes:

```powershell
pnpm exec wrangler d1 migrations apply DB --local
```

Para cambios futuros, crea una nueva migración numerada en `migrations/`. No reescribas una migración que ya se haya aplicado en un entorno compartido.

## Consultar D1 local

```powershell
pnpm exec wrangler d1 execute DB --local --command "SELECT id, name, slug, price, duration, active FROM services ORDER BY sort_order, id;"
```

## Cargar servicios en D1 local

El archivo `data/services.sql` contiene los 15 registros traducidos. Cárgalos una sola vez porque los IDs ya están incluidos:

```powershell
pnpm exec wrangler d1 execute DB --local --file .\data\services.sql
```

## Cargar FAQs en D1 local

Aplica la migración `0002_create_faqs_table.sql` y carga una vez el seed traducido `data/faqs.sql` (incluye los IDs de origen):

```powershell
pnpm exec wrangler d1 migrations apply DB --local
pnpm exec wrangler d1 execute DB --local --file .\data\faqs.sql
```

Para comprobar el total:

```powershell
pnpm exec wrangler d1 execute DB --local --command "SELECT COUNT(*) AS total FROM services;"
```

Para insertar un servicio individual, usa un `INSERT` como este:

```powershell
pnpm exec wrangler d1 execute DB --local --command "INSERT INTO services (name, slug, category, description, price, duration, active, sort_order, benefits) VALUES ('Glow Facial', 'glow-facial', 'Facials', 'Brightening facial treatment', 160, 75, 1, 1, json_array('Radiance','Hydration'));"
```

`price` es numérico sin `$`; `duration` son minutos o `NULL`; `active` e `is_sample` usan `1` o `0`; `benefits` debe ser JSON válido.

## Crear el primer administrador local

Aplica las migraciones locales y arranca `wrangler dev`. El endpoint de bootstrap solo acepta una creación y requiere el secreto local `ADMIN_BOOTSTRAP_TOKEN`. Llama este endpoint desde PowerShell; **no pongas ese secreto en el panel ni en código del navegador**:

```powershell
$bootstrapToken = ((Get-Content .dev.vars | Where-Object { $_ -like 'ADMIN_BOOTSTRAP_TOKEN=*' }) -replace '^ADMIN_BOOTSTRAP_TOKEN=', '')
$adminEmail = Read-Host 'Admin email'
$adminPassword = Read-Host 'Admin password' -AsSecureString
$plainAdminPassword = [System.Net.NetworkCredential]::new('', $adminPassword).Password
$body = @{ name = 'Elixir Admin'; email = $adminEmail; password = $plainAdminPassword } | ConvertTo-Json -Compress
Invoke-RestMethod -Method Post -Uri 'http://localhost:8787/api/v1/auth/bootstrap-admin' -Headers @{ 'x-admin-bootstrap-token' = $bootstrapToken } -ContentType 'application/json' -Body $body
Remove-Variable bootstrapToken, adminPassword, plainAdminPassword, body
```

Después inicia sesión desde el panel con `POST /api/auth/sign-in/email`. El registro público queda bloqueado; un admin autenticado puede crear cuentas cliente con `POST /api/v1/admin/clients`. Los clientes pueden iniciar sesión, pero solo el rol `admin` puede modificar Services.

## Cambiar contraseña del administrador local

Con `wrangler dev` ejecutándose y desde la raíz del repositorio:

```powershell
.\scripts\change-admin-password.ps1
```

El script pide correo, contraseña actual y nueva contraseña dos veces. Las contraseñas se solicitan como entrada segura, se envían al servidor indicado y no se guardan en archivos. Al terminar, Better Auth revoca las demás sesiones. Para producción, pasa tanto la URL de la API como el origen del panel, por ejemplo `-BaseUrl 'https://api.elixirbeautylab.com' -Origin 'https://admin.elixirbeautylab.com'`.

## Validar cambios

```powershell
pnpm exec tsc --noEmit
pnpm exec vitest run --config tests/vitest.config.mts
pnpm exec wrangler deploy --dry-run
```

Para ejecutar solo las pruebas de Services:

```powershell
pnpm exec vitest run --config tests/vitest.config.mts tests/integration/services.test.ts
```

## D1 remota y despliegue

Las operaciones siguientes apuntan a producción. Úsalas cuando ya quieras actualizar D1 remota o desplegar.

Configura los secretos de producción una vez, usando valores aleatorios distintos de los locales:

```powershell
pnpm exec wrangler secret put BETTER_AUTH_SECRET
pnpm exec wrangler secret put ADMIN_BOOTSTRAP_TOKEN
```

El primer admin se crea una sola vez llamando a `POST https://api.elixirbeautylab.com/api/v1/auth/bootstrap-admin` con el header `x-admin-bootstrap-token` y el cuerpo `{ "name": "...", "email": "...", "password": "..." }`. No guardes ni envíes esos valores en Git.

Ver el estado de migraciones remotas:

```powershell
pnpm exec wrangler d1 migrations list DB --remote
```

Aplicar migraciones pendientes en D1 remota:

```powershell
pnpm exec wrangler d1 migrations apply DB --remote
```

La migración `0003_create_business_hours_table.sql` crea la tabla y carga los siete días iniciales. Después del despliegue, el admin puede actualizar el horario completo desde `/hours`; no se necesita importar un seed aparte.

Cargar el archivo de servicios en D1 remota, solo después de haberlo cargado localmente y revisado:

```powershell
pnpm exec wrangler d1 execute DB --remote --file .\data\services.sql
```

Desplegar el Worker sin ejecutar hooks de pnpm:

```powershell
pnpm exec wrangler deploy
```

El proyecto define el hook `predeploy` para aplicar migraciones remotas. Para controlar claramente el orden, aplica las migraciones con el comando anterior y despliega después con `pnpm exec wrangler deploy`.
