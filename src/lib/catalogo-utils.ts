// ==============================================================================
// src/lib/catalogo-utils.ts
// Utilidades compartidas entre los templates del catálogo público:
// agrupación de productos por categoría, orden de secciones y emojis.
// ==============================================================================

// Los templates del catálogo usan el mismo resolvedor que el gestor; se
// reexporta con el nombre histórico para no tocar todos los imports.
export { resolverUrlImagen as resolverUrlImagenCatalogo } from "@/lib/imagen-url"

/**
 * Agrupa productos por categoría con fallback para productos sin categoría.
 * Si un producto tiene categoria = null, [] o string vacío, se agrupa
 * bajo la sección "Sin categoría" para que nunca desaparezca del catálogo.
 */
export function agruparPorCategoria<T extends { categoria?: string[] | null }>(productos: T[]): Record<string, T[]> {
    return productos.reduce((acc, prod) => {
        const cats = Array.isArray(prod.categoria) && prod.categoria.length > 0
            ? prod.categoria
            : ["Sin categoría"]

        cats.forEach(cat => {
            if (!acc[cat]) acc[cat] = []
            acc[cat].push(prod)
        })
        return acc
    }, {} as Record<string, T[]>)
}

/**
 * Un producto está agotado solo si maneja inventario y su stock total es 0.
 * Servicios y compuestos nunca se agotan (no tienen stock propio).
 */
export function productoAgotado(p: { tipo_producto?: string; stock_total?: number }): boolean {
    const esSinStock = p.tipo_producto !== undefined && p.tipo_producto !== "stock"
    return !esSinStock && (p.stock_total ?? 0) <= 0
}

/**
 * Ordena disponibles primero y agotados al final conservando el orden original
 * dentro de cada grupo. Se usa antes de agrupar/paginar en el catálogo público:
 * al ser estable, cada categoría también queda con sus disponibles primero y
 * sus agotados al final. Si no se controla inventario no reordena nada.
 */
export function ordenarDisponiblesPrimero<T extends { tipo_producto?: string; stock_total?: number }>(
    productos: T[],
    controlarInventario = true,
): T[] {
    if (!controlarInventario) return productos
    return productos
        .map((producto, indice) => ({ producto, indice }))
        .sort((a, b) => {
            const agotadoA = productoAgotado(a.producto) ? 1 : 0
            const agotadoB = productoAgotado(b.producto) ? 1 : 0
            return agotadoA - agotadoB || a.indice - b.indice
        })
        .map(item => item.producto)
}

export interface SubseccionCatalogo<T> {
    nombre: string
    productos: T[]
}

export interface SeccionCatalogo<T> {
    nombre: string
    productosDirectos: T[]
    subsecciones: SubseccionCatalogo<T>[]
}

/**
 * Arma el árbol sección → subsección (migración 110) a partir de la lista
 * plana de productos y del mapa `categorias_padre` ({hijo: padre}).
 *
 * - Un producto asignado a una subsección aparece en esa subsección.
 * - Un producto asignado directamente a la sección raíz aparece en
 *   `productosDirectos` (compatibilidad con tenants sin subsecciones).
 * - Las raíces y las hermanas se ordenan con `orden_categorias`; lo que no
 *   tenga orden queda alfabético al final (misma regla de siempre).
 */
export function construirSeccionesCatalogo<T extends { categoria?: string[] | null }>(
    productos: T[],
    categoriasPadre?: Record<string, string>,
    ordenCategorias?: Record<string, number>,
): SeccionCatalogo<T>[] {
    const padreDe = categoriasPadre || {}
    const raices = new Map<string, { directos: T[]; hijas: Map<string, T[]> }>()

    const obtenerRaiz = (nombre: string) => {
        let raiz = raices.get(nombre)
        if (!raiz) {
            raiz = { directos: [], hijas: new Map() }
            raices.set(nombre, raiz)
        }
        return raiz
    }

    for (const prod of productos) {
        const cats = Array.isArray(prod.categoria) && prod.categoria.length > 0
            ? prod.categoria
            : ["Sin categoría"]
        const vistos = new Set<string>()
        for (const cat of cats) {
            const padre = padreDe[cat]
            const raizNombre = padre || cat
            const marca = `${raizNombre}\u0000${cat}`
            if (vistos.has(marca)) continue
            vistos.add(marca)
            const raiz = obtenerRaiz(raizNombre)
            if (padre) {
                if (!raiz.hijas.has(cat)) raiz.hijas.set(cat, [])
                raiz.hijas.get(cat)!.push(prod)
            } else {
                raiz.directos.push(prod)
            }
        }
    }

    const nombresRaiz = ordenarCategorias(Array.from(raices.keys()), ordenCategorias)
    return nombresRaiz.map(nombre => {
        const raiz = raices.get(nombre)!
        const nombresHijas = ordenarCategorias(Array.from(raiz.hijas.keys()), ordenCategorias)
        return {
            nombre,
            productosDirectos: raiz.directos,
            subsecciones: nombresHijas.map(hija => ({
                nombre: hija,
                productos: raiz.hijas.get(hija) || [],
            })),
        }
    })
}

