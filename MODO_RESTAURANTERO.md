# Modo restaurantero — Empleados, roles configurables, comandas y límites de tráfico

Guía del flujo implementado (migraciones **091** a **095**, backend +
frontend). Nació para el escenario que pidió el dueño:

> "Mis meseros entran a la tablet con su PIN, toman pedidos y cobran. La cocina
> nunca toca el sistema: solo recibe el papel de la comanda. El mesero también
> puede imprimir la cuenta completa de la mesa."

Después se generalizó a **cualquier giro y plan** con roles editables por
negocio, un interruptor `modo_empleados` y límites de tráfico uniformes.

## 1. Qué resuelve

Antes el POS restaurante tenía **una sola sesión** (la del dueño en Supabase):
cualquiera en la tablet podía ver Cocina, cancelar órdenes o tocar ajustes, y
la cocina tenía que consultar la pantalla de VistaCocina. Ahora:

- **Empleados con PIN** sobre la tablet ya autenticada con el JWT del negocio —
  patrón *device code + employee passcode* de Square/Toast. Con
  `modo_empleados = true` el backend emite una **sesión opaca** al validar el PIN
  y autoriza cada endpoint según los permisos del rol (fase 4, migraciones
  094/095).
- **Roles configurables por tenant** (`roles_tenant`): nombre, permisos
  funcionales, secciones de interfaz en orden y pantalla de inicio. Se siembran
  por giro (`restaurante`, `tienda`, `servicios`) y se editan desde la UI.
- **Interruptor `tenants.modo_empleados`** en Personalización → Negocio, usable
  en cualquier giro y plan. Apagado: POS clásico sin PIN. Encendido: la tablet
  exige empleado/PIN al abrir. Apagarlo **conserva** empleados y roles.
- **Comanda de cocina impresa** (80 mm) por el mesero: la cocina trabaja del
  papel y nunca inicia sesión.
- **Envío incremental**: "Enviar a cocina" solo imprime los platillos nuevos
  (pendientes), así un segundo round no vuelve a cocinar lo ya enviado.
- **Cuenta de mesa** (pre-ticket) impresa a demanda desde el panel de la mesa.
- **Recibo automático** al cobrar una mesa.
- **Snapshot de quién abre la mesa** (`mesero_nombre`) para el ticket y la
  vista del gerente.
- **Límites de tráfico uniformes** (API, MCP y catálogo público) con contadores
  durables en Postgres y medidores en la UI (migración 093).

## 2. Modo empleados y roles configurables

### Interruptor por negocio (migración 092)

- Columna `tenants.modo_empleados BOOLEAN NOT NULL DEFAULT false`.
- Se lee/escribe con `GET/PATCH /inventario/me` y en la UI desde
  **Personalización → Negocio → Modo empleados**.
- `false` (default): el POS clásico no exige PIN ni empleado; los helpers de
  permisos devuelven `true` y la navegación es la clásica por giro.
- `true`: todas las pantallas exigen una sesión de empleado en la tablet
  (`EmpleadoGate` en `/`; `AppShell` oculta el shell y muestra el login a
  pantalla completa). El menú se arma **exactamente en el orden de
  `empleado.interfaz`** y las rutas fuera de su interfaz redirigen a su
  `inicio` o a la primera sección permitida.

### Catálogo `roles_tenant` (migración 092)

Cada negocio tiene su propio catálogo. Al primer acceso se siembran los roles
base según `tenants.giro` (siembra perezosa e idempotente con advisory lock):

| Giro | Roles base |
|---|---|
| `restaurante` | `mesero`, `gerente`, `dueno` (propietario) |
| `tienda` | `vendedor`, `encargado`, `dueno` (propietario) |
| `servicios` | `cobrador`, `gerente`, `dueno` (propietario) |

Cada rol guarda:

- `nombre`, `descripcion`, `clave` (inmutable tras crear), `es_sistema`,
  `es_propietario`.
- `permisos` (JSONB): `pos`, `mesas`, `turnos`, `cocina`, `cancelar_ordenes`,
  `mesas_gestionar`, `inventario`, `estadisticas`, `gastos`, `clientes`, `cobros`,
  `ordenes`, `empleados`, `ajustes`.
