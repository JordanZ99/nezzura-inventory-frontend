# Modo restaurantero — Empleados con PIN y comandas impresas

Guía del flujo implementado (migración **091**, backend + frontend) para el
escenario que pidió el dueño:

> "Mis meseros entran a la tablet con su PIN, toman pedidos y cobran. La cocina
> nunca toca el sistema: solo recibe el papel de la comanda. El mesero también
> puede imprimir la cuenta completa de la mesa."

## 1. Qué resuelve

Antes el POS restaurante tenía **una sola sesión** (la del dueño en Supabase):
cualquiera en la tablet podía ver Cocina, cancelar órdenes o tocar ajustes, y
la cocina tenía que consultar la pantalla de VistaCocina. Ahora:

- **Empleados con PIN y rol** (`mesero` | `gerente`) sobre la tablet ya
  autenticada con el JWT del negocio — patrón *device code + employee passcode*
  de Square/Toast.
- **Comanda de cocina impressa** (80 mm) por el mesero: la cocina trabaja del
  papel y nunca inicia sesión.
- **Envío incremental**: "Enviar a cocina" solo imprime los platillos nuevos
  (pendientes), así un segundo round no vuelve a cocinar lo ya enviado.
- **Cuenta de mesa** (pre-ticket) impresa a demanda desde el panel de la mesa.
- **Recibo automático** al cobrar una mesa.
- **Snapshot de quién abre la mesa** (`mesero_nombre`) para el ticket y la
  vista del gerente.

## 2. Roles y sesión

| Rol | Qué ve / puede hacer |
|---|---|
| **Mesero** | Solo la parrilla de mesas y el panel de cada mesa: tomar pedidos, enviar a cocina, reimprimir comanda, imprimir cuenta, pedir/regresar cuenta, **cobrar**. No ve Cocina, Menú ni Empleados; no crea/edita mesas ni cancela órdenes. |
| **Gerente** | Todo lo del mesero + vista de Cocina, Menú, cancelar órdenes, CRUD de mesas y gestión de Empleados. |
| **Dueño** | Entra sin PIN con el botón **"Entrar como dueño"** de la pantalla de empleado y opera como `gerente` (`esDueno`). |

### Modelo de autenticación

1. La tablet mantiene la sesión de Supabase del **negocio** (JWT en el backend).
2. Al abrir el POS restaurante, si no hay empleado elegido, se muestra
   `LoginEmpleado` (pantalla de PIN a borde completo, sin sidebar).
3. El empleado toca su nombre, tecla su PIN de 4-6 dígitos y entra.
   `POST /empleados/verificar` valida contra el hash de la base.
4. La sesión se guarda en `localStorage` por tenant (`pos_empleado:{tenant_id}`)
   para sobrevivir recargas. **"Cambiar empleado"** en el sidebar la borra y
   regresa a la pantalla de PIN.
5. "Cerrar sesión" en el sidebar también borra la sesión del empleado antes de
   cerrar Supabase.

> **Advertencia de seguridad:** el rol y el gating de pantallas viven en el
> cliente. Es una comodidad operativa del POS, **no una frontera de
> seguridad del servidor**: la API sigue autorizando solo con el JWT del negocio
> (cualquier llamada directa con ese JWT tiene acceso completo). En la
> base, el PIN se guarda hasheado con **PBKDF2-SHA256** (120,000 iteraciones y
> sal aleatoria); el hash nunca sale del backend.

## 3. Flujo operativo (demo)

1. **Abrir el POS** (`/`): aparece la pantalla de empleado.
   - Dueño: "Entrar como dueño".
   - Mesero: toca su tarjeta y teclea su PIN.
2. **Mesero** ve la parrilla de mesas (sin botón "＋ Mesa" ni lápiz de edición).
3. **Toma pedido**: toca una mesa → `PanelMesa` → agrega platillos del menú
   (con variación o venta libre). El primer pedido deja la mesa **Ocupada** y
   registra `mesero_nombre = <nombre del empleado>`.
4. **Enviar a cocina**: aparece el botón verde `Enviar a cocina (N)` con los
   platillos pendientes. Al tocarlo:
   - El backend marca `mesa_items.enviado_en = now()` y devuelve solo esos.
   - El frontend imprime la **comanda de cocina** (80 mm): mesa en grande,
     hora, mesero, cantidad, platillo, variación y `NOTA:` resaltada; **sin
     precios**.
   - Cada renglón del panel muestra `Enviado a cocina` o `Pendiente de cocina`.
5. **Más pedidos**: agregar postres/bebidas después → solo esos quedan
   pendientes → `Enviar a cocina (N)` imprime una comanda nueva con lo nuevo.
6. **Reimprimir comanda**: cuando no hay pendientes aparece `Reimprimir comanda`,
   que imprime **todo** con la leyenda `*** REIMPRESIÓN ***` (si el papel se
   perdió).
7. **Pedir cuenta**: pasa la mesa `Ocupada → Cuenta` (y `Regresar a Ocupada`).
   `Imprimir cuenta` imprime la pre-cuenta completa con totales (sin cambiar el
   estado).
8. **Cobrar**: `Cobrar · $total` carga la orden en el carrito y abre el flujo
   de cobro existente (efectivo/tarjeta/mixto, propina, puntos). Al confirmar:
   - El backend cobra atómicamente y libera la mesa (limpia `abierta_en` y
     `mesero_nombre`).
   - El frontend imprime **automáticamente el recibo** del cliente (ticket #,
     mesa, mesero, renglones, subtotal, propina, total, método, recibido,
     cambio).