/**
 * Ordena las categorías alfabéticamente (es, sin diferenciar mayúsculas),
 * dejando "Sin categoría" siempre al final.
 *
 * `ordenPersonalizado` (mapa nombre → posición) lo define el drag & drop de
 * Personalización: si existe, se respeta esa secuencia; todo lo que no esté
 * en el mapa (incluida "Sin categoría") va al final, alfabético.
 */
export function ordenarCategorias(categorias: string[], ordenPersonalizado?: Record<string, number>): string[] {
    if (ordenPersonalizado && Object.keys(ordenPersonalizado).length > 0) {
        return [...categorias].sort((a, b) => {
            const ia = ordenPersonalizado[a]
            const ib = ordenPersonalizado[b]
            if (ia !== undefined && ib !== undefined) return ia - ib
            if (ia !== undefined) return -1
            if (ib !== undefined) return 1
            return a.localeCompare(b, "es", { sensitivity: "base" })
        })
    }
    return [...categorias].sort((a, b) => {
        if (a === "Sin categoría") return 1
        if (b === "Sin categoría") return -1
        return a.localeCompare(b, "es", { sensitivity: "base" })
    })
}

/**
 * Precio mínimo de las variaciones DISPONIBLES: si el producto tiene
 * variaciones, las agotadas no cuentan para el "desde $X". Si todas están
 * agotadas, cae al precio del producto.
 *
 * Du valor: { desde: true } indica que se muestra el prefijo "desde".
 */
export function minPrecioDisponible(p: {
    tipo_producto?: string
    variaciones?: { precio: number; stock?: number }[]
    precio_venta: number
}): { desde: boolean; precio: number } {
    const vars = p.variaciones || []
    // Compuestos y servicios no manejan inventario: sus variaciones (ej. las
    // preparaciones de un pescado) nunca se agotan por stock.
    const esSinStock = p.tipo_producto !== undefined && p.tipo_producto !== "stock"
    const stockPorVar = vars.length > 0 && !esSinStock && vars.some(v => v.stock !== undefined)
    const disponibles = vars.length > 0
        ? (stockPorVar ? vars.filter(v => (v.stock ?? 0) > 0) : vars)
        : vars
    if (disponibles.length > 0) return { desde: true, precio: Math.min(...disponibles.map(v => v.precio)) }
    return { desde: false, precio: p.precio_venta }
}

/**
 * Icono emoji para cada categoría basado en palabras clave.
 * Si no encuentra coincidencia, devuelve un genérico.
 */
export function emojiParaCategoria(categoria: string): string {
    const lower = categoria.toLowerCase()
    if (/(café|cafe|espresso|capuchino|latte|americano|moka)/.test(lower)) return "☕"
    if (/(bebida|refresco|soda|jugo|agua|malteada|frapp|smoothie|té|te|infusión|infusion)/.test(lower)) return "🥤"
    if (/(postre|pastel|pastelería|pasteleria|helado|dulce|galleta|brownie|cheesecake|pay|tarta)/.test(lower)) return "🍰"
    if (/(comida|platillo|entrada|ensalada|sopa|guarnición|guarnicion|pasta|hamburguesa|taco|burrito|pizza)/.test(lower)) return "🍽️"
    if (/(carne|pollo|cerdo|res|pescado|marisco|camarón|camaron|filete|parrilla|asado)/.test(lower)) return "🥩"
    if (/(botana|snack|papas|nachos|totopos)/.test(lower)) return "🥨"
    if (/(cerveza|vino|licor|cóctel|coctel|ron|whisky|vodka)/.test(lower)) return "🍷"
    if (/(desayuno|huevo|hotcake|panqueque|chilaquil|omelette)/.test(lower)) return "🌅"
    if (/(juguete|peluche|muñeco|muñeca|figura|acción|accion|lego|rompecabezas|bloque|carro|robot|oso|pelota)/.test(lower)) return "🧸"
    if (/(bolsa|mochila|riñonera|rinonera|cartera|monedero|neceser|tote|morral)/.test(lower)) return "👜"
    if (/(ropa|camisa|playera|pantalón|pantalon|vestido|short|suéter|sueter|hoodie|calcetín|calcetin|gorra|sombrero|bufanda|pijama)/.test(lower)) return "👕"
    if (/(zapato|tenis|sandalias|botas|chancla)/.test(lower)) return "👟"
    if (/(accesorio|arete|pulsera|collar|anillo|reloj|diadema|ligas|pinza|broche)/.test(lower)) return "💍"
    if (/(cuidado|cosmético|cosmetico|maquillaje|crema|perfume|jabón|jabon|shampoo|belleza|uñas|unas|labial|esmalte)/.test(lower)) return "💄"
    if (/(hogar|decoración|decoracion|vela|almohada|cobija|taza|vaso|plato|jarra|organizador|colgante)/.test(lower)) return "🏠"
    if (/(electrónico|electronico|celular|audífono|audifono|auricular|cargador|cable|pantalla|bocina|reloj|gadget)/.test(lower)) return "📱"
    if (/(papelería|papeleria|libreta|lapicera|pluma|lápiz|lapiz|marcador|escolar|sticker|calcomanía|calcomania|cuaderno|adorno)/.test(lower)) return "📚"
    return "●"
}
