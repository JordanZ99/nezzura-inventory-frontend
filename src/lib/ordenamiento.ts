// ==============================================================================
// src/lib/ordenamiento.ts
// Lógica compartida de ordenamiento y filtrado de productos.
//
// Antes esta lógica estaba duplicada en usePosUI, inventario/page.tsx,
// useEstadisticasCalculos y en los selects de GridProductos/GridRestock/
// GridEditar/CatalogoProductosEstadisticas. Aquí vive en un solo lugar:
//   - OPCIONES_ORDEN_PRODUCTO → selects (Estadísticas arma su propio campo + dirección)
//   - compararProductos        → los 6 ordenamientos comunes
//   - invertirOrden            → toggle asc/desc del botón de invertir
//   - filtrarProductos         → búsqueda + filtro por categoría
//   - categoriasUnicas         → derivación de la lista de categorías
// ==============================================================================

import type { Producto } from "@/lib/api"

/** Las 6 opciones de ordenamiento de productos (POS, Restock, Editar). */
export const OPCIONES_ORDEN_PRODUCTO: { valor: string; etiqueta: string }[] = [
    { valor: "stock-desc", etiqueta: "Mayor stock" },
    { valor: "stock-asc", etiqueta: "Menor stock" },
    { valor: "precio-desc", etiqueta: "Mayor precio" },
    { valor: "precio-asc", etiqueta: "Menor precio" },
    { valor: "alfabetico", etiqueta: "Alfabético A-Z" },
    { valor: "alfabetico-desc", etiqueta: "Alfabético Z-A" },
]

/** Opciones del selector del POS/Mesas: conserva el orden del menú por defecto. */
export const OPCIONES_ORDEN_POS: { valor: string; etiqueta: string }[] = [
    { valor: "menu", etiqueta: "Orden del menú" },
    { valor: "menu-desc", etiqueta: "Orden del menú (invertido)" },
    ...OPCIONES_ORDEN_PRODUCTO,
]

/** Compara dos categorías hermanas igual que `ordenarCategorias` del catálogo. */
function compararOrdenCategoria(
    ordenA: number | null | undefined,
    nombreA: string,
    ordenB: number | null | undefined,
    nombreB: string,
): number {
    const aSin = ordenA === null || ordenA === undefined
    const bSin = ordenB === null || ordenB === undefined
    if (!aSin && !bSin && ordenA !== ordenB) return ordenA - ordenB
    if (aSin !== bSin) return aSin ? 1 : -1
    return nombreA.localeCompare(nombreB, "es", { sensitivity: "base" })
}

/**
 * Orden del menú público: sección raíz → subsección → orden manual del
 * platillo → alfabético. En el POS las subsecciones no se dibujan, pero el
 * comparador las usa para que los productos salgan en la misma secuencia
 * que en la carta (ej. Refrescos antes que Cervezas dentro de Bebidas).
 */
function compararProductoPorMenu(a: Producto, b: Producto): number {
    const raizA = a.categoria_raiz?.[0] || a.categoria?.[0] || ""
    const raizB = b.categoria_raiz?.[0] || b.categoria?.[0] || ""
    const cmpRaiz = compararOrdenCategoria(
        a.orden_categoria_raiz, raizA,
        b.orden_categoria_raiz, raizB,
    )
    if (cmpRaiz !== 0) return cmpRaiz

    const hojaA = a.categoria_hoja?.[0] || a.categoria?.[0] || ""
    const hojaB = b.categoria_hoja?.[0] || b.categoria?.[0] || ""
    const cmpSub = compararOrdenCategoria(
        a.orden_subcategoria, hojaA,
        b.orden_subcategoria, hojaB,
    )
    if (cmpSub !== 0) return cmpSub

    const oa = a.orden_catalogo
    const ob = b.orden_catalogo
    const aSin = oa === null || oa === undefined
    const bSin = ob === null || ob === undefined
    if (!aSin && !bSin && oa !== ob) return oa - ob
    if (aSin !== bSin) return aSin ? 1 : -1
    return a.producto.localeCompare(b.producto, "es", { sensitivity: "base" })
}

/**
 * Comparador de productos para los ordenamientos comunes del POS/inventario.
 * Cualquier valor no reconocido ordena por stock ascendente.
 */
export function compararProductos(a: Producto, b: Producto, orden: string): number {
    switch (orden) {
        case "menu":
            return compararProductoPorMenu(a, b)
        case "menu-desc":
            return -compararProductoPorMenu(a, b)
        case "precio-desc":
            return b.precio_venta - a.precio_venta
        case "precio-asc":
            return a.precio_venta - b.precio_venta
        case "stock-desc":
            return b.stock_total - a.stock_total
        case "stock-asc":
            return a.stock_total - b.stock_total
        case "alfabetico":
            return a.producto.localeCompare(b.producto, "es", { sensitivity: "base" })
        case "alfabetico-desc":
            return b.producto.localeCompare(a.producto, "es", { sensitivity: "base" })
        default:
            return a.stock_total - b.stock_total
    }
}

/**
 * Invierte la dirección de un ordenamiento (asc ↔ desc), con los casos
 * especiales de alfabético y del orden del menú. Usado por el botón de
 * invertir de los grids.
 */