9. **Gerente**: además puede cambiar a `Cocina`, `Menú`, crear/editar mesas,
   cancelar órdenes y administrar empleados en `/empleados`.

## 4. Impresión

Todo se imprime con el **diálogo del navegador** (`window.print`) desde un
iframe oculto (`src/lib/ticket.ts`), sin abrir ventanas ni hardware ESC/POS:

- Formato CSS `@page { size: 80mm auto }`, ancho útil 74 mm, monoespaciado y
  solo negro (tinta térmica).
- Un solo iframe de impresión a la vez; se limpia tras `onafterprint` y con
  timeout de seguridad.
- En el diálogo del sistema se puede elegir la impresora térmica de 80 mm o
  "Guardar como PDF" (útil para demos y pruebas).
- Todo texto dinámico se escapa (`escaparHtml`) para no inyectar HTML en el
  ticket.

Funciones de `src/lib/ticket.ts`:

| Función | Uso |
|---|---|
| `imprimirComanda({ negocio, mesaNombre, mesero, items, reimpresion })` | Comanda de cocina, sin precios. `items` son solo los pendientes devueltos por el backend (o todos si `reimpresion`). |
| `imprimirCuenta({ negocio, mesaNombre, mesero, items })` | Pre-cuenta de la mesa con total. |
| `imprimirRecibo({ negocio, nTicket, mesaNombre, mesero, items, total, propina, metodoPago, recibido, cambio, clienteNombre })` | Recibo automático al cobrar una mesa. |

> El recibo automático se dispara **solo** en cobros de mesa
> (`mesaCobrando` + `res.mesa_nombre`); el POS clásico de tienda no cambia.

## 5. Cambios de datos (migración 091)

Archivo: `backend/migrations/091_empleados_y_comanda.sql`

- Tabla `empleados` (`id`, `tenant_id`, `nombre`, `pin_hash`, `rol`, `activo`,
  `creado_en`) con RLS por tenant e índice único `(tenant_id, LOWER(nombre))`.
- `mesa_items.enviado_en TIMESTAMPTZ NULL` + índice parcial de pendientes.
- `mesas.mesero_nombre TEXT NULL`.

Endpoints nuevos:

- `GET/POST /empleados/`, `PATCH/DELETE /empleados/{id}`,
  `POST /empleados/verificar`.
- `POST /mesas/{id}/enviar-cocina` → `{ ok, mesa_id, enviados: ItemMesa[] }`.
- `POST /mesas/{id}/items` acepta `mesero_nombre` en la raíz del body.

Contratos: `backend/contracts/empleados.contract.json` y
`backend/contracts/mesas.contract.json`.

## 6. Archivos clave

**Backend**
- `migrations/091_empleados_y_comanda.sql`
- `schemas/empleados.py`, `database/empleados.py`, `routers/empleados.py`
- `schemas/mesas.py`, `database/mesas.py`, `routers/mesas.py`
- `database/ventas.py` (limpia `mesero_nombre` al liberar la mesa en `_liberar_mesa`)
- `main.py` (registro del router de empleados)

**Frontend**
- `src/types/empleados.ts`, `src/types/mesas.ts`
- `src/lib/api/empleados.ts`, `src/lib/api/mesas.ts`, `src/lib/api/index.ts`
- `src/lib/local/repos/empleados.ts`, `src/lib/local/repos/mesas.ts`,
  `src/lib/local/repos/ventas.ts`, `src/lib/local/db.ts` (paridad Modo Local)
- `src/contexts/EmpleadoContext.tsx`
- `src/lib/ticket.ts`
- `src/components/mesas/LoginEmpleado.tsx`, `PosRestaurante.tsx`,
  `PanelMesa.tsx`, `ParrillaMesas.tsx`
- `src/components/empleados/ModalEmpleado.tsx`, `src/app/empleados/page.tsx`
- `src/hooks/useEmpleados.ts`, `src/hooks/useMesas.ts`,
  `src/hooks/usePosCarrito.ts`
- `src/components/AppShell.tsx`, `src/components/Providers.tsx`

## 7. Modo Local (offline)

- Los empleados se guardan en `localStorage` por tenant
  (`pos_empleados_local:{tenant_id}`) con PIN hasheado SHA-256 + sal mediante
  `crypto.subtle` (defensa básica del dispositivo; el JWT del negocio sigue
  siendo la credencial real).
- Mesas: `agregarItems` guarda `mesero_nombre` y `enviarCocina` marca
  `enviado_en` igual que el backend.
- Cobro local devuelve `mesa_nombre` para que el recibo automático funcione.

## 8. Límites conocidos / siguientes pasos

- Sin hardware ESC/POS ni impresión silenciosa: siempre pasa por el diálogo del
  navegador (una vez por comanda/recibo). Para impresión directa en Android se
  requeriría un plugin nativo/Capacitor o una impresora con app propia.
- Sin división de mesas/cuentas separadas ni unión de mesas.
- El gating de roles es de cliente (ver advertencia arriba). Si se necesita
  autorización real por rol en el servidor habría que emitir tokens de empleado
  o validar rol por endpoint.
- La cocina no tiene pantalla propia interactiva; `VistaCocina` sigue siendo la
  vista read-only para el gerente.
