# Modo restaurantero — comandas, impresión y límites de tráfico

> **Estado actual:** el sistema anterior de empleados con PIN y sesión del
> dueño en cada teléfono se retiró en la migración 106. El acceso vigente de
> empleados usa **passkeys (WebAuthn) + vinculación por QR** y sesión cookie
> HttpOnly de 30 días deslizantes (migración 107). Cada empleado tiene su propia
> identidad y rol; la cuenta Supabase del dueño nunca se comparte con el
> teléfono del empleado. Este documento resume el acceso y lo vigente del modo
> restaurantero (comandas, cocina, impresión y tráfico).

## 0. Acceso de empleados con passkeys (migración 107)

- **Alta**: el dueño/gerente crea al empleado en Ajustes → Negocio → Empleados
  (nombre + rol). No hay PIN ni contraseña.
- **Vinculación (una vez por teléfono)**: desde la tarjeta del empleado se genera
  un QR de un solo uso (10 min, token de 256 bits guardado como SHA-256). El
  empleado lo abre en su teléfono (`/vincular#t=...`) y activa Face ID / huella:
  el navegador crea una passkey WebAuthn y el backend guarda solo su clave
  pública (`empleado_credenciales`).
- **Login diario**: `/login` → “Soy empleado” → `/empleado` → un toque y Face ID.
  La passkey es descubrible (sin escribir negocio, usuario ni PIN); el backend
  emite la cookie HttpOnly `nezzura_empleado_sesion` (SameSite=Lax; Secure en
  producción; `api.nezzura.digital` y `productos.nezzura.digital` comparten
  sitio). Duración: 30 días deslizantes (`EMPLEADO_SESION_DIAS`).
- **Roles y permisos**: `roles_tenant` restaurado; los permisos se exigen en
  cada request (`dependencies.py`). Cambiar el rol aplica al siguiente request;
  desactivar/eliminar al empleado o revocar un dispositivo invalida sus sesiones
  al instante.
- **Dispositivos**: el dueño/gerente ve los teléfonos vinculados de cada
  empleado y puede revocarlos. Si el empleado cambia de teléfono, se revoca el
  anterior y se genera un QR nuevo.
- **Rutas públicas**: `/login`, `/empleado`, `/vincular`, catálogo y OAuth. El
  middleware solo usa una bandera no sensible `nezzura_empleado=1` para dejar
  navegar; la autorización real vive en la cookie HttpOnly y el backend.
- **Límites y abuso**: `/auth/empleado/*` tiene rate limit por IP
  (`AUTH_PUBLICO_POR_MINUTO=60` por minuto, tabla `auth_rate_minuto` de la
  migración 108; 429 `LIMITE_TRAFICO`). Las peticiones con cookie de empleado
  cuentan al bucket `api` del tenant. Si el enlace del QR se abre dentro de
  WhatsApp/Instagram/otra app, el WebView no permite passkeys: la pantalla pide
  abrirlo en Chrome/Safari y ofrece copiar el enlace sin consumir el token.

## 1. Comandas y cocina

- `mesa_items.enviado_en` (migración 091): marca los renglones ya impresos en
  cocina. `POST /mesas/{id}/enviar-cocina` devuelve solo los pendientes
  (`enviado_en IS NULL`) y los marca en la misma operación, para que "Enviar a
  cocina" nunca cocine dos veces el mismo platillo.
- Reimprimir comanda: reenvía todos los renglones actuales de la mesa sin
  duplicar la marca de enviado.
- `mesas.mesero_nombre`: snapshot de quién abrió la orden para tickets de
  cocina/cuenta; se limpia al liberar la mesa. La migración 106 pone en `NULL`
  los nombres históricos porque ya no existe nómina de empleados.
- Vistas del POS restaurante: Mesas (parrilla), Cocina (solo lectura) y Menú
  (grid + carrito), según los módulos activos del giro.
- Cobro de mesa: al cobrar, el backend recibe `mesa_id`, registra la venta y
  libera la mesa en la misma transacción; el frontend imprime el recibo.

## 2. Impresión

Todo se imprime con el diálogo del navegador (`window.print`) desde un iframe
oculto (`src/lib/ticket.ts`), sin hardware ESC/POS:

- Formato CSS `@page { size: 80mm auto }`, ancho útil 74 mm, monoespaciado y
  solo negro.
- Un iframe de impresión a la vez; se limpia tras `onafterprint` y con timeout
  de seguridad.
- Todo texto dinámico se escapa con `escaparHtml`.

Funciones de `src/lib/ticket.ts`:

