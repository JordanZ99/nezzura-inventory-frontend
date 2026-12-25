# Modo restaurantero — comandas, impresión y límites de tráfico

> **Estado actual:** el sistema anterior de empleados con PIN, roles por tenant
> y sesiones de empleado se retiró por completo en la migración
> `106_eliminar_empleados_actuales.sql`. Hoy el gestor autentica únicamente la
> cuenta del dueño (JWT de Supabase) y el acceso nuevo de empleados con passkeys
> y dispositivos vinculados se construirá en una fase posterior. Este documento
> conserva lo vigente del modo restaurantero (comandas, cocina, impresión,
> tráfico y modo offline).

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

### Endpoints vigentes

- `POST /mesas/{id}/enviar-cocina` → `{ ok, mesa_id, enviados: ItemMesa[] }`.
- `POST /mesas/{id}/items` acepta `mesero_nombre` opcional en la raíz del body.
- `GET/PATCH /inventario/me` (perfil: identidad, contacto, clientes, puntos,
  zona horaria, etc., sin campos de empleados).
- `GET /trafico/uso`, `GET /almacenamiento/uso`.
- `PATCH /mcp/conexion/claves/{id}` acepta `limite_llamadas_minuto`.
- Los endpoints de negocio exigen el JWT del dueño mediante los envoltorios de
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
  `106_eliminar_empleados_actuales.sql`.
- `database/mesas.py`, `routers/mesas.py`, `schemas/mesas.py`,
  `database/ventas.py` (libera la mesa al cobrar).
- `database/trafico.py`, `routers/trafico.py`.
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
- El acceso de empleados con passkeys y dispositivos vinculados queda pendiente
  para la siguiente fase.
