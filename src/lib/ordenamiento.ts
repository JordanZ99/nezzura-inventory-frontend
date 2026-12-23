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

/**
 * Comparador de productos para los 6 ordenamientos comunes.
 * Cualquier valor no reconocido ordena por stock ascendente.
 */
export function compararProductos(a: Producto, b: Producto, orden: string): number {
    switch (orden) {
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
 * Invierte la dirección de un ordenamiento (asc ↔ desc), con el caso especial
 * de alfabético (A-Z ↔ Z-A). Usado por el botón de invertir de los grids.
 */
export function invertirOrden(orden: string): string {
    if (orden === "alfabetico") return "alfabetico-desc"
    if (orden === "alfabetico-desc") return "alfabetico"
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
