// ==============================================================================
// src/lib/local/demo/catalogo.ts
// Catálogo público de la DEMO (`/catalogo/demo`), armado con una función PURA
// a partir del seed canónico de la Tostadora Cumbre.
//
// Por qué existe:
//   - La demo es 100 % local (IndexedDB) y el catálogo público real vive en el
//     backend. Este módulo produce el mismo contrato `RespuestaCatalogo` sin
//     red, sin IndexedDB y sin depender de que el visitante haya entrado a
//     `/demo`: cualquiera que abra el enlace ve el mismo catálogo de ejemplo.
//   - Solo lee definiciones (productos visibles, precios, stock, categorías e
//     ilustraciones SVG). NO ejecuta `sembrarDemo` (que genera ~1,500 ventas).
//   - El resultado es determinista y seguro de ejecutar en servidor (sin APIs
//     de navegador), así que la página puede renderizarlo en el SSR y pasarlo
//     como `datosIniciales` a `CatalogoView`.
//
// Las formas y valores por defecto replican lo que devuelve el backend en
// `GET /public/catalogo/{slug}` (database/catalogo.py: obtener_catalogo_publico
// y _config_publica) para que el catálogo de la demo se comporte igual que uno
// real: precios, variaciones, agotados, orden de categorías y contacto.
// ==============================================================================

import {
    obtenerCategoriasDemo,
    obtenerDefProductosDemo,
    obtenerPerfilDemo,
    type DefLote,
    type DefProducto,
} from "./seed"
import type { PerfilLocal } from "../db"
import { imagenProductoDemo, imagenVariacionDemo } from "./imagenes"
import {
    EDITORIAL_SOBRE_DEMO,
    SUBTITULO_CATALOGO_DEMO,
    TEMA_CATALOGO_DEMO,
    TITULO_CATALOGO_DEMO,
    TITULO_EDITORIAL_DEMO,
} from "./constantes"
import type {
    CatalogoConfigPublico,
    ContactoNegocio,
    ProductoPublico,
    RespuestaCatalogo,
} from "@/types"

export { TEMA_CATALOGO_DEMO, TITULO_CATALOGO_DEMO, SUBTITULO_CATALOGO_DEMO, TITULO_EDITORIAL_DEMO }
export { configCatalogoDemoEditable } from "./catalogo-editable"

/** Config pública de la demo: defaults del backend + identidad ficticia. */
function configDemo(perfil: PerfilLocal): CatalogoConfigPublico {
    const base: CatalogoConfigPublico = {
        tema: TEMA_CATALOGO_DEMO,
        template: "editorial",
        titulo: TITULO_EDITORIAL_DEMO,
        subtitulo: SUBTITULO_CATALOGO_DEMO,
        frase_hero: TITULO_EDITORIAL_DEMO,
        editorial_titulo_catalogo: "La cosecha",
        editorial_guia: {},
        editorial_sobre: { ...EDITORIAL_SOBRE_DEMO },
        // Fraunces: serif editorial cálida para nombres, precios y títulos del
        // catálogo demo (el cuerpo sigue en la sans neutra del catálogo).
        fuente: "fraunces",
        mostrar_precios: true,
        mostrar_stock: true,
        mostrar_categorias: true,
        agrupar_por_categoria: null,
        columnas_movil: 2,
        permitir_descarga: false,
        ocultar_agotados: true,
        controlar_inventario: true,
        banner_url: "",
        banner_url_movil: "",
        hero_estilo: "gradiente",
        banner_texto_color: "#ffffff",
        banner_mostrar_texto: true,
        banner_mostrar_logo: true,
        banner_mostrar_redes: true,
        anuncio_texto: "Envíos gratis desde $500 · Tostado artesanal",
        relacion_imagen: "1:1",
        logo: perfil.logo,
        empresa: perfil.empresa,
        fondo_url: "",
        fondo_modo: "cover",
        fondo_opacidad: 100,
        fondo_color: "",
        hero_url: "",
        hero_url_movil: "",
        hero_color: "",
        hero_opacidad: 40,
        hero_layout: {},
        canasta_activada: true,
        canasta_destino: "whatsapp",
        canasta_mensaje: "",
        seccion_destacada: "",
        mensaje_cierre: "",
        portada_logo_url: "",
    }
    // Overlay con lo guardado desde Ajustes → Catálogo en la demo (tema,
    // plantilla, tipografía, textos, hero, banners, fondo, canasta...).
    const guardado = (perfil.catalogo_config || {}) as Record<string, unknown>
    for (const [k, v] of Object.entries(guardado)) {
        if (v !== undefined && k in base) (base as Record<string, unknown>)[k] = v
    }
    return base
}

function contactoDemo(perfil: PerfilLocal): ContactoNegocio {
    const limpiar = (v?: string) => (v || "").trim()
    return {
        telefono: limpiar(perfil.telefono),
        correo: limpiar(perfil.correo),
        instagram: limpiar(perfil.instagram),
        facebook: limpiar(perfil.facebook),
        tiktok: limpiar(perfil.tiktok),
        sitio_web: limpiar(perfil.sitio_web),
        maps: limpiar(perfil.maps),
    }
}

/**
 * Precio de venta, rango y stock con la misma regla del backend:
 *   - precio_venta / precio_max = MAX de lotes con stock; si no hay, MAX de
 *     todos los lotes; si no hay lotes, precio de servicio.
 *   - precio_min = MIN de lotes con stock; si no hay, el mismo fallback.
 *   - stock_total = suma de stock de todos los lotes (0 en servicio/compuesto).
 */