- `interfaz` (JSONB, lista ordenada): `pos`, `inventario`, `estadisticas`,
  `gastos`, `cobros`, `ordenes`, `empleados`, `ajustes`. Define el orden del
  menú lateral y móvil.
- `inicio`: `/`, `/inventario`, `/estadisticas`, `/gastos`, `/cobros`,
  `/ordenes`, `/empleados` o `/personalizacion`.

Reglas de negocio:

- El **rol propietario** (`es_propietario=true`, clave `dueno`) no se puede
  eliminar. Sus campos de nombre/descripción/permisos/interfaz/inicio sí son
  editables.
- `clave`, `es_propietario` y `es_sistema` son inmutables vía API.
- Un rol con empleados asignados **no se puede eliminar** (reasígnalos antes).
- El **primer empleado del negocio debe tener el rol propietario**.
- No se puede desactivar, eliminar ni cambiar de rol al **último dueño activo**.
- Empleados guardan `rol_id UUID REFERENCES roles_tenant(id) ON DELETE SET NULL`;
  la columna legacy `empleados.rol` queda nullable para backfill.
- `GET/POST/PATCH/DELETE /roles/` gestionan el catálogo (el `tenant_id` sale
  del JWT; nunca del cliente).

### Empleados y sesión

| Concepto | Valor |
|---|---|
| Entrada | Solo **PIN de 6 dígitos** (`POST /empleados/verificar`). La pantalla no muestra la nómina ni un selector de nombre: el backend identifica al empleado activo por su PIN (si el PIN está repetido entre varios empleados se rechaza con aviso). Los PIN existentes de 4–5 dígitos siguen validando hasta cambiarse; todo PIN nuevo (alta o cambio) debe tener exactamente 6 dígitos |
| Bloqueo por PIN | 5 fallos → 1 min, 10 → 5 min, 15 o más → 15 min (`empleados.pin_intentos` / `pin_bloqueado_hasta`). Un login correcto resetea el contador. Se responde 200 `{ ok:false, tipo:"auth", mensaje, segundos_restantes? }` |
| Dueño | Entra con **su PIN** una vez que hay empleados. El acceso sin PIN ("Entrar como dueño") **sólo** existe mientras el negocio tiene cero empleados (bootstrap); al crear el primer empleado la sesión en memoria se cierra y se pide el PIN creado |
| Sesión | Token opaco aleatorio emitido por el backend, guardado en `localStorage["pos_empleado_token:{tenant_id}"]` y enviado en la cabecera `X-Empleado-Sesion` junto al `Authorization: Bearer <JWT Supabase>`. El snapshot del rol (`permisos`, `interfaz`, `inicio`, `expira_en`) vive en `localStorage["pos_empleado:{tenant_id}"]` |
| Duración | Por negocio en `tenants.empleado_sesion_horas` (default 12, rango 1–24), editable en Personalización → Negocio junto al interruptor. Aplica a sesiones **nuevas**; las abiertas conservan su `expira_en`. Sin renovación deslizante |
| Expiración | Al vencer, el backend responde 401 `SESION_EMPLEADO_EXPIRADA`; el frontend borra token y snapshot y pide PIN otra vez |
| Revocación inmediata | Logout, "cambiar empleado", desactivar/eliminar al empleado y cambiarle el PIN o el rol revocan sus sesiones en `sesiones_empleado` |
| Cambios de permisos | Los permisos del rol se leen en cada request del rol actual: editar un rol aplica en vivo a las sesiones activas |
| Cambio de turno | "Cambiar empleado" revoca la sesión del empleado (no cierra Supabase) y vuelve al login |
| Cerrar sesión | Revoca la sesión del empleado en el servidor (en `AppShell` y en `CardInfoCuenta`) y además cierra Supabase (o sale del modo offline) |
| Migración legacy | Sesiones guardadas del formato 091 (`rol: "mesero"|"gerente"`, `esDueno`) se normalizan a permisos/interfaz equivalentes al cargar. En la nube una sesión persistida sin token se descarta al cargar |

Campos públicos de empleado: `id`, `nombre`, `rol_id`, `rol_clave`,
`rol_nombre`, `es_propietario`, `activo`, `creado_en`. El PIN/hash y los
contadores de intentos nunca salen del backend.

