# Modo Nativo (Capacitor + SQLite) — Estado de la migración

Guía de la arquitectura dual que permite que **el mismo frontend Next.js**
corra en dos mundos:

| Mundo | Motor de datos local | Build | Dónde |
|---|---|---|---|
| **Web / PWA** (Vercel) | Dexie → IndexedDB (como siempre) | `next build` | Comportamiento 100% intacto |
| **App nativa** (Android primero) | **SQLite de archivo** en el sandbox del dispositivo | `npm run build:nativo` + `npx cap sync android` | Sobrevive a "borrar datos del navegador", transacciones atómicas, listo para SQLCipher |

## Modo Offline HÍBRIDO (todos los planes)

El plan local puro (licencia de dispositivo, datos SOLO en el teléfono) está
**retirado y su código fue eliminado**. El modo offline vigente es el
**híbrido**: cualquier tenant con sesión Supabase activa "Modo Offline"
(Personalización → Mi Negocio) y la app opera contra la DB local del
dispositivo; al reconectar sincroniza:

- **SUBIR** (`POST /sync/subir`, backend `database/sync.py`): delta por
  hash contra el espejo local (`sync_espejo`). Ventas/gastos append-only
  idempotentes por `client_uid`; el stock NUNCA viaja como valor — la nube
  repite `descontar_stock_peps` con el `id_lote` que PEPS local asignó
  (lote en negativo = alerta, no error). Ediciones de producto/lote: LWW
  por llegada con auditoría en `sync_log`.
- **BAJAR** (`GET /sync/bajar?desde=cursor`): productos/categorías/
  variaciones/lotes/config con `updated_at > cursor` (migración 070 puso
  la columna + triggers). Las filas con cambios locales pendientes no se
  sobrescriben.
- **Cliente**: `lib/local/repos/sync.ts` (extractor + aplicadores) y
  `lib/local/hibrido.ts` (tenant_id/plan guardados en localStorage; la DB
  es la MISMA `nezzura_local_<tenant_id>` del viejo plan local).
- **UI**: `CardModoOffline` (activar / estado / sincronizar / volver a nube).
- Pendientes documentados del MVP: renombrar producto offline (la llave
  local es el nombre), anulaciones de órdenes ya sincronizadas, edición de
  variaciones offline, sync de turnos/clientes/mesas/contajes, baja de
  productos por la sync (tombstones).

## Cuenta demo (modo `demo`, 100 % local)

La demo pública (`/demo` y el botón «Probar la demo» de `/login`) es un modo
aparte de `local`: no hay sesión Supabase, no se llama al backend y **no
comparte la DB** `nezzura_local_<tenant>` de usuarios reales. Usa los mismos
repos locales sobre `nezzura_local_demo` en el IndexedDB de cada visitante.

- **Entrada/salida**: `src/lib/local/demo/index.ts` (`entrarDemo`, `salirDemo`,
  `asegurarDemo`, `reiniciarDemo`). La cookie `nezzura_modo=demo` (no HttpOnly,
  como `local`) es la que `middleware.ts` deja pasar sin sesión. Los cambios
  de la demo viven solo en ese navegador; en modo demo el botón de cierre de
  sesión se rotula «Finalizar demo» y sale del modo sin borrar los datos
  locales. `reiniciarDemo()` (en `demo/index.ts`) borra la DB demo y siembra
  de nuevo. Si el navegador bloquea localStorage/cookies la entrada falla con
  aviso en vez de navegar a una ruta que redirigiría a `/login`.
- **Aislamiento**: `entrarDemo` limpia la sesión Supabase **local** del
  dispositivo (sin red) y `getAuthHeaders()`/`request()` rechazan llamadas al
  backend mientras el modo sea `demo`; las rutas solo-nube (Cobros, Órdenes,
  Almacenamiento y consentimiento MCP) muestran un aviso en lugar de montar
  sus hooks. La demo es solo web: `scripts/build-mobile.mjs` aparta `/demo`,
  su catálogo público `/catalogo/demo` y el login nativo oculta el botón.
