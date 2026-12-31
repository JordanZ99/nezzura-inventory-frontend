// ==============================================================================
// src/lib/local/demo/seed.ts
// Datos FICTICIOS de la cuenta demo: la tostadora de café «Tostadora Cumbre ·
// Demo» con 6 meses de historia relativa a `hoy` (ventas, gastos, clientes y
// puntos incluidos).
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
import { imagenProductoDemo, imagenVariacionDemo, LOGO_DEMO } from "./imagenes"
import seedOverrides from "./seed.overrides.json"

/**
 * Versión del CONTENIDO sembrado. Súbela cuando cambie el catálogo o la
 * ambientación de la demo: `asegurarDemo` re-siembra una vez a quien tenga
 * guardada otra versión, sin obligarle a reiniciar la demo.
 *   v1 = antigua «Tienda Aurora» (sin marca de versión)
 *   v2 = tostadora con cajas/kits, suscripción y servicios
 *   v3 = solo producto físico + cafés/frappes preparados con receta
 *   v4 = ilustraciones SVG propias por producto, variación y logo
 *   v5 = cafés en grano con fotos realistas (WebP) en public/demo/productos
 *   v6 = 2 molidos, capuchino, cold brew, báscula, brownie y concha con foto
 *   v7 = catálogo demo con plantilla Editorial, fotos y estado Inactivo guardados en la seed
 */
export const DEMO_SEED_VERSION = 7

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
// Catálogo ficticio
// ============================================================================
type TipoProducto = "stock" | "servicio" | "compuesto"

export interface DefLote {
    costo: number
    precio: number
    stock: number
    diasAtras: number
}

export interface DefVariacion {
    nombre: string
    precio: number
    costo: number
    lotes: DefLote[]
    /** Foto propia de la variación (si difiere de la generada por nombre). */
    foto?: string
}

export interface DefReceta {
    material: string
    /** Si el material se consume de una variación concreta. */
    variacion?: string
    cantidad: number
}

export interface DefProducto {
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
    /** false = insumo interno (no se publica en el catálogo, pero sí en POS). */
    visible?: boolean
    /** Imagen propia del producto (si difiere de la generada por nombre). */
    imagen?: string
    /** Orden manual del catálogo (null/undefined = alfabético). */
    orden_catalogo?: number | null
    /** Estado del producto en la demo (Inactivo = oculto de POS/inventario). */
    estado?: "Activo" | "Inactivo"
}

export const CATEGORIAS_DEF: string[] = [
    "Café de origen",
    "Mezclas de la casa",
    "Café molido",
    "Cafetería",
    "Insumos de barra",
    "Métodos y accesorios",
    "Repostería",
    "Promociones",
]

const L = (costo: number, precio: number, stock: number, diasAtras: number): DefLote =>
    ({ costo, precio, stock, diasAtras })