> **Autorización real en el servidor (fase 4):** con `modo_empleados = true`
> cada request exige el JWT de Supabase **y** la cabecera `X-Empleado-Sesion`
> válida (salvo los endpoints de arranque: `/inventario/me` GET,
> `/empleados/login`, `/empleados/verificar` y `/empleados/salir`). El backend
> valida el hash SHA-256 del token, que no esté revocado ni vencido, que el
> empleado siga activo y lee los permisos de su rol actual. Códigos estables:
> `SESION_REQUERIDA`, `SESION_INVALIDA`, `SESION_EMPLEADO_REQUERIDA`,
> `SESION_EMPLEADO_EXPIRADA`, `SIN_PERMISO` (401/403 con `{ detail, codigo,
> permiso? }`; el cliente los expone en `ApiError.codigo`).
>
> - **Bootstrap:** con `modo_empleados = true` y **0 empleados** se permite el
>   JWT sin sesión de empleado sólo para `empleados`, `roles` y
>   `PATCH /inventario/me` (crear al dueño y activar/configurar el modo). En
>   cuanto existe un empleado, todo requiere sesión opaca.
> - **Anti-escalamiento:** un actor no propietario con permiso `empleados` no
>   puede asignar el rol propietario, editar la cuenta/rol del dueño, cambiar
>   su propio rol, conceder permisos que no tiene ni gestionar roles o
>   empleados con más permisos que él.
> - **Matriz de permisos:** cada router declara su dependencia
>   (`requiere_permiso_tenant`, `requiere_alguno_tenant`,
>   `requiere_propietario_tenant`). Ejemplos: `/export/json` y `/export/xlsx`
>   → `ajustes`; `/export/respaldo`, `mcp_conexion.*` y
>   `/oauth/authorize/approve` → solo propietario; `/trafico/uso` y
>   `/almacenamiento/uso` → cualquier sesión activa; `POST /ventas/cobrar` →
>   `pos`; cancelar/editar/borrar ventas → `cancelar_ordenes`; `gastos*` →
>   `gastos`; `cobros`/`planes_clientes` → `cobros`; `ordenes` → `ordenes`;
>   `stats`/`analitica`/`actividad` → `estadisticas`; `/turnos` → `turnos`
>   (permiso explícito de arqueo: el Mesero no lo tiene y no ve el botón).
>   El conector MCP (`muse/`) conserva su auth propia (API key/OAuth).
> - **Nivel 2 — PostgREST cerrado (migración 095):** `anon` y `authenticated`
>   ya no tienen DML sobre `public`; el frontend dejó de llamar
>   `supabase.from("tenants")` (identidad/contacto/horas se leen y guardan por
>   `GET/PATCH /inventario/me`). El JWT del dueño en la tablet ya no permite
>   saltarse la autorización por rol vía PostgREST.
> - **PIN:** en la nube se guarda hasheado con **PBKDF2-SHA256**; en Modo Local
>   con SHA-256 + sal.
> - **UI:** el gating de secciones/acciones sigue existiendo como comodidad
>   (ocultar botones y no disparar llamadas que darían 403), pero la frontera
>   real es el servidor. Con `modo_empleados = false` el JWT del dueño equivale
>   a propietario con todos los permisos y el POS clásico no cambia.

### Permisos en la UI

`EmpleadoContext` expone:

- `puede(permiso)`: `true` si el modo está apagado; si está encendido, lee el
  snapshot del rol. Se usa para POS, mesas, cocina, cancelar órdenes, gestión
  de mesas y acceso a Empleados.
- `tieneSeccion(seccion)`: comprueba la interfaz ordenada del rol.
- `puedeGestionar`: `true` sin modo empleados; con el modo encendido exige
  `es_propietario` o permiso `empleados`.

El POS restaurante permite alternar vistas (Mesas · Cocina · Menú) según los
permisos del rol; si el rol no tiene `pos`, `mesas` ni `cocina`, muestra una
tarjeta de "sin acceso al punto de venta".

### Flujo operativo (demo)

1. **Activar modo empleados** en Personalización → Negocio (cualquier giro/plan).
   Si ya hay empleados en la nómina, la tablet pide la sesión de un rol con
   permiso `ajustes` (dueño o rol autorizado).