| Función | Uso |
|---|---|
| `imprimirComanda({ negocio, mesaNombre, mesero, items, reimpresion })` | Comanda de cocina sin precios; recibe los renglones pendientes o todos al reimprimir. |
| `imprimirCuenta({ negocio, mesaNombre, mesero, items })` | Pre-cuenta de la mesa con total. |
| `imprimirRecibo({ negocio, nTicket, mesaNombre, mesero, items, total, propina, metodoPago, recibido, cambio, clienteNombre })` | Recibo automático al cobrar una mesa. |

El recibo automático se dispara solo en cobros de mesa (`mesaCobrando` +
`res.mesa_nombre`); el POS clásico de tienda no cambia.

## 3. Límites de tráfico uniformes (migración 093)

Todos los negocios comparten la misma política. Los contadores viven en
Postgres (`trafico_minuto` y `trafico_dia`, con RLS por tenant) y las ventanas
son en UTC.

| Bucket | Default minuto | Default día | Qué cuenta |
|---|---|---|---|
| `api` | 300 | 30,000 | Cada request autenticada con JWT válido |
| `mcp` | 120 | 10,000 | Llamadas POST reales al servidor MCP por tenant; además conserva la cuota diaria y ráfaga por clave |
| `catalogo` | 180 | 20,000 | `GET /public/catalogo/{slug}` tras resolver el tenant |

- Los buckets son independientes.
- Al exceder un límite se responde **429** con `Retry-After` y cuerpo con
  `codigo: "LIMITE_TRAFICO"`, bucket, motivo y `reintentar_en`.
- Fail-open: si falla el contador, la solicitud sigue y se registra el error.
- `GET /trafico/uso` devuelve el desglose por bucket.
- Variables: `TRAFICO_API_POR_MINUTO`, `TRAFICO_API_POR_DIA`,
  `TRAFICO_MCP_POR_MINUTO`, `TRAFICO_MCP_POR_DIA`,
  `TRAFICO_CATALOGO_POR_MINUTO`, `TRAFICO_CATALOGO_POR_DIA`,
  `TRAFICO_MCP_CLAVE_POR_MINUTO`.
- UI: `TrafficMeter` en sidebar/móvil y `CardTrafico` en
  Personalización → Negocio.

## 4. Cambios de datos relevantes

- **091** — `mesa_items.enviado_en` + índice parcial de pendientes;
  `mesas.mesero_nombre`. (También creó `empleados`, eliminada en 106.)
- **092 / 094 / 096 / 099** — crearon `roles_tenant`, sesiones de empleado,
  permisos y modo empleados; **todo eso quedó eliminado por la migración 106**.
- **093** — `trafico_minuto`, `trafico_dia` y columnas de ráfaga por clave MCP.
- **095** — revoca `ALL` sobre tablas, secuencias y funciones de `public` a
  `anon` y `authenticated`; Postgres del backend sigue siendo el único acceso.
  Supabase Auth sigue funcionando (esquema `auth`) para la cuenta del dueño.
- **106** — elimina `sesiones_empleado`, `empleados`, `roles_tenant` y las
  columnas `tenants.modo_empleados` / `tenants.empleado_sesion_horas`; limpia
  `mesas.mesero_nombre`.

- **107** — restaura `roles_tenant` y crea `empleados` (sin PIN),
  `empleado_credenciales` (passkeys), `empleado_invitaciones` (QR de un solo
  uso), `desafios_empleado` (retos WebAuthn efímeros) y `sesiones_empleado`
  (cookie opaca de 30 días). RLS deny-all y sin grants a `anon`/`authenticated`
  en las tablas de autenticación.
- **108** — `auth_rate_minuto (clave SHA-256 de IP, ventana, conteo)` para el
  límite de 60 intentos/minuto por IP en `/auth/empleado/*`; RLS deny-all y sin
  grants a `anon`/`authenticated`.

### Endpoints vigentes

- `GET /auth/empleado/yo`, `POST /auth/empleado/salir`; públicos:
  `POST /auth/empleado/vincular/opciones|verificar` y
  `POST /auth/empleado/passkey/opciones|verificar`.
- `GET/POST /empleados/`, `PATCH/DELETE /empleados/{id}`,
  `POST /empleados/{id}/invitaciones`,
  `GET /empleados/{id}/dispositivos`,
  `DELETE /empleados/{id}/dispositivos/{credencial_id}`.
- `GET/POST /roles/`, `PATCH/DELETE /roles/{id}`.
- `POST /mesas/{id}/enviar-cocina` → `{ ok, mesa_id, enviados: ItemMesa[] }`.
- `POST /mesas/{id}/items` acepta `mesero_nombre` opcional en la raíz del body.
- `GET/PATCH /inventario/me` (perfil: identidad, contacto, clientes, puntos,
  zona horaria, etc., sin campos de empleados).