export const DEF_PRODUCTOS: DefProducto[] = [
    // ── Café de origen (grano) ──
    {
        producto: "Café Chiapas en grano", descripcion: "Grano de altura de Chiapas, tueste medio. Notas de cacao y nuez.",
        categorias: ["Café de origen"], codigo: "CUM-001", ubicacion: "Estante grano tostado", peso: 6,
        variaciones: [
            { nombre: "250 g", precio: 139, costo: 74, lotes: [L(72, 139, 14, 40), L(74, 139, 10, 12)] },
            { nombre: "500 g", precio: 249, costo: 132, lotes: [L(128, 249, 9, 35), L(132, 249, 7, 10)] },
            { nombre: "1 kg", precio: 449, costo: 238, lotes: [L(232, 449, 6, 28), L(238, 449, 5, 8)] },
            { nombre: "5 kg", precio: 1990, costo: 1050, lotes: [L(1030, 1990, 2, 20)] },
        ],
    },
    {
        producto: "Café Veracruz en grano", descripcion: "Grano de Veracruz, tueste medio-alto. Cuerpo intenso y final dulce.",
        categorias: ["Café de origen"], codigo: "CUM-002", ubicacion: "Estante grano tostado", peso: 6,
        variaciones: [
            { nombre: "250 g", precio: 145, costo: 78, lotes: [L(76, 145, 12, 38), L(78, 145, 9, 14)] },
            { nombre: "500 g", precio: 259, costo: 138, lotes: [L(134, 259, 8, 30)] },
            { nombre: "1 kg", precio: 469, costo: 248, lotes: [L(244, 469, 5, 22)] },
        ],
    },
    {
        producto: "Café Oaxaca en grano", descripcion: "Grano de Oaxaca de tueste claro. Acidez cítrica y aroma floral.",
        categorias: ["Café de origen"], codigo: "CUM-003", ubicacion: "Estante grano tostado", peso: 5,
        variaciones: [
            { nombre: "250 g", precio: 149, costo: 82, lotes: [L(80, 149, 11, 36)] },
            { nombre: "500 g", precio: 269, costo: 146, lotes: [L(142, 269, 7, 26)] },
            { nombre: "1 kg", precio: 489, costo: 262, lotes: [L(258, 489, 4, 18)] },
        ],
    },
    {
        producto: "Geisha de edición limitada", descripcion: "Micro lote de geisha de altura. Edición limitada de temporada.",
        categorias: ["Café de origen"], codigo: "CUM-004", ubicacion: "Vitrina grano raro", peso: 2,
        precioVenta: 389, costoVenta: 210, lotes: [L(205, 389, 6, 16), L(210, 389, 4, 6)],
    },
    // ── Mezclas de la casa (grano) ──
    {
        producto: "Mezcla Espresso Casa en grano", descripcion: "Blend de la casa para espresso: cuerpo, chocolate y crema estable.",
        categorias: ["Mezclas de la casa", "Promociones"], codigo: "CUM-005", ubicacion: "Estante grano tostado", peso: 6,
        variaciones: [
            { nombre: "250 g", precio: 129, costo: 68, lotes: [L(66, 129, 16, 42), L(68, 129, 12, 9)] },
            { nombre: "500 g", precio: 229, costo: 122, lotes: [L(118, 229, 10, 32), L(122, 229, 8, 7)] },
            { nombre: "1 kg", precio: 419, costo: 220, lotes: [L(214, 419, 6, 24)] },
            { nombre: "5 kg", precio: 1850, costo: 940, lotes: [L(920, 1850, 2, 18)] },
        ],
    },
    {
        producto: "Descafeinado en grano", descripcion: "Descafeinado por proceso de agua, tueste medio.",
        categorias: ["Mezclas de la casa"], codigo: "CUM-006", ubicacion: "Estante grano tostado", peso: 3,
        variaciones: [
            { nombre: "250 g", precio: 155, costo: 86, lotes: [L(84, 155, 8, 30)] },
            { nombre: "500 g", precio: 289, costo: 154, lotes: [L(150, 289, 5, 22)] },
        ],
    },
    {
        producto: "Mezcla de filtro Mañana en grano", descripcion: "Blend suave para métodos de filtro. Ideal para empezar el día.",
        categorias: ["Mezclas de la casa"], codigo: "CUM-007", ubicacion: "Estante grano tostado", peso: 5,
        variaciones: [
            { nombre: "250 g", precio: 119, costo: 64, lotes: [L(62, 119, 14, 34)] },
            { nombre: "500 g", precio: 209, costo: 112, lotes: [L(110, 209, 9, 25)] },
            { nombre: "1 kg", precio: 389, costo: 205, lotes: [L(200, 389, 5, 19)] },
        ],
    },
    // ── Café molido ──
    {
        producto: "Café Chiapas molido para olla", descripcion: "Chiapas molido grueso para olla o cafetera tradicional.",
        categorias: ["Café molido"], codigo: "CUM-008", ubicacion: "Estante café molido", peso: 6,
        variaciones: [
            { nombre: "500 g", precio: 239, costo: 126, lotes: [L(124, 239, 10, 28)] },
            { nombre: "1 kg", precio: 439, costo: 230, lotes: [L(226, 439, 6, 20)] },
        ],
    },
    {
        producto: "Espresso Casa molido", descripcion: "Mezcla Espresso Casa molida fina para máquina o moka.",
        categorias: ["Café molido"], codigo: "CUM-009", ubicacion: "Estante café molido", peso: 7,
        variaciones: [
            { nombre: "500 g", precio: 229, costo: 122, lotes: [L(120, 229, 9, 24)] },
            { nombre: "1 kg", precio: 419, costo: 220, lotes: [L(216, 419, 5, 16)] },
        ],
    },
    {
        producto: "Filtro Mañana molido", descripcion: "Mezcla Mañana molida media para V60, Chemex o prensa francesa.",
        categorias: ["Café molido"], codigo: "CUM-010", ubicacion: "Estante café molido", peso: 5,
        variaciones: [
            { nombre: "500 g", precio: 209, costo: 112, lotes: [L(110, 209, 8, 22)] },
            { nombre: "1 kg", precio: 389, costo: 205, lotes: [L(202, 389, 4, 14)] },
        ],
    },
    {
        producto: "Descafeinado molido", descripcion: "Descafeinado molido medio para filtro.",
        categorias: ["Café molido"], codigo: "CUM-011", ubicacion: "Estante café molido", peso: 2,
        variaciones: [
            { nombre: "250 g", precio: 155, costo: 86, lotes: [L(84, 155, 7, 26)] },
        ],
    },
    // ── Cafetería: cafés y frappes preparados con receta ──
    // Son compuestos: cada venta descuenta sus ingredientes reales del stock
    // (café de barra, leche, jarabes y crema). Las cantidades son por unidad:
    // p. ej. 0.04 de bolsa de 500 g = 20 g de café molido por bebida.
    {
        producto: "Espresso doble", descripcion: "Doble shot de Espresso Casa recién molido.",
        categorias: ["Cafetería"], codigo: "CUM-012", ubicacion: "Barra de cafetería", peso: 10,
        tipo: "compuesto", costo_servicio: 4.8, precio_servicio: 42,
        receta: [
            { material: "Espresso Casa molido", variacion: "500 g", cantidad: 0.04 },
        ],
    },
    {
        producto: "Filtrado del día", descripcion: "V60 del día preparado con la mezcla Mañana.",
        categorias: ["Cafetería"], codigo: "CUM-013", ubicacion: "Barra de cafetería", peso: 8,
        tipo: "compuesto", costo_servicio: 4.4, precio_servicio: 55,
        receta: [
            { material: "Filtro Mañana molido", variacion: "500 g", cantidad: 0.04 },
        ],
    },
    {
        producto: "Capuchino", descripcion: "Espresso con leche vaporizada y espuma cremosa.",
        categorias: ["Cafetería"], codigo: "CUM-014", ubicacion: "Barra de cafetería", peso: 8,
        tipo: "compuesto", costo_servicio: 8.4, precio_servicio: 78,
        receta: [
            { material: "Espresso Casa molido", variacion: "500 g", cantidad: 0.04 },
            { material: "Leche entera 1 L", cantidad: 0.2 },
        ],
    },
    {
        producto: "Latte de vainilla", descripcion: "Espresso, leche vaporizada y jarabe de vainilla de la casa.",
        categorias: ["Cafetería"], codigo: "CUM-015", ubicacion: "Barra de cafetería", peso: 6,
        tipo: "compuesto", costo_servicio: 12.7, precio_servicio: 82,
        receta: [
            { material: "Espresso Casa molido", variacion: "500 g", cantidad: 0.04 },
            { material: "Leche entera 1 L", cantidad: 0.25 },
            { material: "Jarabe de vainilla 500 ml", cantidad: 0.04 },
        ],
    },
    {
        producto: "Cold brew 355 ml", descripcion: "Cold brew infusionado 16 horas, servido con hielo.",
        categorias: ["Cafetería"], codigo: "CUM-016", ubicacion: "Barra de cafetería", peso: 7,
        tipo: "compuesto", costo_servicio: 9.52, precio_servicio: 68,
        receta: [
            { material: "Café Chiapas en grano", variacion: "1 kg", cantidad: 0.04 },
        ],
    },
    {
        producto: "Frappe de café", descripcion: "Frappe cremoso de café con leche y un toque de vainilla.",
        categorias: ["Cafetería", "Promociones"], codigo: "CUM-017", ubicacion: "Barra de cafetería", peso: 6,
        tipo: "compuesto", costo_servicio: 13.23, precio_servicio: 89,
        receta: [
            { material: "Espresso Casa molido", variacion: "500 g", cantidad: 0.04 },
            { material: "Leche entera 1 L", cantidad: 0.2 },
            { material: "Jarabe de vainilla 500 ml", cantidad: 0.03 },
            { material: "Crema para batir 500 ml", cantidad: 0.06 },
        ],
    },
    {
        producto: "Frappe de caramelo", descripcion: "Frappe de café con caramelo y crema batida.",
        categorias: ["Cafetería"], codigo: "CUM-018", ubicacion: "Barra de cafetería", peso: 5,
        tipo: "compuesto", costo_servicio: 14.68, precio_servicio: 95,
        receta: [
            { material: "Espresso Casa molido", variacion: "500 g", cantidad: 0.04 },
            { material: "Leche entera 1 L", cantidad: 0.2 },
            { material: "Jarabe de caramelo 500 ml", cantidad: 0.05 },
            { material: "Crema para batir 500 ml", cantidad: 0.06 },
        ],
    },
    // ── Insumos de barra ──
    // Stock interno que consumen las recetas de cafetería. Peso 0 para que no
    // aparezcan como ventas sueltas en el historial simulado, y ocultos del
    // catálogo público.
    {
        producto: "Leche entera 1 L", descripcion: "Leche entera para bebidas de cafetería.",
        categorias: ["Insumos de barra"], codigo: "CUM-019", ubicacion: "Refrigerador barra", peso: 0,
        visible: false, precioVenta: 29, costoVenta: 18, lotes: [L(17, 29, 28, 4), L(18, 29, 18, 1)],
    },
    {
        producto: "Jarabe de vainilla 500 ml", descripcion: "Jarabe de vainilla para lattes y frappes.",
        categorias: ["Insumos de barra"], codigo: "CUM-020", ubicacion: "Estante barra", peso: 0,
        visible: false, precioVenta: 145, costoVenta: 85, lotes: [L(85, 145, 8, 26)],
    },
    {
        producto: "Jarabe de caramelo 500 ml", descripcion: "Jarabe de caramelo para frappes y bebidas de temporada.",
        categorias: ["Insumos de barra"], codigo: "CUM-021", ubicacion: "Estante barra", peso: 0,
        visible: false, precioVenta: 139, costoVenta: 80, lotes: [L(80, 139, 7, 24)],
    },
    {
        producto: "Crema para batir 500 ml", descripcion: "Crema para batir, base de frappes y coberturas.",
        categorias: ["Insumos de barra"], codigo: "CUM-022", ubicacion: "Refrigerador barra", peso: 0,
        visible: false, precioVenta: 69, costoVenta: 38, lotes: [L(37, 69, 10, 5)],
    },
    // ── Métodos y accesorios ──
    {
        producto: "Prensa francesa 1 L", descripcion: "Prensa francesa de vidrio resistente y filtro de acero inoxidable.",
        categorias: ["Métodos y accesorios"], codigo: "CUM-023", ubicacion: "Estante accesorios", peso: 1.5,
        precioVenta: 520, costoVenta: 285, lotes: [L(285, 520, 6, 34)],
    },
    {
        producto: "Dripper V60 cerámico", descripcion: "Dripper en cerámica tamaño 02. Color blanco.",
        categorias: ["Métodos y accesorios"], codigo: "CUM-024", ubicacion: "Estante accesorios", peso: 1.5,
        precioVenta: 590, costoVenta: 320, lotes: [L(320, 590, 5, 31)],
    },
    {
        producto: "Filtros V60 (100 piezas)", descripcion: "Filtros de papel blanco tamaño 02. Bolsa con 100 piezas.",
        categorias: ["Métodos y accesorios"], codigo: "CUM-025", ubicacion: "Estante accesorios", peso: 3,
        precioVenta: 95, costoVenta: 45, lotes: [L(45, 95, 12, 27)],
    },
    {
        producto: "Báscula digital 0.1 g", descripcion: "Báscula de precisión con temporizador para preparar café.",
        categorias: ["Métodos y accesorios"], codigo: "CUM-026", ubicacion: "Estante accesorios", peso: 1,
        precioVenta: 690, costoVenta: 380, lotes: [L(380, 690, 5, 40)],
    },
    {
        producto: "Molino manual de café", descripcion: "Molino manual de cerámica con ajuste de molienda.",
        categorias: ["Métodos y accesorios"], codigo: "CUM-027", ubicacion: "Estante accesorios", peso: 1,
        precioVenta: 1190, costoVenta: 650, lotes: [L(650, 1190, 4, 36)],
    },
    {
        producto: "Taza térmica 350 ml", descripcion: "Taza térmica de doble pared para mantener el café caliente.",
        categorias: ["Métodos y accesorios"], codigo: "CUM-028", ubicacion: "Estante accesorios", peso: 2,
        precioVenta: 360, costoVenta: 190, lotes: [L(190, 360, 8, 29)],
    },
    {
        producto: "Jarra de vidrio para servir 600 ml", descripcion: "Jarra de vidrio graduada para servir, ideal para cold brew.",
        categorias: ["Métodos y accesorios"], codigo: "CUM-029", ubicacion: "Estante accesorios", peso: 2,
        precioVenta: 310, costoVenta: 160, lotes: [L(160, 310, 7, 26)],
    },
    // ── Repostería ──
    {
        producto: "Galleta de avena y café", descripcion: "Galleta artesanal de avena con nuez y café molido.",
        categorias: ["Repostería", "Promociones"], codigo: "CUM-030", ubicacion: "Vitrina repostería", peso: 8,
        precioVenta: 22, costoVenta: 9, lotes: [L(9, 22, 18, 2)],
    },
    {
        producto: "Brownie de chocolate con café", descripcion: "Brownie húmedo de chocolate con un toque de espresso.",
        categorias: ["Repostería"], codigo: "CUM-031", ubicacion: "Vitrina repostería", peso: 6,
        precioVenta: 38, costoVenta: 14, lotes: [L(14, 38, 12, 2)],
    },
    {
        producto: "Concha de café", descripcion: "Concha tradicional con costra de café y azúcar.",
        categorias: ["Repostería"], codigo: "CUM-032", ubicacion: "Vitrina repostería", peso: 6,
        precioVenta: 20, costoVenta: 8, lotes: [L(8, 20, 10, 2)],
    },
    {
        producto: "Panqué de café y nuez", descripcion: "Panqué casero de café con nuez. Porción individual.",
        categorias: ["Repostería"], codigo: "CUM-033", ubicacion: "Vitrina repostería", peso: 5,
        precioVenta: 69, costoVenta: 32, lotes: [L(32, 69, 8, 3)],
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
    { id: "demo-etq-3", nombre: "Oficina", color: "#8e24aa" },
    { id: "demo-etq-4", nombre: "VIP", color: "#ef6c00" },
]

const NOTAS_CRM = [
    "Prefiere pagar con tarjeta.",
    "Pidió recomendación de origen para su prensa francesa.",
    "Compra café en grano para su cafetería.",
    "Suele venir los fines de semana por un capuchino.",
    "Preguntó por precios de mayoreo para su restaurante.",
    "Le gusta el Espresso Casa para su máquina.",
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

const CATEGORIAS_GASTO = ["Renta", "Servicios", "Proveedores", "Nómina", "Marketing", "Mantenimiento", "Otros"]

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

/**
 * Perfil ficticio de la demo. Se exporta para que el catálogo público
 * (`demo/catalogo.ts`) use la misma identidad y contacto sin tocar IndexedDB.
 */
export const PERFIL_DEMO: PerfilLocal = {
    id: 1,
    empresa: "Tostadora Cumbre · Demo",
    logo: LOGO_DEMO,
    zona_horaria: "America/Mexico_City",
    metodo_pago_default: "efectivo",
    gasto_comision_automatico: false,
    controlar_inventario: true,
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
    telefono: "999 000 0000",
    correo: "hola@tostadoracumbre.demo",
    instagram: "tostadora.cumbre.demo",
    facebook: "",
    tiktok: "",
    sitio_web: "",
    maps: "",
}

// ============================================================================
// Overrides temporales guardados desde la demo (seed.overrides.json)
//
// La demo (en desarrollo) puede guardar sus cambios de catálogo/productos/
// perfil en seed.overrides.json mediante /api/demo-seed. `sembrarDemo` y el
// catálogo de /catalogo/demo aplican esos overrides sobre las definiciones
// base. Cuando el visitante no tiene overrides (version 0), todo sale de
// DEF_PRODUCTOS / CATEGORIAS_DEF / PERFIL_DEMO como siempre.
// ============================================================================

export interface SeedOverridesDemo {
    version?: number
    updatedAt?: string
    perfil?: Partial<PerfilLocal>
    categorias?: CategoriaLocal[]
    productos?: DefProducto[]
}

const OVERRIDES_DEMO = seedOverrides as SeedOverridesDemo

/** Categorías base de la demo cuando no hay overrides. */
export function categoriasDemoPorDefecto(): CategoriaLocal[] {
    return CATEGORIAS_DEF.map((nombre, i) => ({
        id: `demo-cat-${i + 1}`,
        nombre,
        slug: nombre.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-"),
        visible_en_catalogo: true,
        orden: i,
    }))
}

export function obtenerPerfilDemo(): PerfilLocal {
    return { ...PERFIL_DEMO, ...(OVERRIDES_DEMO.perfil || {}) }
}

export function obtenerCategoriasDemo(): CategoriaLocal[] {
    return Array.isArray(OVERRIDES_DEMO.categorias) ? OVERRIDES_DEMO.categorias : categoriasDemoPorDefecto()
}

export function obtenerDefProductosDemo(): DefProducto[] {
    return Array.isArray(OVERRIDES_DEMO.productos) ? OVERRIDES_DEMO.productos : DEF_PRODUCTOS
}

export async function sembrarDemo(db: DBLocal, hoy: string): Promise<void> {
    const rng = crearRng(0x5eed2026)
    const defProductos = obtenerDefProductosDemo()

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
    const perfil: PerfilLocal = obtenerPerfilDemo()

    // ── Categorías ──
    const categorias: CategoriaLocal[] = obtenerCategoriasDemo().map(c => ({ ...c }))

    // ── Variaciones: ids explícitos para que lotes y recetas apunten bien ──
    const variacionIds = new Map<string, number>()
    let sigVarId = 1
    for (const def of defProductos) {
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

    for (const def of defProductos) {
        const tipo: TipoProducto = def.tipo ?? "stock"
        productos.push({
            producto: def.producto,
            descripcion: def.descripcion,
            imagen: def.imagen || imagenProductoDemo(def.producto),
            estado: def.estado === "Inactivo" ? "Inactivo" : "Activo",
            categorias: def.categorias,
            codigo_interno: def.codigo,
            ubicacion: def.ubicacion,
            visible_en_catalogo: def.visible !== false,
            tipo_producto: tipo,
            orden_catalogo: def.orden_catalogo ?? null,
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
                    foto: v.foto || imagenVariacionDemo(def.producto, v.nombre),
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
            // Pedidos de producto físico: a veces encargan varias unidades
            // (2 bolsas de café molido, 3 panes/conchas…). En accesorios caros
            // y bebidas preparadas lo normal es una sola pieza.
            const r = rng()
            let cantidad = 1
            if (item.tipo === "stock" && item.precio < 80) {
                if (r < 0.28) cantidad = 3
                else if (r < 0.62) cantidad = 2
            } else if (item.precio < 500) {
                if (r < 0.18) cantidad = 2
            }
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
        const propina = cruda.estado === "Activa" && rng() < 0.08 ? redondear(totalLineas * 0.1) : 0
        const total = redondear(totalLineas + propina)

        // ── Pago ──
        const rMetodo = rng()
        let metodo_pago: string
        let pagos: NonNullable<OrdenLocal["pagos"]>
        let monto_recibido: number | null = null
        let cambio: number | null = null
        let comision_total = 0

        // Tostadora con venta en línea y mostrador: predominio de tarjeta.
        if (rMetodo < 0.25) {
            metodo_pago = "efectivo"
            const recibido = Math.ceil(total / 50) * 50
            monto_recibido = recibido
            cambio = redondear(recibido - total)
            pagos = [{ metodo: "efectivo", monto: total, referencia: null, terminal_id: null, comision: 0 }]
        } else if (rMetodo < 0.90) {
            metodo_pago = rMetodo < 0.61 ? "tarjeta_debito" : "tarjeta_credito"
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
            concepto: "Canje en cafetería",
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
        agregarGasto(mesesAtras, 3, "Renta", "Renta del local", 6500)
        agregarGasto(mesesAtras, 5, "Servicios", "Internet y teléfono", 899)
        agregarGasto(mesesAtras, 12, "Servicios", "Luz y agua", 1450 + Math.round(rng() * 320))
        agregarGasto(mesesAtras, 14, "Servicios", "Gas para el tostador", 1100 + Math.round(rng() * 450))
        agregarGasto(mesesAtras, 8, "Proveedores", "Bolsas con válvula, etiquetas y empaques", 1200 + Math.round(rng() * 280))
        agregarGasto(mesesAtras, 22, "Proveedores", "Vasos, tapas y bolsas para cafetería", 620 + Math.round(rng() * 180))
        agregarGasto(mesesAtras, 18, "Mantenimiento", "Mantenimiento del tostador y molinos", 850 + Math.round(rng() * 350))
        agregarGasto(mesesAtras, 15, "Nómina", "Nómina quincenal", 6000)
        const ultimoDia = new Date(hy, (hm - 1) - mesesAtras + 1, 0).getDate()
        agregarGasto(mesesAtras, ultimoDia, "Nómina", "Nómina quincenal", 6000)
        agregarGasto(mesesAtras, 20, "Marketing", "Publicidad en redes locales", 900)
    }
    // Movimientos del mes actual que alimentan los KPIs de pendientes/descartados
    agregarGasto(0, hd, "Mantenimiento", "Reparación del molino dosificador", 1450, "Pendiente")
    agregarGasto(0, hd, "Proveedores", "Pedido especial de bolsas de temporada", 860, "Pendiente")
    agregarGasto(0, 1, "Otros", "Cotización de rótulo exterior", 900, "Descartado")

    const gastosCategorias: GastoCategoriaLocal[] = CATEGORIAS_GASTO.map((nombre, i) => ({
        id: `demo-gc-${i + 1}`, nombre,
    }))

    const gastosProgramados: GastoProgramadoLocal[] = [
        {
            id: "demo-gp-1", nombre: "Renta del local", tipo: "fijo", valor: 6500,
            frecuencia: "mensual", proxima_fecha: diaRelativo(-1, 3), ultimo_monto: 6500,
        },
        {
            id: "demo-gp-2", nombre: "Internet y teléfono", tipo: "fijo", valor: 899,
            frecuencia: "mensual", proxima_fecha: diaRelativo(-1, 5), ultimo_monto: 899,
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