2. **Abrir `/`**: aparece la pantalla de empleado.
   - Sin empleados aún: "Entrar como dueño" (acceso inicial sin PIN, solo en
     memoria).
   - Crea el primer empleado con rol **Dueño** y su PIN de 6 dígitos. Al
     crearlo se cierra la sesión de bootstrap y se pide el PIN recién creado.
   - Con empleados: cada persona teclea solo su PIN; el backend identifica quién
     es y devuelve su rol (la nómina no se muestra en pantalla).
3. **Personalizar roles** en Empleados → Roles: permisos, orden de secciones e
   inicio. Crea roles nuevos si hace falta.
4. **Mesero** (giro restaurante): ve la parrilla de mesas; sin botón "＋ Mesa"
   ni edición si no tiene `mesas_gestionar`.
5. **Toma pedido**: toca una mesa → `PanelMesa` → agrega platillos del menú
   (con variación o venta libre). El primer pedido deja la mesa **Ocupada** y
   registra `mesero_nombre = <nombre del empleado>`.
6. **Enviar a cocina**: botón verde `Enviar a cocina (N)` con los pendientes.
   - El backend marca `mesa_items.enviado_en = now()` y devuelve solo esos.
   - El frontend imprime la **comanda de cocina** (80 mm): mesa en grande,
     hora, mesero, cantidad, platillo, variación y `NOTA:` resaltada; **sin
     precios**.
   - Cada renglón muestra `Enviado a cocina` o `Pendiente de cocina`.
7. **Más pedidos**: los nuevos quedan pendientes → `Enviar a cocina (N)` imprime
   una comanda nueva solo con lo agregado.
8. **Reimprimir comanda**: cuando no hay pendientes aparece `Reimprimir comanda`,
   que imprime **todo** con la leyenda `*** REIMPRESIÓN ***`.
9. **Pedir cuenta**: `Ocupada → Cuenta` (y `Regresar a Ocupada`).
   `Imprimir cuenta` imprime la pre-cuenta completa con totales.
10. **Cobrar**: carga la orden en el carrito y abre el flujo de cobro existente
    (efectivo/tarjeta/mixto, propina, puntos). Al confirmar, el backend cobra
    atómicamente y libera la mesa; el frontend imprime automáticamente el
    **recibo** del cliente.
11. **Cancelar orden**: sólo si el rol tiene `cancelar_ordenes`.

## 3. Impresión

Todo se imprime con el **diálogo del navegador** (`window.print`) desde un
iframe oculto (`src/lib/ticket.ts`), sin abrir ventanas ni hardware ESC/POS:

- Formato CSS `@page { size: 80mm auto }`, ancho útil 74 mm, monoespaciado y
  solo negro (tinta térmica).
- Un solo iframe de impresión a la vez; se limpia tras `onafterprint` y con
  timeout de seguridad.
- En el diálogo del sistema se puede elegir la impresora térmica de 80 mm o
  "Guardar como PDF".
- Todo texto dinámico se escapa (`escaparHtml`).

Funciones de `src/lib/ticket.ts`:

| Función | Uso |
|---|---|
| `imprimirComanda({ negocio, mesaNombre, mesero, items, reimpresion })` | Comanda de cocina, sin precios. `items` son solo los pendientes devueltos por el backend (o todos si `reimpresion`). |
| `imprimirCuenta({ negocio, mesaNombre, mesero, items })` | Pre-cuenta de la mesa con total. |
| `imprimirRecibo({ negocio, nTicket, mesaNombre, mesero, items, total, propina, metodoPago, recibido, cambio, clienteNombre })` | Recibo automático al cobrar una mesa. |

> El recibo automático se dispara **solo** en cobros de mesa
> (`mesaCobrando` + `res.mesa_nombre`); el POS clásico de tienda no cambia.

## 4. Límites de tráfico uniformes (migración 093)

Todos los negocios, en cualquier plan, comparten la misma política. Los
contadores viven en Postgres (`trafico_minuto` y `trafico_dia`, con RLS por
tenant) para sobrevivir reinicios y múltiples workers. Ventanas en **UTC**.

| Bucket | Default minuto | Default día | Qué cuenta |
|---|---|---|---|
| `api` | 300 | 30,000 | Cada request autenticada con JWT válido (`dependencies.get_tenant_id`) |
| `mcp` | 120 | 10,000 | Llamadas POST reales al servidor MCP por tenant; además conserva la cuota diaria por clave (`mcp_api_keys`) y añade una ráfaga por minuto **por clave** (default 60, override `mcp_api_keys.limite_llamadas_minuto`) |
| `catalogo` | 180 | 20,000 | `GET /public/catalogo/{slug}` una vez resuelto el tenant |