- **Datos**: `demo/seed.ts` genera la tostadora ficticia «Tostadora Cumbre ·
  Demo» (33 productos: café de origen, mezclas y molidos; cafés y frappes
  preparados como compuestos con receta; repostería y accesorios; e insumos
  internos de barra para las recetas; ~1,500 tickets de 6 meses; gastos,
  clientes/puntos, turno abierto y terminales) de forma determinista. Los
  pedidos simulan varias unidades (p. ej. 2 bolsas de café molido o 3 panes).
  Es todo inventado: sin datos, fotos ni cifras de negocios reales. Cada
  producto tiene su propia ilustración ficticia y el negocio usa un emblema
  de «Cumbre» como logo (ver Imágenes).
  Cada renglón de stock referencia el lote más antiguo de su
  producto/variación para que anular o editar una venta devuelva el stock al
  lote correcto. En nativo, el ledger (`movimientos`) usa clave TEXT desde la
  versión 4 del esquema SQLite porque los IDs son UUID/string.
- **Versión del seed**: `DEMO_SEED_VERSION` en `demo/seed.ts` se guarda en
  localStorage (`nezzura_demo_seed_version`). Si el visitante tenía sembrada
  otra versión (p. ej. la antigua «Tienda Aurora» sin marca), al abrir la demo
  se re-siembra una vez con la ambientación actual; después sus cambios se
  conservan. Sube la constante al cambiar el catálogo o los datos ficticios.
- **Fechas siempre frescas**: `demo/fechas.ts` guarda un ancla en localStorage
  y, al abrir la demo otro día, desplaza en bloque todas las fechas del negocio
  demo los días transcurridos (también lo que haya registrado el visitante):
  «hoy» y «este mes» nunca quedan vacíos. El seed no se regenera al cambiar
  de día, así que los cambios locales sobreviven.
- **Alcance**: funcionan POS, inventario, estadísticas (sin pestaña Registro:
  la actividad es del backend), gastos, CRM y ajustes en su versión local. En
  demo no hay login de empleados con passkey (se valida en el servidor); en la
  nube está disponible desde la migración 107. Se ocultan en modo demo el modo
  offline híbrido (sync),
  Conector IA/MCP, medidor de tráfico y almacenamiento. En lugar de publicar el
  catálogo del negocio, la demo comparte su catálogo público de ejemplo en
  `/catalogo/demo` (seed fijo, sin IndexedDB ni backend; `demo/catalogo.ts`).
- **Imágenes**: 14 de los 33 productos ya usan fotos realistas generadas
  (WebP 1024×1024 optimizado, ~40–175 KB) en `frontend/public/demo/productos/`:
  los 7 cafés en grano, 2 molidos (Chiapas para olla y Descafeinado),
  Capuchino, Cold brew, Báscula digital, Brownie y Concha. `FOTOS_REALES` en
  `demo/imagenes/index.ts` mapea cada producto a su archivo y las variaciones
  reutilizan la foto del producto. El resto aún usa su escena SVG `data:` de
  `demo/imagenes/` (`bolsas.ts`, `molidos.ts`, `bebidas.ts`, `insumos.ts`,
  `accesorios.ts`, `reposteria.ts`) como fallback mientras se generan las
  demás fotos; el logo es el emblema circular SVG de «Tostadora Cumbre».
  Todo es ficticio: sin marcas reales ni Cloudinary. Los originales sin
  optimizar se guardan fuera de git en `tmp-tests/demo-fotos/originales/`.
- La demo exige un navegador con IndexedDB (modo normal; no en privacidad
  estricta si el navegador lo bloquea).
