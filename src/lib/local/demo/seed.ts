// ==============================================================================
// src/lib/local/demo/seed.ts
// Datos FICTICIOS de la tienda demo: una tienda de barrio con 6 meses de
// historia relativa a `hoy` (ventas, gastos, clientes y puntos incluidos).
//
// Reglas de diseño:
//   * Todo es inventado (negocio, productos, clientes, importes e imágenes):
//     si alguien hace scraping de la demo solo obtiene ficción.
//   * Determinista: el mismo día produce los mismos datos (PRNG con semilla).
//   * Consistente con los repos locales: los lotes son el stock actual, las
//     órdenes traen cabecera + renglones + pagos, cada renglón de stock
//     referencia el lote más antiguo de su producto/variación (para que
//     anular o ajustar una venta devuelva el stock al lote correcto), los
//     puntos salen del ledger y los gastos usan los estados que entienden
//     los filtros locales.
//   * Los importes están en MXN y no salen de ningún negocio real.
// ==============================================================================

import type {
    DBLocal, PerfilLocal, CategoriaLocal, ProductoLocal, VariacionLocal,
    LoteLocal, RecetaLocal, MovimientoLocal, VentaLocal, OrdenLocal,
    GastoLocal, GastoCategoriaLocal, GastoProgramadoLocal,
    ClienteLocal, MovimientoPuntosLocal, EtiquetaLocal, InteraccionLocal,
    TerminalLocal, TurnoLocal,
} from "../db"
import { redondear } from "../repos/utilidades"
import { dosDigitos, fechaHora, restarDias } from "./fechas"