- Los buckets son **independientes**: un pico de visitantes o bots en el catálogo
  público nunca consume el cupo del POS ni del agente.
- Al exceder un límite se responde **429** con cabecera `Retry-After` y cuerpo
  `{ codigo: "LIMITE_TRAFICO", detail, mensaje, bucket, motivo, reintentar_en,
  limite_minuto, limite_dia }`.
- **Fail-open**: si el contador falla (BD lenta, tabla ausente, etc.) se deja
  pasar la solicitud y se registra el error; un contador roto no debe tumbar la
  caja. La cuota diaria por clave del MCP sigue en `mcp_api_keys`.
- Limpieza oportunista (~0.2% de requests) de ventanas viejas para que las
  tablas no crezcan sin límite.
- Endpoint de uso: `GET /trafico/uso` devuelve `disponible`, `generado_en`,
  `ventana_minuto`, `dia`, `unidad`, `buckets` (por bucket: minuto y día
  actual/límite/restante/porcentaje/excedido) y `totales`. Si la lectura falla
  devuelve `disponible: false` con ceros.
- Variables de entorno: `TRAFICO_API_POR_MINUTO`, `TRAFICO_API_POR_DIA`,
  `TRAFICO_MCP_POR_MINUTO`, `TRAFICO_MCP_POR_DIA`,
  `TRAFICO_CATALOGO_POR_MINUTO`, `TRAFICO_CATALOGO_POR_DIA`,
  `TRAFICO_MCP_CLAVE_POR_MINUTO`.
- UI:
  - Sidebar desktop: `TrafficMeter modo="completo"` con minuto y día (totales)
    encima de `StorageMeter`.
  - Móvil: `TrafficMeter modo="alerta"` solo si cruza 80% o se excede
    (posicionado sobre la alerta de almacenamiento).
  - Personalización → Negocio → `CardTrafico`: desglose por bucket con barras,
    porcentajes, estado y aviso de 429/fail-open.
  - Umbrales visuales: ≥80% ámbar, ≥95%/excedido rojo. Si falla, carga o no
    está disponible, el medidor no se dibuja.
  - `ApiError` del cliente expone `status`, `codigo`, `bucket`, `motivo`,
    `reintentar_en`, `limite_minuto`, `limite_dia`; si el cuerpo no trae
    segundos se usa la cabecera `Retry-After`.

## 5. Cambios de datos

### Migración 091 — `091_empleados_y_comanda.sql`

- Tabla `empleados` (`id`, `tenant_id`, `nombre`, `pin_hash`, `rol`, `activo`,
  `creado_en`) con RLS por tenant e índice único `(tenant_id, LOWER(nombre))`.
- `mesa_items.enviado_en TIMESTAMPTZ NULL` + índice parcial de pendientes.
- `mesas.mesero_nombre TEXT NULL`.

### Migración 092 — `092_modo_empleados_y_roles.sql`

- `tenants.modo_empleados BOOLEAN NOT NULL DEFAULT false`.
- Tabla `roles_tenant` (`id`, `tenant_id`, `clave`, `nombre`, `descripcion`,
  `permisos JSONB`, `interfaz JSONB`, `inicio`, `es_sistema`,
  `es_propietario`, `creado_en`, `actualizado_en`), únicos
  `(tenant_id, clave)` y un solo propietario por tenant, RLS por tenant.
- `empleados.rol_id UUID REFERENCES roles_tenant(id) ON DELETE SET NULL`.
- Se suelta `empleados_rol_check`; `empleados.rol` queda nullable sin default
  (legacy/backfill).

### Migración 093 — `093_limites_trafico.sql`

- `trafico_minuto (tenant_id, bucket, ventana TIMESTAMPTZ, conteo, PK)` y
  `trafico_dia (tenant_id, bucket, dia DATE, conteo, PK)` con RLS por tenant.
- Columnas MCP por clave: `llamadas_minuto`, `minuto_uso`,
  `limite_llamadas_minuto` en `mcp_api_keys` (override opcional del burst).