- **[TEMPORAL] Cambios de la demo → seed**: en `next dev` (solo localhost), el
  componente `SyncSeedDemo` montado en `AppShell` vigila las tablas editables
  (perfil, categorías, productos, variaciones, lotes, recetas) y las POSTea a
  `/api/demo-seed`; esa ruta escribe `src/lib/local/demo/seed.overrides.json`
  (hasta 8 MB). `seed.ts` importa ese JSON y `sembrarDemo` + `construirCatalogoDemo`
  aplican los overrides (productos/categorías/perfil) sobre las definiciones
  base. En producción la ruta responde 404 y la demo no hace ninguna petición;
  la build nativa aparta `src/app/api/demo-seed`. Cuando el archivo tiene solo
  `{ "version": 0 }` todo sale de `DEF_PRODUCTOS`/`CATEGORIAS_DEF`/`PERFIL_DEMO`.

## Historia: el plan local retirado

El **plan `local` puro** (offline-first con licencia de dispositivo) se vendió
un tiempo y hoy está **retirado y eliminado del código**: se quitaron las
rutas `/licencias/*`, el guard de licencia y la tabla `dispositivos_licencia`
(migración 088). La publicación del catálogo pasó a usar la sesión Supabase.

La base local es **la misma** (`nezzura_local_<tenant_id>`) que usa el modo
offline híbrido; por eso el cambio de modelo no obligó a migrar datos en el
dispositivo.

> El archivo `MODO_LOCAL.md` de la raíz se eliminó al retirar el plan.

## Cómo funciona

1. **Build nativo** (`scripts/build-mobile.mjs`): aparta temporalmente las
   rutas web-only (`middleware.ts`, `app/catalogo/[slug]/`),
   lanza `next build` con `CAPACITOR_BUILD=1` (activa `output: "export"` en
   `next.config.mjs`) y las restaura al final. Resultado: `out/`.
2. **Sincronización**: `npx cap sync android` copia `out/` dentro del
   proyecto Android (`android/app/src/main/assets/public`).
3. **Motor dual** (`lib/local/db.ts` → `abrirDB()`): en nativo devuelve un
   `DBSQLite` (shim compatible con Dexie); en web, la clase `DBLocal` de
   siempre. **Los 11 repos no cambiaron su lógica** — solo el motor detrás.
4. **Shim SQLite** (`lib/local/sqlite/`):
   - `esquema.ts` — espejo de las stores de Dexie v1–v3 (22 tablas, mismos
     índices consultados, whitelisted: un campo no indexado lanza error como
     Dexie haría, nunca falla en silencio).
   - `driver.ts` — conexión al plugin `@capacitor-community/sqlite`
     (inicialización perezosa, migraciones con `PRAGMA user_version`,
     transacciones con begin/commit nativos).
   - `tablas.ts` — shim con la semántica exacta de Dexie usada por los
     repos: `where().equals()`, `orderBy()`, `get/put/add/update/delete`,
     `bulk*`, `++id` autoincremental, llave compuesta, `transaction("rw", …)`.
5. **Pre-warm**: `initDB()` (que corre al arranque y en cada alta de
   producto) valida el esquema SQLite temprano en nativo.

## Ganancias concretas vs. la PWA anterior

- El archivo `.sqlite` vive en el sandbox de la app: **"borrar datos de
  navegación" ya no existe** como riesgo (solo desinstalar/borrar datos de
  la app — por eso el backup automático sigue siendo requisito).
- **Transacciones reales**: el bug de `cobrarCarrito` (lotes y ledger fuera
  de la transacción Dexie) es imposible en nativo: todo el cobro es
  BEGIN/COMMIT atómico.
- Desactivado el service worker `sw.js` dentro del WebView (serviría assets
  viejos tras actualizar la app).
- Base para Fase 2: SQLCipher (cifrado AES-256) y backup cifrado único a
  Supabase Storage (el dump JSON por tablas ya no hará falta: la BD entera
  es UN archivo).

## Gancho de suscripción: Publicar catálogo online

Los tenants con Modo Offline activo publican su catálogo desde
Personalización → Catálogo → **"Publicar catálogo online"**
(`components/personalizacion/CardPublicarCatalogo.tsx`).

**Arquitectura (delta de datos + fotos a Cloudinary, NO HTML estático):**