export function invertirOrden(orden: string): string {
    if (orden === "alfabetico") return "alfabetico-desc"
    if (orden === "alfabetico-desc") return "alfabetico"
    if (orden === "menu") return "menu-desc"
    if (orden === "menu-desc") return "menu"
    if (orden.endsWith("-asc")) return orden.replace("-asc", "-desc")
    if (orden.endsWith("-desc")) return orden.replace("-desc", "-asc")
    return orden
}

/**
 * Filtra productos por búsqueda de texto y por categoría.
 *  - busqueda: coincide con nombre, descripción, códigos (opcional) y categorías.
 *  - categoria: "Todas" no filtra; cualquier otro valor exige que el producto
 *    la tenga (con fallback "General" para productos sin categoría).
 *  - incluirCodigos: si es true, la búsqueda también cubre código interno/barras
 *    (lo usan Restock y Estadísticas; el POS y Editar no buscan códigos).
 */
export function filtrarProductos<T extends {
    producto: string
    descripcion?: string
    categoria?: string[]
    codigo_interno?: string
    codigo_barras?: string
}>(
    productos: T[],
    busqueda: string,
    categoria: string,
    incluirCodigos = false,
): T[] {
    const q = busqueda.toLowerCase()
    return productos.filter(p => {
        const porBusqueda = !q
            || p.producto.toLowerCase().includes(q)
            || (p.descripcion || "").toLowerCase().includes(q)
            || (incluirCodigos && (p.codigo_interno || "").toLowerCase().includes(q))
            || (incluirCodigos && (p.codigo_barras || "").toLowerCase().includes(q))
            || (p.categoria || ["General"]).join(" ").toLowerCase().includes(q)
        const porCategoria = categoria === "Todas" || (p.categoria || ["General"]).includes(categoria)
        return porBusqueda && porCategoria
    })
}

/**
 * Categorías únicas (ordenadas alfabéticamente) de una lista de productos,
 * precedidas por "Todas" para el filtro de chips/pills.
 */
export function categoriasUnicas<T extends { categoria?: string[] }>(productos: T[]): string[] {
    return ["Todas", ...Array.from(new Set(productos.flatMap(p => (p.categoria || ["General"]).map(c => c.trim())))).sort()]
}

/** Quita acentos y pasa a minúsculas para comparar nombres de categoría. */
function normalizarCategoria(nombre: string): string {
    return (nombre || "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
}

/**
 * ¿La categoría es de ingredientes/insumos? En el POS se muestran al final
 * para que los platillos queden primero y nadie pierda tiempo buscándolos.
 */
export function esCategoriaIngrediente(nombre: string): boolean {
    return /\b(insumos?|ingredientes?|materia prima)\b/.test(normalizarCategoria(nombre))
}

/**
 * ¿El producto es solo insumo/ingrediente? Se evalúa por sus categorías:
 * si pertenece a una categoría de platillos además de Insumos, cuenta como
 * producto vendible y no se manda al final.
 */
export function esProductoIngrediente(p: { categoria?: string[] }): boolean {
    const categorias = (p.categoria || []).map(c => (c || "").trim()).filter(Boolean)
    return categorias.length > 0 && categorias.every(esCategoriaIngrediente)
}

/**
 * Ordena categorías para el Menú del POS: "Todas" primero, luego las de
 * productos y al final las de ingredientes (conserva el orden alfabético
 * dentro de cada grupo).
 */
export function ordenarCategoriasMenu(categorias: string[]): string[] {
    const primera = categorias[0]
    const resto = categorias.slice(1)
    const productos = resto.filter(c => !esCategoriaIngrediente(c))
    const ingredientes = resto.filter(esCategoriaIngrediente)
    return [primera, ...productos, ...ingredientes].filter(Boolean)
}

/**
 * Ordena las pestañas de categoría del POS/Mesas con el orden de las secciones
 * raíz del menú. Los insumos siguen al final (aunque ya se filtran del panel).
 */
export function ordenarCategoriasPos<T extends {
    categoria?: string[]
    orden_categoria_raiz?: number | null
}>(categorias: string[], productos: T[]): string[] {
    if (categorias.length <= 1) return categorias
    const primera = categorias[0]
    const ordenPorCat = new Map<string, number | null>()
    for (const p of productos) {
        for (const cat of p.categoria || []) {
            const orden = p.orden_categoria_raiz ?? null
            if (!ordenPorCat.has(cat)) {
                ordenPorCat.set(cat, orden)
            } else {
                const actual = ordenPorCat.get(cat)
                if (actual === null || actual === undefined) {
                    if (orden !== null && orden !== undefined) ordenPorCat.set(cat, orden)
                } else if (orden !== null && orden !== undefined && orden < actual) {
                    ordenPorCat.set(cat, orden)
                }
            }
        }
    }
    const resto = categorias.slice(1)
    const normales = resto
        .filter(c => !esCategoriaIngrediente(c))
        .sort((a, b) => compararOrdenCategoria(
            ordenPorCat.get(a) ?? null, a,
            ordenPorCat.get(b) ?? null, b,
        ))
    const ingredientes = resto.filter(esCategoriaIngrediente)
    return [primera, ...normales, ...ingredientes].filter(Boolean)
}