// ============================================================================
// PRNG determinista (mulberry32)
// ============================================================================
function crearRng(semilla: number): () => number {
    let s = semilla >>> 0
    return () => {
        s = (s + 0x6D2B79F5) >>> 0
        let t = s
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

// ============================================================================
// Imágenes placeholder (SVG dataURL local: nada de Cloudinary)
// ============================================================================
function svgPlaceholder(texto: string, color: string, redondo = false): string {
    const rx = redondo ? "80" : "28"
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="#ffffff" stop-opacity=".45"/></linearGradient></defs><rect width="160" height="160" rx="${rx}" fill="url(#g)"/><text x="80" y="98" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="54" font-weight="700" fill="#ffffff">${texto}</text></svg>`
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function iniciales(nombre: string): string {
    return nombre.split(/\s+/).filter(Boolean).slice(0, 2)
        .map(p => p[0]?.toUpperCase() || "").join("")
}

// ============================================================================
// Catálogo ficticio
// ============================================================================
type TipoProducto = "stock" | "servicio" | "compuesto"

interface DefLote {
    costo: number
    precio: number
    stock: number
    diasAtras: number
}

interface DefVariacion {
    nombre: string
    precio: number
    costo: number
    lotes: DefLote[]
}

interface DefReceta {
    material: string
    /** Si el material se consume de una variación concreta. */
    variacion?: string
    cantidad: number
}

interface DefProducto {
    producto: string
    descripcion: string
    categorias: string[]
    codigo: string
    ubicacion: string
    /** Popularidad relativa para simular ventas. */
    peso: number
    tipo?: TipoProducto
    lotes?: DefLote[]
    variaciones?: DefVariacion[]
    precioVenta?: number
    costoVenta?: number
    costo_servicio?: number
    precio_servicio?: number
    receta?: DefReceta[]
}

const CATEGORIAS_DEF: { nombre: string; color: string }[] = [
    { nombre: "Bebidas calientes", color: "#8d6e63" },
    { nombre: "Bebidas frías", color: "#1e88e5" },
    { nombre: "Panadería", color: "#ef8f00" },
    { nombre: "Snacks", color: "#8e44ad" },
    { nombre: "Lácteos", color: "#00897b" },
    { nombre: "Abarrotes", color: "#c62828" },
    { nombre: "Limpieza", color: "#546e7a" },
    { nombre: "Promociones", color: "#d81b60" },
    { nombre: "Servicios", color: "#6a1b9a" },
]

const L = (costo: number, precio: number, stock: number, diasAtras: number): DefLote =>
    ({ costo, precio, stock, diasAtras })

const DEF_PRODUCTOS: DefProducto[] = [
    // ── Bebidas calientes ──
    {
        producto: "Café molido de olla", descripcion: "Mezcla artesanal de café de olla lista para preparar.",
        categorias: ["Bebidas calientes"], codigo: "AUR-001", ubicacion: "Estante A1", peso: 10,
        variaciones: [
            { nombre: "250 g", precio: 79, costo: 42, lotes: [L(40, 75, 10, 48), L(42, 79, 9, 12)] },
            { nombre: "500 g", precio: 148, costo: 78, lotes: [L(78, 148, 12, 20)] },
            { nombre: "1 kg", precio: 279, costo: 145, lotes: [L(145, 279, 6, 25)] },
        ],
    },
    {
        producto: "Café de especialidad", descripcion: "Grano de altura tostado en lotes pequeños.",
        categorias: ["Bebidas calientes"], codigo: "AUR-002", ubicacion: "Estante A1", peso: 5,
        precioVenta: 209, costoVenta: 124,
        lotes: [L(118, 199, 6, 45), L(125, 209, 8, 15)],
    },
    {
        producto: "Té verde orgánico", descripcion: "Caja con 20 sobres de té verde en hebras.",
        categorias: ["Bebidas calientes"], codigo: "AUR-003", ubicacion: "Estante A2", peso: 3,
        precioVenta: 109, costoVenta: 58, lotes: [L(58, 109, 16, 30)],
    },
    {
        producto: "Chocolate caliente en polvo", descripcion: "Chocolate en polvo para preparar con leche.",
        categorias: ["Bebidas calientes"], codigo: "AUR-004", ubicacion: "Estante A2", peso: 4,
        precioVenta: 139, costoVenta: 74, lotes: [L(74, 139, 12, 22)],
    },
    // ── Bebidas frías ──
    {
        producto: "Agua mineral 600 ml", descripcion: "Agua mineral natural sin gas.",
        categorias: ["Bebidas frías"], codigo: "AUR-005", ubicacion: "Refrigerador 1", peso: 9,
        precioVenta: 15, costoVenta: 7, lotes: [L(7, 15, 48, 10)],
    },
    {
        producto: "Refresco de cola 355 ml", descripcion: "Lata de refresco de cola.",
        categorias: ["Bebidas frías"], codigo: "AUR-006", ubicacion: "Refrigerador 1", peso: 8,
        precioVenta: 21, costoVenta: 11, lotes: [L(11, 21, 36, 10)],
    },
    {
        producto: "Jugo de naranja 1 L", descripcion: "Jugo 100 % natural de naranja.",
        categorias: ["Bebidas frías"], codigo: "AUR-007", ubicacion: "Refrigerador 2", peso: 5,
        precioVenta: 39, costoVenta: 22, lotes: [L(22, 39, 14, 8)],
    },
    {
        producto: "Bebida isotónica 500 ml", descripcion: "Bebida deportiva sabor cítrico.",
        categorias: ["Bebidas frías", "Promociones"], codigo: "AUR-008", ubicacion: "Refrigerador 2", peso: 4,
        precioVenta: 32, costoVenta: 16, lotes: [L(16, 32, 20, 9)],
    },
    // ── Panadería ──
    {
        producto: "Pan de caja integral", descripcion: "Pan de caja integral 680 g.",
        categorias: ["Panadería"], codigo: "AUR-009", ubicacion: "Estante B1", peso: 4,
        precioVenta: 56, costoVenta: 32, lotes: [L(32, 56, 10, 6)],
    },
    {
        producto: "Concha de vainilla", descripcion: "Concha tradicional de vainilla, horneada cada día.",
        categorias: ["Panadería"], codigo: "AUR-010", ubicacion: "Charola panadería", peso: 8,
        precioVenta: 13, costoVenta: 6, lotes: [L(6, 13, 22, 2)],
    },
    {
        producto: "Muffin de arándano", descripcion: "Muffin casero de arándano.",
        categorias: ["Panadería", "Promociones"], codigo: "AUR-011", ubicacion: "Charola panadería", peso: 6,
        precioVenta: 22, costoVenta: 9, lotes: [L(9, 22, 16, 2)],
    },
    {
        producto: "Rol de canela", descripcion: "Rol de canela glaseado.",
        categorias: ["Panadería"], codigo: "AUR-012", ubicacion: "Charola panadería", peso: 6,
        precioVenta: 20, costoVenta: 8, lotes: [L(8, 20, 14, 2)],
    },
    // ── Snacks ──
    {
        producto: "Barrita de granola", descripcion: "Barrita de granola con miel y almendras.",
        categorias: ["Snacks", "Promociones"], codigo: "AUR-013", ubicacion: "Estante C1", peso: 5,
        precioVenta: 19, costoVenta: 9, lotes: [L(9, 19, 30, 14)],
    },
    {
        producto: "Cacahuates japoneses 200 g", descripcion: "Cacahuates japoneses tostados.",
        categorias: ["Snacks"], codigo: "AUR-014", ubicacion: "Estante C1", peso: 4,
        precioVenta: 29, costoVenta: 14, lotes: [L(14, 29, 18, 18)],
    },
    {
        producto: "Galletas de avena", descripcion: "Paquete de galletas de avena integral.",
        categorias: ["Snacks", "Promociones"], codigo: "AUR-015", ubicacion: "Estante C2", peso: 5,
        precioVenta: 24, costoVenta: 11, lotes: [L(11, 24, 24, 16)],
    },
    {
        producto: "Totopos de maíz 300 g", descripcion: "Totopos de maíz con sal de grano.",
        categorias: ["Snacks"], codigo: "AUR-016", ubicacion: "Estante C2", peso: 5,
        precioVenta: 36, costoVenta: 18, lotes: [L(18, 36, 15, 13)],
    },
    // ── Lácteos ──
    {
        producto: "Leche entera 1 L", descripcion: "Leche entera pasteurizada.",
        categorias: ["Lácteos"], codigo: "AUR-017", ubicacion: "Refrigerador 3", peso: 8,
        precioVenta: 29, costoVenta: 18, lotes: [L(18, 29, 20, 5)],
    },
    {
        producto: "Yogur natural 900 g", descripcion: "Yogur natural sin azúcar añadida.",
        categorias: ["Lácteos"], codigo: "AUR-018", ubicacion: "Refrigerador 3", peso: 4,
        precioVenta: 49, costoVenta: 28, lotes: [L(28, 49, 10, 5)],
    },
    {
        producto: "Queso panela 400 g", descripcion: "Queso panela fresco de productor local.",
        categorias: ["Lácteos"], codigo: "AUR-019", ubicacion: "Refrigerador 3", peso: 3,
        precioVenta: 79, costoVenta: 44, lotes: [L(44, 79, 9, 4)],
    },
    // ── Abarrotes ──
    {
        producto: "Arroz integral 1 kg", descripcion: "Arroz integral de grano largo.",
        categorias: ["Abarrotes"], codigo: "AUR-020", ubicacion: "Estante D1", peso: 4,
        precioVenta: 42, costoVenta: 24, lotes: [L(24, 42, 18, 26)],
    },
    {
        producto: "Frijol negro 1 kg", descripcion: "Frijol negro seleccionado.",
        categorias: ["Abarrotes"], codigo: "AUR-021", ubicacion: "Estante D1", peso: 4,
        precioVenta: 45, costoVenta: 26, lotes: [L(26, 45, 16, 26)],
    },
    {
        producto: "Aceite de oliva 500 ml", descripcion: "Aceite de oliva extra virgen.",
        categorias: ["Abarrotes"], codigo: "AUR-022", ubicacion: "Estante D2", peso: 2,
        precioVenta: 159, costoVenta: 92, lotes: [L(92, 159, 8, 35)],
    },
    {
        producto: "Avena en hojuelas 800 g", descripcion: "Avena en hojuelas integral.",
        categorias: ["Abarrotes"], codigo: "AUR-023", ubicacion: "Estante D2", peso: 3,
        precioVenta: 38, costoVenta: 21, lotes: [L(21, 38, 12, 21)],
    },
    {
        producto: "Miel de abeja", descripcion: "Miel de abeja 100 % pura de la región.",
        categorias: ["Abarrotes"], codigo: "AUR-024", ubicacion: "Estante D3", peso: 4,
        variaciones: [
            { nombre: "250 g", precio: 89, costo: 48, lotes: [L(48, 89, 10, 28)] },
            { nombre: "500 g", precio: 165, costo: 90, lotes: [L(90, 165, 6, 28)] },
        ],
    },
    {
        producto: "Pasta integral 500 g", descripcion: "Pasta de trigo integral.",
        categorias: ["Abarrotes"], codigo: "AUR-025", ubicacion: "Estante D2", peso: 3,
        precioVenta: 31, costoVenta: 16, lotes: [L(16, 31, 14, 19)],
    },
    // ── Limpieza ──
    {
        producto: "Jabón líquido para trastes 750 ml", descripcion: "Jabón líquido con aroma a limón.",
        categorias: ["Limpieza"], codigo: "AUR-026", ubicacion: "Estante E1", peso: 3,
        precioVenta: 45, costoVenta: 24, lotes: [L(24, 45, 12, 24)],
    },
    {
        producto: "Papel de baño 4 rollos", descripcion: "Paquete de 4 rollos de papel de baño.",
        categorias: ["Limpieza"], codigo: "AUR-027", ubicacion: "Estante E1", peso: 4,
        precioVenta: 49, costoVenta: 28, lotes: [L(28, 49, 14, 17)],
    },
    {
        producto: "Detergente en polvo 1 kg", descripcion: "Detergente en polvo multiusos.",
        categorias: ["Limpieza"], codigo: "AUR-028", ubicacion: "Estante E2", peso: 2,
        precioVenta: 75, costoVenta: 42, lotes: [L(42, 75, 9, 23)],
    },
    // ── Servicios y compuestos ──
    {
        producto: "Entrega a domicilio", descripcion: "Envío local en un radio de 3 km.",
        categorias: ["Servicios"], codigo: "AUR-029", ubicacion: "Mostrador", peso: 2,
        tipo: "servicio", costo_servicio: 5, precio_servicio: 35,
    },
    {
        producto: "Canasta desayuno", descripcion: "Combo de café de olla 250 g, pan de caja y miel 250 g.",
        categorias: ["Promociones"], codigo: "AUR-030", ubicacion: "Mostrador", peso: 2,
        tipo: "compuesto", costo_servicio: 120, precio_servicio: 219,
        receta: [
            { material: "Café molido de olla", variacion: "250 g", cantidad: 1 },
            { material: "Pan de caja integral", cantidad: 1 },
            { material: "Miel de abeja", variacion: "250 g", cantidad: 1 },
        ],
    },
]

// ============================================================================
// Clientes, etiquetas y otros catálogos ficticios
// ============================================================================
const NOMBRES_CLIENTES = [
    "María López", "José Hernández", "Ana Torres", "Luis Ramírez", "Sofía Castillo",
    "Diego Morales", "Valeria Ortiz", "Jorge Mendoza", "Camila Rojas", "Ricardo Vega",
    "Fernanda Cruz", "Andrés Navarro", "Paola Guzmán", "Miguel Ángel Reyes", "Daniela Flores",
    "Emilio Cárdenas", "Renata Salazar", "Óscar Domínguez", "Lucía Ibarra", "Tomás Aguilar",
]

const ETIQUETAS_DEF: EtiquetaLocal[] = [
    { id: "demo-etq-1", nombre: "Frecuente", color: "#2e7d32" },
    { id: "demo-etq-2", nombre: "Mayorista", color: "#1565c0" },
    { id: "demo-etq-3", nombre: "VIP", color: "#8e24aa" },
    { id: "demo-etq-4", nombre: "Cumpleaños", color: "#ef6c00" },
]

const NOTAS_CRM = [
    "Prefiere pagar con tarjeta.",
    "Le interesa el café de especialidad.",
    "Pidió factura del último ticket.",
    "Suele comprar los fines de semana.",
    "Preguntó por precios de mayoreo para su negocio.",
    "Compra panadería casi todos los días.",
]

const TERMINALES_DEF: TerminalLocal[] = [
    {
        id: "demo-term-1", nombre: "Terminal Mostrador", banco: "Banco Demo",
        comision_debito_pct: 1.5, comision_credito_pct: 3.2, comision_fija: 0, activo: true,
    },
    {
        id: "demo-term-2", nombre: "Terminal Móvil", banco: "Banco Demo",
        comision_debito_pct: 1.8, comision_credito_pct: 3.5, comision_fija: 0.5, activo: true,
    },
]

const CATEGORIAS_GASTO = ["Renta", "Servicios", "Proveedores", "Nómina", "Marketing", "Otros"]

// ============================================================================
// Construcción de los datos
// ============================================================================
interface Sellable {
    producto: string
    variacion?: string
    tipo: TipoProducto
    precio: number
    costo: number
    peso: number
}

export async function sembrarDemo(db: DBLocal, hoy: string): Promise<void> {
    const rng = crearRng(0x5eed2026)

    // ── Utilidades de calendario relativo a hoy ──
    const [hy, hm, hd] = hoy.split("-").map(Number)
    /** Día del mes relativo (0 = mes actual, 1 = mes anterior; -1 = mes siguiente). */
    const diaRelativo = (mesesAtras: number, dia: number): string => {
        const base = new Date(hy, (hm - 1) - mesesAtras, 1)
        const y = base.getFullYear()
        const m0 = base.getMonth()
        const max = new Date(y, m0 + 1, 0).getDate()
        const d = Math.min(Math.max(1, dia), max)
        return `${y}-${dosDigitos(m0 + 1)}-${dosDigitos(d)}`
    }

    // ── Perfil ──
    const perfil: PerfilLocal = {
        id: 1,
        empresa: "Tienda Aurora · Demo",
        logo: svgPlaceholder("TA", "#6d4c41", true),
        zona_horaria: "America/Mexico_City",
        metodo_pago_default: "efectivo",
        gasto_comision_automatico: false,
        dias_cerrados: [],
        clientes_activos: true,
        puntos_activos: true,
        puntos_valor_punto: 1,
        puntos_modo: "por_gasto",
        puntos_gasto_monto: 10,
        puntos_gasto_pts: 1,
        puntos_fijos: null,
        modo_precio_sugerido: "antiguo",
        giro: "tienda",
        modulos: null,
        modo_empleados: false,
        empleado_sesion_horas: 12,
        telefono: "999 000 0000",
        correo: "hola@tienda-aurora.demo",
        instagram: "tienda.aurora.demo",
        facebook: "",
        tiktok: "",
        sitio_web: "",
        maps: "",
    }

    // ── Categorías ──
    const categorias: CategoriaLocal[] = CATEGORIAS_DEF.map((c, i) => ({
        id: `demo-cat-${i + 1}`,
        nombre: c.nombre,
        slug: c.nombre.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-"),
        visible_en_catalogo: true,
        orden: i,
    }))
    const colorCategoria = new Map(CATEGORIAS_DEF.map(c => [c.nombre, c.color]))

    // ── Variaciones: ids explícitos para que lotes y recetas apunten bien ──
    const variacionIds = new Map<string, number>()
    let sigVarId = 1
    for (const def of DEF_PRODUCTOS) {
        for (const v of def.variaciones ?? []) {
            variacionIds.set(`${def.producto}||${v.nombre}`, sigVarId++)
        }
    }

    const productos: ProductoLocal[] = []
    const variaciones: VariacionLocal[] = []
    const lotes: LoteLocal[] = []
    const movimientos: MovimientoLocal[] = []
    const recetas: RecetaLocal[] = []
    const sellables: Sellable[] = []
    let sigLote = 1
    let sigMov = 1

    const agregarLote = (
        producto: string, lote: DefLote, variacion?: { id: number; nombre: string },
    ): LoteLocal => {
        const fechaEntrada = restarDias(hoy, lote.diasAtras)
        const fila: LoteLocal = {
            id_lote: `demo-lote-${dosDigitos(sigLote++)}`,
            producto,
            costo: lote.costo,
            precio_venta: lote.precio,
            stock_lote: lote.stock,
            fecha_entrada: fechaEntrada,
            estado: "Activo",
            variacion_id: variacion?.id ?? null,
            variacion: variacion?.nombre,
        }
        lotes.push(fila)
        movimientos.push({
            id: `demo-mov-${dosDigitos(sigMov++)}`,
            producto_id: null,
            producto,
            variacion: variacion?.nombre ?? null,
            id_lote: fila.id_lote,
            tipo: "entrada",
            origen: "restock",
            cantidad: lote.stock,
            stock_resultante: lote.stock,
            referencia_id: null,
            concepto: "Carga inicial de inventario (demo)",
            fecha: fechaHora(fechaEntrada, 9, 15),
        })
        return fila
    }

    for (const def of DEF_PRODUCTOS) {
        const tipo: TipoProducto = def.tipo ?? "stock"
        const color = colorCategoria.get(def.categorias[0]) || "#607d8b"
        productos.push({
            producto: def.producto,
            descripcion: def.descripcion,
            imagen: svgPlaceholder(iniciales(def.producto), color),
            estado: "Activo",
            categorias: def.categorias,
            codigo_interno: def.codigo,
            ubicacion: def.ubicacion,
            visible_en_catalogo: true,
            tipo_producto: tipo,
            ...(tipo === "stock" ? {} : {
                costo_servicio: def.costo_servicio ?? 0,
                precio_servicio: def.precio_servicio ?? 0,
            }),
        })

        if (def.variaciones?.length) {
            for (const v of def.variaciones) {
                const id = variacionIds.get(`${def.producto}||${v.nombre}`)!
                variaciones.push({
                    id,
                    producto: def.producto,
                    nombre: v.nombre,
                    precio: v.precio,
                    foto: svgPlaceholder(iniciales(v.nombre) || v.nombre, color),
                    tamano_cm: null,
                })
                for (const lote of v.lotes) agregarLote(def.producto, lote, { id, nombre: v.nombre })
                sellables.push({
                    producto: def.producto, variacion: v.nombre, tipo: "stock",
                    precio: v.precio, costo: v.costo, peso: def.peso / def.variaciones!.length,
                })
            }
        } else if (tipo === "stock") {
            for (const lote of def.lotes ?? []) agregarLote(def.producto, lote)
            const ultimo = def.lotes?.[def.lotes.length - 1]
            sellables.push({
                producto: def.producto, tipo: "stock",
                precio: def.precioVenta ?? ultimo?.precio ?? 0,
                costo: def.costoVenta ?? ultimo?.costo ?? 0,
                peso: def.peso,
            })
        } else {
            // servicio o compuesto: sin lotes; precio/costo viven en el producto
            for (const r of def.receta ?? []) {
                const variacionId = r.variacion
                    ? variacionIds.get(`${r.material}||${r.variacion}`) ?? null
                    : null
                recetas.push({
                    producto: def.producto,
                    material: r.material,
                    cantidad: r.cantidad,
                    variacion_id: variacionId,
                })
            }
            sellables.push({
                producto: def.producto, tipo,
                precio: def.precio_servicio ?? 0,
                costo: def.costo_servicio ?? 0,
                peso: def.peso,
            })
        }
    }

    // ── Lote PEPS por producto/variación para los renglones de venta ──
    // El seed guarda el stock ACTUAL en los lotes; el consumo sintético de
    // cada venta apunta al lote activo más antiguo de su producto/variación.
    // Así restituirStock (anular/aumentar cantidad) devuelve stock a un lote
    // real en lugar de no hacer nada, sin inflar el ledger con 3,000 salidas
    // históricas artificiales.
    const loteVentaPorClave = new Map<string, LoteLocal>()
    for (const l of lotes) {
        if (l.estado !== "Activo") continue
        const clave = `${l.producto}||${l.variacion ?? ""}`
        const previo = loteVentaPorClave.get(clave)
        if (!previo || l.fecha_entrada < previo.fecha_entrada) loteVentaPorClave.set(clave, l)
    }

    // ── Terminales y turno abierto de hoy ──
    // El turno abierto evita el aviso «Sin turno» al primer cobro de la demo:
    // el visitante puede vender de inmediato y las ventas de hoy entran a la caja.
    const terminales: TerminalLocal[] = TERMINALES_DEF
    const TURNO_ABIERTO_ID = "demo-turno-1"
    const turnos: TurnoLocal[] = [{
        id: TURNO_ABIERTO_ID,
        estado: "Abierto",
        abierta_en: fechaHora(hoy, 8, 30),
        cerrada_en: null,
        monto_apertura: 500,
        efectivo_esperado: null,
        efectivo_contado: null,
        diferencia: null,
        notas: "Turno de ejemplo",
        num_ordenes: 0,
        total_turno: 0,
        efectivo_cobrado: 0,
    }]

    // ── Clientes base ──
    const clientesBase = NOMBRES_CLIENTES.map((nombre, i) => {
        const num = i + 1
        const diasRegistro = 3 + Math.floor(rng() * 158)
        return {
            id: `demo-cli-${dosDigitos(num)}`,
            nombre,
            email: `cliente${dosDigitos(num)}@ejemplo.demo`,
            telefono: `999 000 ${String(num).padStart(4, "0")}`,
            notas: null as string | null,
            pin_hash: null,
            activo: true,
            fecha_registro: restarDias(hoy, diasRegistro),
            cumpleanos: `${dosDigitos(1 + Math.floor(rng() * 12))}-${dosDigitos(1 + Math.floor(rng() * 28))}`,
            origen: ["POS", "Tienda", "Referido"][i % 3],
        }
    })

    // ── Ventas: generación de órdenes con renglones y pagos ──
    interface OrdenCruda {
        fecha: string
        lineas: { item: Sellable; cantidad: number }[]
        estado: "Activa" | "Anulada"
        cliente_id: string | null
    }

    const pesoTotal = sellables.reduce((s, x) => s + x.peso, 0)
    const elegirSellable = (): Sellable => {
        let r = rng() * pesoTotal
        for (const s of sellables) {
            r -= s.peso
            if (r <= 0) return s
        }
        return sellables[sellables.length - 1]
    }
    const tick = (): number => {
        const r = rng()
        if (r < 0.32) return 1
        if (r < 0.72) return 2
        if (r < 0.92) return 3
        return 4
    }

    const ordenesCrudas: OrdenCruda[] = []

    const agregarTicket = (dia: string, estado: "Activa" | "Anulada") => {
        const hora = 9 + Math.floor(rng() * 10) // 9..18
        const minuto = Math.floor(rng() * 60)
        const nLineas = tick()
        const lineas: OrdenCruda["lineas"] = []
        for (let i = 0; i < nLineas; i++) {
            const item = elegirSellable()
            const cantidad = item.precio < 40 && rng() < 0.35 ? 2 : 1
            lineas.push({ item, cantidad })
        }
        const cliente_id = estado === "Activa" && rng() < 0.34
            ? clientesBase[Math.floor(rng() * clientesBase.length)].id
            : null
        ordenesCrudas.push({ fecha: fechaHora(dia, hora, minuto), lineas, estado, cliente_id })
    }

    for (let mesesAtras = 5; mesesAtras >= 0; mesesAtras--) {
        if (mesesAtras === 0) {
            // Mes actual: solo hasta hoy, con volumen proporcional a los días
            // corridos (≈ 8.5 tickets/día) para que «Este mes» nunca se vea vacío.
            const cantidad = Math.max(6, Math.round(hd * 8.5))
            for (let i = 0; i < cantidad; i++) {
                const dia = 1 + Math.floor(rng() * hd)
                const estado = rng() < 0.015 && dia < hd ? "Anulada" : "Activa"
                agregarTicket(diaRelativo(0, dia), estado)
            }
            // Asegura actividad reciente en «hoy» (y un par de días atrás) para
            // que los primeros días del mes y los presets de hoy tengan datos.
            for (let i = 0; i < 4; i++) agregarTicket(hoy, "Activa")
            if (hd > 1) for (let i = 0; i < 2; i++) agregarTicket(restarDias(hoy, 1), "Activa")
            if (hd > 2) agregarTicket(restarDias(hoy, 2), "Activa")
        } else {
            const max = new Date(hy, (hm - 1) - mesesAtras + 1, 0).getDate()
            const cantidad = 250 + Math.floor(rng() * 30)
            for (let i = 0; i < cantidad; i++) {
                const dia = 1 + Math.floor(rng() * max)
                const estado = rng() < 0.025 ? "Anulada" : "Activa"
                agregarTicket(diaRelativo(mesesAtras, dia), estado)
            }
        }
    }

    ordenesCrudas.sort((a, b) => a.fecha.localeCompare(b.fecha))

    const ordenes: OrdenLocal[] = []
    const ventas: VentaLocal[] = []
    const puntosMov: MovimientoPuntosLocal[] = []
    const saldoPuntos = new Map<string, number>(clientesBase.map(c => [c.id, 0]))
    const totalGastado = new Map<string, number>(clientesBase.map(c => [c.id, 0]))
    let sigPunto = 1

    const comisionDe = (terminal: TerminalLocal, metodo: string, monto: number): number => {
        const pct = metodo === "tarjeta_debito" ? terminal.comision_debito_pct : terminal.comision_credito_pct
        return redondear(monto * (pct || 0) / 100 + (terminal.comision_fija || 0))
    }

    ordenesCrudas.forEach((cruda, idx) => {
        const id = `demo-ord-${String(idx + 1).padStart(4, "0")}`
        const n_ticket = idx + 1
        const totalLineas = redondear(cruda.lineas.reduce(
            (s, l) => s + redondear(l.item.precio * l.cantidad), 0
        ))
        const ganancia = redondear(cruda.lineas.reduce(
            (s, l) => s + redondear(l.item.precio * l.cantidad - l.item.costo * l.cantidad), 0
        ))
        const propina = cruda.estado === "Activa" && rng() < 0.12 ? redondear(totalLineas * 0.1) : 0
        const total = redondear(totalLineas + propina)

        // ── Pago ──
        const rMetodo = rng()
        let metodo_pago: string
        let pagos: NonNullable<OrdenLocal["pagos"]>
        let monto_recibido: number | null = null
        let cambio: number | null = null
        let comision_total = 0

        if (rMetodo < 0.38) {
            metodo_pago = "efectivo"
            const recibido = Math.ceil(total / 50) * 50
            monto_recibido = recibido
            cambio = redondear(recibido - total)
            pagos = [{ metodo: "efectivo", monto: total, referencia: null, terminal_id: null, comision: 0 }]
        } else if (rMetodo < 0.86) {
            metodo_pago = rMetodo < 0.62 ? "tarjeta_debito" : "tarjeta_credito"
            const terminal = terminales[rng() < 0.7 ? 0 : 1]
            const comision = comisionDe(terminal, metodo_pago, total)
            comision_total = comision
            pagos = [{
                metodo: metodo_pago,
                monto: total,
                referencia: String(1000 + Math.floor(rng() * 9000)),
                terminal_id: terminal.id,
                comision,
            }]
        } else {
            metodo_pago = "mixto"
            const terminal = terminales[rng() < 0.7 ? 0 : 1]
            const parteTarjeta = redondear(total * 0.6)
            const parteEfectivo = redondear(total - parteTarjeta)
            const comision = comisionDe(terminal, "tarjeta_debito", parteTarjeta)
            comision_total = comision
            pagos = [
                { metodo: "efectivo", monto: parteEfectivo, referencia: null, terminal_id: null, comision: 0 },
                {
                    metodo: "tarjeta_debito",
                    monto: parteTarjeta,
                    referencia: String(1000 + Math.floor(rng() * 9000)),
                    terminal_id: terminal.id,
                    comision,
                },
            ]
        }

        ordenes.push({
            id,
            n_ticket,
            fecha: cruda.fecha,
            total,
            ganancia,
            cantidad_items: cruda.lineas.length,
            estado: cruda.estado,
            metodo_pago,
            pagos,
            propina,
            monto_recibido,
            cambio,
            comision_total,
            cliente_id: cruda.cliente_id,
            turno_id: cruda.fecha.slice(0, 10) === hoy ? TURNO_ABIERTO_ID : null,
        })

        for (const l of cruda.lineas) {
            const totalLinea = redondear(l.item.precio * l.cantidad)
            const loteVenta = l.item.tipo === "stock"
                ? loteVentaPorClave.get(`${l.item.producto}||${l.item.variacion ?? ""}`)
                : undefined
            ventas.push({
                orden_id: id,
                n_ticket,
                fecha: cruda.fecha,
                producto: l.item.producto,
                cantidad: l.cantidad,
                precio_lista: l.item.precio,
                precio_real: l.item.precio,
                costo_unitario: l.item.costo,
                total_venta: totalLinea,
                ganancia_bruta: redondear(totalLinea - l.item.costo * l.cantidad),
                estado: cruda.estado === "Anulada" ? "Anulada" : "Activo",
                tipo_producto: l.item.tipo,
                variacion: l.item.variacion,
                descripcion: null,
                categoria: null,
                id_lote: loteVenta?.id_lote ?? null,
                consumo: loteVenta
                    ? [{
                        material: l.item.producto,
                        id_lote: loteVenta.id_lote,
                        cantidad: l.cantidad,
                        costo: loteVenta.costo,
                    }]
                    : null,
            })
        }

        // ── Puntos y total gastado del cliente (solo tickets activos) ──
        if (cruda.estado === "Activa" && cruda.cliente_id) {
            totalGastado.set(cruda.cliente_id, redondear((totalGastado.get(cruda.cliente_id) || 0) + total))
            const puntos = Math.floor(total / 10) // 1 punto por cada $10
            if (puntos > 0) {
                saldoPuntos.set(cruda.cliente_id, (saldoPuntos.get(cruda.cliente_id) || 0) + puntos)
                puntosMov.push({
                    id: `demo-pm-${String(sigPunto++).padStart(4, "0")}`,
                    cliente_id: cruda.cliente_id,
                    tipo: "ganados",
                    puntos,
                    valor_monetario: redondear(puntos * 1),
                    concepto: `Compra · Ticket #${n_ticket}`,
                    fecha: cruda.fecha,
                    orden_id: id,
                })
            }
        }
    })

    // ── Canjes y ajustes del ledger de puntos ──
    const clientesConSaldo = [...saldoPuntos.entries()].filter(([, v]) => v >= 30).slice(0, 8)
    clientesConSaldo.forEach(([clienteId, saldo], i) => {
        const canje = Math.min(30, Math.floor(saldo / 10) * 10)
        if (canje <= 0) return
        saldoPuntos.set(clienteId, saldo - canje)
        puntosMov.push({
            id: `demo-pm-canje-${i + 1}`,
            cliente_id: clienteId,
            tipo: "canjeados",
            puntos: -canje,
            valor_monetario: -redondear(canje * 1),
            concepto: "Canje de productos en tienda",
            fecha: fechaHora(restarDias(hoy, 1 + (i % 12)), 13, 20 + i),
            orden_id: null,
        })
    })
    // Un ajuste manual para que el CRM muestre los tres tipos de movimiento
    const clienteAjuste = clientesBase[2]
    saldoPuntos.set(clienteAjuste.id, (saldoPuntos.get(clienteAjuste.id) || 0) + 10)
    puntosMov.push({
        id: "demo-pm-ajuste-1",
        cliente_id: clienteAjuste.id,
        tipo: "ajuste",
        puntos: 10,
        valor_monetario: 10,
        concepto: "Bono de bienvenida",
        fecha: fechaHora(restarDias(hoy, 40), 11, 0),
        orden_id: null,
    })

    const clientes: ClienteLocal[] = clientesBase.map(c => ({
        ...c,
        saldo_puntos: saldoPuntos.get(c.id) || 0,
        total_gastado: totalGastado.get(c.id) || 0,
    }))

    // ── Etiquetas e interacciones CRM ──
    const clientesEtiquetas: { cliente_id: string; etiqueta_id: string }[] = []
    clientesBase.forEach((c, i) => {
        if (i % 3 === 0) clientesEtiquetas.push({ cliente_id: c.id, etiqueta_id: "demo-etq-1" })
        if (i % 4 === 0) clientesEtiquetas.push({ cliente_id: c.id, etiqueta_id: "demo-etq-2" })
        if (i % 7 === 0) clientesEtiquetas.push({ cliente_id: c.id, etiqueta_id: "demo-etq-3" })
        if (i % 5 === 0) clientesEtiquetas.push({ cliente_id: c.id, etiqueta_id: "demo-etq-4" })
    })
    const interacciones: InteraccionLocal[] = NOTAS_CRM.map((texto, i) => ({
        id: `demo-int-${i + 1}`,
        cliente_id: clientesBase[(i * 2) % clientesBase.length].id,
        tipo: (["nota", "llamada", "visita", "promo"] as const)[i % 4],
        texto,
        creado_por: "Dueño",
        fecha: fechaHora(restarDias(hoy, 2 + i * 4), 12, 10 + i * 5),
    }))

    // ── Gastos ──
    const gastos: GastoLocal[] = []
    const agregarGasto = (
        mesesAtras: number, dia: number, categoria: string, descripcion: string,
        monto: number, estado = "Activo",
    ) => {
        // En el mes actual no inventamos gastos con fecha futura
        if (mesesAtras === 0 && dia > hd) return
        gastos.push({
            fecha: diaRelativo(mesesAtras, dia),
            categoria,
            descripcion,
            monto: redondear(monto),
            estado,
            gasto_programado_id: null,
        })
    }

    // Gastos operativos moderados frente a las ventas: la demo debe mostrar un
    // negocio sano cualquier día del mes (aun con el mes en curso). El costo de
    // los productos ya vive en la ganancia bruta (no se duplica aquí).
    for (let mesesAtras = 5; mesesAtras >= 0; mesesAtras--) {
        agregarGasto(mesesAtras, 3, "Renta", "Renta del local", 1500)
        agregarGasto(mesesAtras, 5, "Servicios", "Internet y teléfono", 649)
        agregarGasto(mesesAtras, 12, "Servicios", "Luz y agua", 780 + Math.round(rng() * 320))
        agregarGasto(mesesAtras, 8, "Proveedores", "Bolsas, empaques y etiquetas", 480 + Math.round(rng() * 180))
        agregarGasto(mesesAtras, 22, "Proveedores", "Insumos de limpieza y degustación", 260 + Math.round(rng() * 140))
        agregarGasto(mesesAtras, 15, "Nómina", "Nómina quincenal", 1600)
        const ultimoDia = new Date(hy, (hm - 1) - mesesAtras + 1, 0).getDate()
        agregarGasto(mesesAtras, ultimoDia, "Nómina", "Nómina quincenal", 1600)
        agregarGasto(mesesAtras, 20, "Marketing", "Publicidad en redes locales", 450)
    }
    // Movimientos del mes actual que alimentan los KPIs de pendientes/descartados
    agregarGasto(0, hd, "Servicios", "Mantenimiento del refrigerador", 1450, "Pendiente")
    agregarGasto(0, hd, "Proveedores", "Pedido especial a proveedor", 860, "Pendiente")
    agregarGasto(0, 1, "Otros", "Cotización de rotulación", 900, "Descartado")

    const gastosCategorias: GastoCategoriaLocal[] = CATEGORIAS_GASTO.map((nombre, i) => ({
        id: `demo-gc-${i + 1}`, nombre,
    }))

    const gastosProgramados: GastoProgramadoLocal[] = [
        {
            id: "demo-gp-1", nombre: "Renta del local", tipo: "fijo", valor: 1500,
            frecuencia: "mensual", proxima_fecha: diaRelativo(-1, 3), ultimo_monto: 1500,
        },
        {
            id: "demo-gp-2", nombre: "Internet y teléfono", tipo: "fijo", valor: 649,
            frecuencia: "mensual", proxima_fecha: diaRelativo(-1, 5), ultimo_monto: 649,
        },
        {
            id: "demo-gp-3", nombre: "Fondo de marketing", tipo: "porcentaje", valor: 2,
            frecuencia: "mensual", proxima_fecha: diaRelativo(-1, 20), ultimo_monto: null,
        },
    ]

    // ── Escritura atómica ──
    await db.transaction("rw", db.tables, async () => {
        for (const t of db.tables) await t.clear()
        await db.perfil.put(perfil)
        await db.categorias.bulkPut(categorias)
        await db.productos.bulkPut(productos)
        await db.variaciones.bulkPut(variaciones)
        await db.lotes.bulkPut(lotes)
        await db.recetas.bulkAdd(recetas)
        await db.movimientos.bulkPut(movimientos)
        await db.terminales.bulkPut(terminales)
        await db.turnos.bulkPut(turnos)
        await db.ordenes.bulkPut(ordenes)
        await db.ventas.bulkAdd(ventas)
        await db.clientes.bulkPut(clientes)
        await db.clientes_puntos.bulkPut(puntosMov)
        await db.clientes_etiquetas.bulkPut(ETIQUETAS_DEF)
        await db.clientes_cliente_etiqueta.bulkPut(clientesEtiquetas)
        await db.clientes_interacciones.bulkPut(interacciones)
        await db.gastos_categorias.bulkPut(gastosCategorias)
        await db.gastos.bulkAdd(gastos)
        await db.gastos_programados.bulkPut(gastosProgramados)
    })
}