1. **Motor delta** (`lib/local/repos/catalogo.ts`): construye el estado
   deseado (config pública `__config__` + un producto por fila, variaciones
   anidadas), lo compara por HASH determinista (djb2) contra el espejo
   guardado en la tabla local `catalogo_publicado` y solo sube filas
   nuevas/cambiadas; los productos eliminados/ocultos viajan como
   `data:null` (borrado en la nube). Si una foto no cambió (`foto_hash`
   intacto) se reutiliza la URL de Cloudinary ya publicada — la foto no se
   vuelve a subir.
2. **Transporte**: `POST /catalogo-publicado/foto` (dataURL→Blob, respuesta
   con la URL de Cloudinary en `catalogo_publicado/{tenant_id}`) y
   `POST /catalogo-publicado/delta`. Autenticación con la **sesión Supabase**
   de siempre (JWT del tenant, `get_tenant_id`) como el resto de la API; la
   licencia de dispositivo del plan local retirado ya no existe.
3. **Backend**: tabla `catalogo_publicado` (migración 069, filas
   `clave/hash/data JSONB/orden` + RLS) en
   `database/catalogo_publicado.py`. El catálogo público se
   SIRVE por el endpoint de siempre (`GET /p/{slug}`):
   `database/catalogo.py::obtener_catalogo_publico` detecta el snapshot y
   ensambla la respuesta desde él (`_catalogo_desde_snapshot`) — Vercel
   dibuja desde datos, igual que los tenants de nube. El primer publish
   crea `catalogo_config` y deja `activo = TRUE`.
4. **Nunca público**: costo_promedio, costo_unitario, costo de lotes y
   costo_servicio se excluyen del payload (`filaProductoPublica`).

## Comandos

```bash
npm run build:nativo   # export estático (aparta/restaura rutas web-only)
npm run cap:sync       # build:nativo + npx cap sync android
npm run android:open   # abre Android Studio (requiere SDK instalado)
```

## Pendiente (Fase 2 en adelante)

- [x] **Publicar catálogo online** (delta + fotos a Cloudinary) — hecho,
  falta probarlo en vivo contra el backend desplegado.
- [ ] **Migración 069** por correr en la BD de producción (Supabase).
- [ ] **SQLCipher**: cifrar la BD (change-point: `createConnection` en
  `sqlite/driver.ts`, clave guardada con Secure Preferences).
- [ ] **Backup automático**: exportar el archivo `.sqlite` → Supabase
  Storage cifrado al conectar (equivalente al backup del modo local retirado,
  ver "Historia").
- [ ] **Ruta de restauración probada**: borrar la BD y arrancar en frío en
  cada release (restaurar desde el backup de la nube).
- [ ] Probar en dispositivo real: APK debug (`android:open` → Run) —
  requiere Android Studio/SDK en la máquina del desarrollador.
- [ ] Ícono y splash screen de la app (`npx @capacitor/assets generate`).
- [ ] Consolidar las DOS implementaciones PEPS (`ventas.ts` ↔ `conteos.ts`)
  y el resto de contratos faltantes (clientes, mesas, conteos, stats).
- [ ] iOS: mismo shell cuando haya demanda (Xcode + App Store).
- [ ] Fotos como archivos en sandbox en vez de dataURL dentro del JSON
  (optimización: la BD crece menos).

## Notas de decisión

- El cast `DBSQLite as unknown as DBLocal` en `db.ts` es el ÚNICO punto de
  cruce entre motores: es el contrato de la frontera, revisado contra la
  auditoría de uso real de la API de Dexie (~130 llamadas catalogadas).
- Claves de tablas: autoinc → entero crudo en `clave` (afinidad INTEGER para
  que MAX() ordene numéricamente); texto/compuesta → JSON. Campos numéricos
  consultados (`n_ticket`, `orden`) usan afinidad REAL para que `ORDER BY`
  ordene por magnitud, no lexicográficamente.
- En nativo el respaldo manual JSON (`copia.ts`) sigue funcionando (lee
  `d.tables[].toArray()`, que el shim implementa).