### Migración 094 — `094_sesiones_empleado.sql`

- `tenants.empleado_sesion_horas SMALLINT NOT NULL DEFAULT 12` con `CHECK`
  1–24.
- `empleados.pin_intentos SMALLINT NOT NULL DEFAULT 0` y
  `empleados.pin_bloqueado_hasta TIMESTAMPTZ NULL`.
- Tabla `sesiones_empleado` (`id`, `tenant_id`, `empleado_id`, `token_hash`
  único, `creado_en`, `expira_en`, `revocado_en`, `ultimo_uso_en`) con RLS
  deny-all y sin grants a `anon`/`authenticated` (solo el backend la toca). El
  token se guarda solo como SHA-256.

### Migración 095 — `095_cerrar_postgrest_datos.sql`

- Revoca `ALL` sobre tablas, secuencias y funciones de `public` a `anon` y
  `authenticated`, y lo mismo para objetos futuros con `ALTER DEFAULT
  PRIVILEGES`. Supabase Auth sigue funcionando (esquema `auth`); el backend
  conecta como dueño de las tablas. El catálogo público se sirve por FastAPI.

### Migración 096 — `096_permiso_turnos.sql`

- Nuevo permiso explícito `turnos` para el arqueo de caja. Backfill: Dueño y
  roles de gestión (con `mesas_gestionar`, `empleados` o `ajustes`) lo reciben;
  Mesero/Vendedor/Cobrador/Cocinero quedan con `turnos: false`.
- Todos los endpoints `/turnos/*` exigen `turnos`; sin él no se ve ni el chip ni
  el aviso de "Abrir turno" (el backend responde 403).

### Endpoints

- `GET/POST /empleados/`, `PATCH/DELETE /empleados/{id}`,
  `GET /empleados/login` (solo `hay_empleados`; la UI ya no muestra la nómina),
  `POST /empleados/verificar` (body `{ pin }`; identifica al empleado por PIN y devuelve snapshot `permisos`, `interfaz`, `inicio`, `expira_en` y `sesion_token`),
  `POST /empleados/salir` (revoca la sesión del header).
- `GET/POST /roles/`, `PATCH/DELETE /roles/{id}`.
- `GET /trafico/uso`, `GET /almacenamiento/uso`.
- `GET/PATCH /inventario/me` (perfil completo: identidad, contacto, horas de
  sesión; PATCH exige `ajustes` salvo bootstrap).
- `POST /mesas/{id}/enviar-cocina` → `{ ok, mesa_id, enviados: ItemMesa[] }`.
- `POST /mesas/{id}/items` acepta `mesero_nombre` en la raíz del body.
- `PATCH /mcp/conexion/claves/{id}` acepta `limite_llamadas_minuto`.
- Todos los routers de negocio declaran su permiso en `Depends(...)`
  (matriz arriba). `tests/test_autorizacion_endpoints.py` audita por AST que
  cada endpoint tenga dependencia de autorización.

Contratos: `backend/contracts/empleados.contract.json`,
`backend/contracts/roles.contract.json`,
`backend/contracts/trafico.contract.json`,
`backend/contracts/mesas.contract.json` y `backend/contracts/README.md`.

## 6. Archivos clave

**Backend**
- `migrations/091_empleados_y_comanda.sql`,
  `migrations/092_modo_empleados_y_roles.sql`,
  `migrations/093_limites_trafico.sql`,
  `migrations/094_sesiones_empleado.sql`,
  `migrations/095_cerrar_postgrest_datos.sql`
- `schemas/empleados.py`, `database/empleados.py`, `routers/empleados.py`
- `schemas/roles.py`, `database/roles.py`, `routers/roles.py`
- `database/sesiones_empleado.py`, `dependencies.py`, `main.py`
- `database/trafico.py`, `routers/trafico.py`
- `schemas/mesas.py`, `database/mesas.py`, `routers/mesas.py`
- `database/ventas.py` (limpia `mesero_nombre` al liberar la mesa)
- `database/tenants.py`, `schemas/inventario.py` (`modo_empleados`,
  `empleado_sesion_horas`, identidad y contacto)
- `tests/test_autorizacion_endpoints.py` (auditoría estática)
- `database/catalogo.py` (hook catálogo),
  `muse/auth.py` (hook MCP agregado + 429),
  `database/mcp_claves.py`, `database/oauth_mcp.py` (burst por clave),
  `schemas/mcp.py`, `routers/mcp_conexion.py` (`limite_llamadas_minuto`)