function preciosYStock(def: DefProducto) {
    const tipo = def.tipo ?? "stock"
    if (tipo !== "stock") {
        const precio = def.precio_servicio ?? 0
        return { precioVenta: precio, precioMin: precio, precioMax: precio, stockTotal: 0, lotes: [] }
    }
    const lotes = def.variaciones?.length
        ? def.variaciones.flatMap(v => v.lotes)
        : (def.lotes ?? [])
    const conStock = lotes.filter(l => l.stock > 0)
    const maxTodos = lotes.length ? Math.max(...lotes.map(l => l.precio)) : 0
    const precioMax = conStock.length ? Math.max(...conStock.map(l => l.precio)) : maxTodos
    const precioMin = conStock.length ? Math.min(...conStock.map(l => l.precio)) : maxTodos
    const stockTotal = lotes.reduce((s, l) => s + l.stock, 0)
    return { precioVenta: precioMax, precioMin, precioMax, stockTotal, lotes }
}

/** Desglose por lote [{precio, stock}] — solo productos SIN variaciones. */
function desglosePorPrecio(lotes: DefLote[]): { precio: number; stock: number }[] {
    const porPrecio = new Map<number, number>()
    for (const l of lotes) {
        if (l.stock <= 0) continue
        porPrecio.set(l.precio, (porPrecio.get(l.precio) ?? 0) + l.stock)
    }
    return [...porPrecio.entries()]
        .sort(([a], [b]) => a - b)
        .map(([precio, stock]) => ({ precio, stock }))
}

export function construirCatalogoDemo(): RespuestaCatalogo {
    const perfil = obtenerPerfilDemo()
    const cfg = configDemo(perfil)
    // Categorías visibles en el orden guardado (con overrides de la demo).
    const categoriasOrdenadas = obtenerCategoriasDemo()
        .filter(c => c.visible_en_catalogo !== false)
        .slice()
        .sort((a, b) => ((a.orden ?? 999) - (b.orden ?? 999)) || a.nombre.localeCompare(b.nombre, "es"))
    const categoriasVisibles = new Set(categoriasOrdenadas.map(c => c.nombre))
    let sigVariacionId = 1

    const productos: ProductoPublico[] = []
    const definiciones = [...obtenerDefProductosDemo()].sort((a, b) => {
        const oa = a.orden_catalogo ?? null
        const ob = b.orden_catalogo ?? null
        if (oa !== null && ob !== null && oa !== ob) return oa - ob
        if (oa !== null && ob === null) return -1
        if (oa === null && ob !== null) return 1
        return a.producto.localeCompare(b.producto, "es")
    })
    // La demo no ejecuta las ventas simuladas en el catálogo público; usa el
    // peso de popularidad del seed (el mismo que alimenta la simulación de
    // ventas) para conservar un ranking coherente de más a menos vendido.
    const rankingVentasDemo = new Map(
        [...definiciones]
            .sort((a, b) => (b.peso || 0) - (a.peso || 0) || a.producto.localeCompare(b.producto, "es"))
            .map((def, i) => [def.producto, i + 1]),
    )

    for (const def of definiciones) {
        // Solo productos activos, marcados visibles y con al menos una categoría visible.
        if (def.estado === "Inactivo") continue
        if (def.visible === false) continue
        if (def.categorias.length && !def.categorias.some(c => categoriasVisibles.has(c))) continue

        const tipo = def.tipo ?? "stock"
        const { precioVenta, precioMin, precioMax, stockTotal, lotes } = preciosYStock(def)
        if (cfg.ocultar_agotados && cfg.controlar_inventario !== false &&
            tipo === "stock" && stockTotal <= 0) {
            continue
        }

        const imagen = def.imagen || imagenProductoDemo(def.producto)
        const variaciones = (def.variaciones ?? []).map(v => {
            const stockVariacion = v.lotes.reduce((s, l) => s + l.stock, 0)
            return {
                id: sigVariacionId++,
                nombre: v.nombre,
                precio: v.precio,
                foto: v.foto || imagenVariacionDemo(def.producto, v.nombre),
                tamano_cm: null,
                ...(tipo === "stock" ? { stock: stockVariacion } : {}),
            }
        })

        productos.push({
            producto: def.producto,
            descripcion: def.descripcion,
            imagen,
            imagenes: [imagen],
            sufijo_precio: "",
            tipo_producto: tipo,
            precio_venta: precioVenta,
            precio_min: precioMin,
            precio_max: precioMax,
            stock_total: stockTotal,
            categoria: [...def.categorias],
            variaciones,
            precios: variaciones.length ? [] : desglosePorPrecio(lotes),
            ranking_ventas: rankingVentasDemo.get(def.producto),
        })
    }

    const nombrePorId = new Map(categoriasOrdenadas.map(c => [c.id, c.nombre]))
    const categoriasPadre: Record<string, string> = {}
    for (const c of categoriasOrdenadas) {
        const padre = c.parent_id ? nombrePorId.get(c.parent_id) || c.padre : c.padre
        if (padre && padre !== c.nombre) categoriasPadre[c.nombre] = padre
    }
    const categoriasMeta: Record<string, { titulo: string; nota: string }> = {}
    for (const c of categoriasOrdenadas) {
        if ((c.titulo_publico || "").trim() || (c.nota || "").trim()) {
            categoriasMeta[c.nombre] = { titulo: c.titulo_publico || "", nota: c.nota || "" }
        }
    }

    return {
        config: cfg,
        productos,
        orden_categorias: Object.fromEntries(categoriasOrdenadas.map((c, i) => [c.nombre, c.orden ?? i])),
        categorias_meta: categoriasMeta,
        categorias_padre: categoriasPadre,
        contacto: contactoDemo(perfil),
        giro: perfil.giro || "tienda",
        idiomas: [],
    }
}