- `GET /trafico/uso`, `GET /almacenamiento/uso`.
- `PATCH /mcp/conexion/claves/{id}` acepta `limite_llamadas_minuto`.
- Los endpoints de negocio exigen sesión válida (JWT del dueño o cookie de
  empleado) y, cuando aplica, el permiso del rol mediante los envoltorios de
  `dependencies.py` (`requiere_*_tenant`). `tests/test_autorizacion_endpoints.py`
  audita estáticamente que ningún endpoint de negocio quede sin dependencia.

Contratos vigentes: `backend/contracts/mesas.contract.json`,
`backend/contracts/trafico.contract.json`,
`backend/contracts/inventario.contract.json` y `backend/contracts/README.md`.

## 5. Archivos clave

**Backend**
- `migrations/091_empleados_y_comanda.sql` (vigente: comanda; su tabla de
  empleados fue eliminada en 106).
- `migrations/093_limites_trafico.sql`, `095_cerrar_postgrest_datos.sql`,
  `106_eliminar_empleados_actuales.sql`, `107_empleados_passkeys_y_roles.sql`.
- `database/mesas.py`, `routers/mesas.py`, `schemas/mesas.py`,
  `database/ventas.py` (libera la mesa al cobrar).
- `database/trafico.py`, `routers/trafico.py`.
- `database/empleados.py`, `database/roles.py`, `database/auth_empleado.py`.
- `routers/empleados.py`, `routers/roles.py`, `routers/auth_empleado.py`.
- `schemas/empleados.py`, `schemas/roles.py`, `migrations/107_empleados_passkeys_y_roles.sql`,
  `migrations/108_rate_limit_auth_publico.sql`, `database/auth_rate_limit.py`.
- `database/tenants.py`, `schemas/inventario.py`.
- `dependencies.py`, `main.py`.
- `tests/test_autorizacion_endpoints.py`.
- `database/catalogo.py`, `muse/auth.py`, `database/mcp_claves.py`,
  `database/oauth_mcp.py`, `routers/mcp_conexion.py`.

**Frontend**
- `src/lib/ticket.ts`.
- `src/components/mesas/PosRestaurante.tsx`, `PanelMesa.tsx`,
  `ParrillaMesas.tsx`, `VistaCocina.tsx`.
- `src/hooks/useMesas.ts`, `src/hooks/usePosCarrito.ts`.
- `src/app/empleado/page.tsx`, `src/app/vincular/page.tsx`,
  `src/contexts/EmpleadoContext.tsx`, `src/lib/webauthn.ts`,
  `src/lib/sesion-empleado.ts`, `src/lib/api/authEmpleado.ts`,
  `src/lib/api/empleados.ts`, `src/lib/api/roles.ts`,
  `src/components/empleados/*`, `src/components/personalizacion/CardEmpleados.tsx`.
- `src/types/trafico.ts`, `src/hooks/useTrafico.ts`,
  `src/components/ui/TrafficMeter.tsx`,
  `src/components/personalizacion/CardTrafico.tsx`.
- `src/components/AppShell.tsx`, `src/contexts/TenantContext.tsx`,
  `src/hooks/usePersonalizacionCuenta.ts`,
  `src/components/personalizacion/CardMiNegocio.tsx`,
  `src/app/personalizacion/page.tsx`.

## 6. Modo offline

- Las comandas locales guardan `mesero_nombre` y `enviado_en` igual que el
  backend; el cobro local devuelve `mesa_nombre` para el recibo automático.
- El tráfico no tiene medidor local: `useTrafico` se deshabilita y los
  medidores no se renderizan.
- El modo offline no tiene autorización de servidor (vive en IndexedDB/SQLite).
  No hay empleados/roles locales: al retirarse el sistema anterior tampoco se
  guardan ya claves `pos_roles_local:*` / `pos_empleados_local:*` nuevas, y las
  versiones previas las limpian al montar.

## 7. Límites conocidos / siguientes pasos

- Sin hardware ESC/POS ni impresión silenciosa: siempre pasa por el diálogo del
  navegador.
- Sin división de mesas/cuentas separadas ni unión de mesas.
- Cocina sin pantalla interactiva propia: `VistaCocina` es de solo lectura.
- El acceso de empleados con passkeys y dispositivos vinculados funciona solo
  con conexión (la cookie y la verificación WebAuthn viven en el servidor); el
  modo offline no ofrece login de empleados.