**Frontend**
- `src/types/empleados.ts`, `src/types/trafico.ts`, `src/types/index.ts`
- `src/lib/roles.ts` (catálogos de permisos, secciones e inicios)
- `src/lib/sesion-empleado.ts` (cabecera `X-Empleado-Sesion`, claves de
  token/snapshot, evento de sesión perdida)
- `src/lib/api/empleados.ts`, `src/lib/api/roles.ts`,
  `src/lib/api/trafico.ts`, `src/lib/api/client.ts`, `src/lib/api/index.ts`
- `src/lib/local/repos/empleados.ts`, `src/lib/local/repos/inventario.ts`,
  `src/lib/local/db.ts` (paridad Modo Local)
- `src/contexts/EmpleadoContext.tsx`, `src/contexts/TenantContext.tsx`
- `src/components/EmpleadoGate.tsx`
- `src/lib/ticket.ts`
- `src/components/mesas/LoginEmpleado.tsx`, `PosRestaurante.tsx`,
  `PanelMesa.tsx`, `ParrillaMesas.tsx`
- `src/components/empleados/ModalEmpleado.tsx`,
  `src/components/empleados/ModalRol.tsx`, `src/app/empleados/page.tsx`
- `src/hooks/useEmpleados.ts`, `src/hooks/useRoles.ts`,
  `src/hooks/useTrafico.ts`, `src/hooks/useMesas.ts`,
  `src/hooks/usePosCarrito.ts`
- `src/components/ui/TrafficMeter.tsx`,
  `src/components/personalizacion/CardTrafico.tsx`,
  `src/components/personalizacion/CardMiNegocio.tsx`,
  `src/app/personalizacion/page.tsx`,
  `src/hooks/usePersonalizacionCuenta.ts`
- `src/components/AppShell.tsx`, `src/components/Providers.tsx`,
  `src/app/oauth/consent/page.tsx`

## 7. Modo Local (offline)

- **Roles y empleados** se guardan en `localStorage` por tenant
  (`pos_roles_local:{tenant_id}` y `pos_empleados_local:{tenant_id}`). Los roles
  base se siembran según `PerfilLocal.giro`, con las mismas plantillas y
  guardrails que el backend (propietario protegido, primer empleado dueño,
  último dueño activo, rol asignado no se elimina). El PIN se guarda como
  SHA-256 + sal mediante `crypto.subtle` (defensa básica del dispositivo).
- **Modo empleados** también se guarda en el perfil local
  (`PerfilLocal.modo_empleados`) y se aplica en el POS offline.
- **Mesas**: `agregarItems` guarda `mesero_nombre` y `enviarCocina` marca
  `enviado_en` igual que el backend.
- **Cobro local** devuelve `mesa_nombre` para que el recibo automático funcione.
- **Tráfico**: no existe medidor local; `useTrafico` se deshabilita y las
  tarjetas/medidores no se renderizan.

## 8. Límites conocidos / siguientes pasos

- Sin hardware ESC/POS ni impresión silenciosa: siempre pasa por el diálogo del
  navegador (una vez por comanda/recibo). Para impresión directa en Android se
  requeriría un plugin nativo/Capacitor o una impresora con app propia.
- Sin división de mesas/cuentas separadas ni unión de mesas.
- **Modo Local (offline) sin autorización de servidor:** el modo híbrido no
  tiene backend ni sesión opaca; sus roles, permisos e interfaz viven en el
  dispositivo (IndexedDB/SQLite) y no son filtrables por el servidor. Cuando
  el aparato trabaja offline, el gating es local (comodidad/operación), no una
  frontera de seguridad. En la nube (FastAPI + Postgres) la autorización real
  es la descrita en la sección 2. El acceso directo a datos por PostgREST
  quedó cerrado en la migración 095.
- La cocina no tiene pantalla propia interactiva; `VistaCocina` sigue siendo la
  vista read-only para quien tenga el permiso `cocina`.
- Las migraciones 092–095 deben aplicarse en el backend antes de usar los
  endpoints/UI nuevos (el arranque del backend las ejecuta con
  `inicializar_db()`).
