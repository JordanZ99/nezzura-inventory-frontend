// ==============================================================================
// src/lib/i18n/catalogo.ts
// Diccionarios de textos FIJOS del catálogo público (palabras de la interfaz:
// botones, estados, accesibilidad, mensajes del pedido). El contenido propio
// del negocio (títulos, categorías, platillos, variaciones) vive en la BD como
// JSON por idioma y se aplica con aplicarTraduccionCatalogo().
//
// Español es siempre la base y el fallback: si a un idioma le falta una clave,
// se muestra la clave en español antes que un hueco.
// ==============================================================================

import es from "./catalogo/es.json"
import en from "./catalogo/en.json"
import fr from "./catalogo/fr.json"
import pt from "./catalogo/pt.json"
import type {
    CatalogoConfigPublico,
    CategoriaMetaPublica,
    IdiomaDisponible,
    ProductoPublico,
    RespuestaCatalogo,
    TraduccionCatalogo,
} from "@/types"

export type ClaveTextoCatalogo = keyof typeof es
export type IdiomaCatalogo = "es" | "en" | "fr" | "pt"

export const IDIOMAS_SOPORTADOS: IdiomaCatalogo[] = ["es", "en", "fr", "pt"]

const DICCIONARIOS: Record<IdiomaCatalogo, Record<string, string>> = { es, en, fr, pt }

/** Nombres nativos para el selector (el backend manda su propio nombre para
 *  los idiomas activos; estos son el respaldo). */
export const NOMBRES_IDIOMAS: Record<IdiomaCatalogo, string> = {
    es: "Español",
    en: "English",
    fr: "Français",
    pt: "Português",
}

export function normalizarIdiomaCatalogo(codigo?: string | null): IdiomaCatalogo {
    const base = (codigo || "").trim().toLowerCase().split("-")[0]
    if (base === "en") return "en"
    if (base === "fr") return "fr"
    if (base === "pt") return "pt"
    return "es"
}

export function idiomaSoportado(codigo?: string | null): codigo is IdiomaCatalogo {
    return (IDIOMAS_SOPORTADOS as string[]).includes((codigo || "").trim().toLowerCase())
}

export function tCatalogo(
    idioma: IdiomaCatalogo,
    clave: ClaveTextoCatalogo,
    vars?: Record<string, string | number>,
): string {
    const dicc = DICCIONARIOS[idioma] || DICCIONARIOS.es
    // Fallback a español si el idioma no tiene la clave (o está vacía)
    let texto = dicc[clave] || DICCIONARIOS.es[clave] || clave
    if (vars) {
        texto = texto.replace(/\{(\w+)\}/g, (_, k: string) =>
            k in vars ? String(vars[k]) : `{${k}}`
        )
    }
    return texto
}

/** Idiomas activos que la interfaz puede pintar (es siempre está; los demás
 *  salen de la respuesta pública y solo si el diccionario fijo existe). */
export function idiomasVisibles(disponibles?: IdiomaDisponible[] | null): IdiomaDisponible[] {
    const lista: IdiomaDisponible[] = [
        { codigo: "es", nombre: NOMBRES_IDIOMAS.es },
    ]
    for (const d of disponibles || []) {
        const codigo = normalizarIdiomaCatalogo(d.codigo)
        if (codigo === "es" || !idiomaSoportado(d.codigo)) continue
        if (lista.some(x => x.codigo === codigo)) continue
        lista.push({ codigo, nombre: d.nombre || NOMBRES_IDIOMAS[codigo] })
    }
    return lista
}

// ── Aplicación del JSON de contenido del negocio ────────────────────────────

const CAMPOS_CONFIG_TRADUCIBLES = [
    "titulo",
    "subtitulo",
    "anuncio_texto",
    "mensaje_cierre",
    "canasta_mensaje",
] as const

/** Devuelve una copia de los datos públicos con las traducciones aplicadas.
 *  No toca las claves internas (categorías de producto, orden_categorias,
 *  seccion_destacada) para no romper agrupación, anclas ni canasta. */
export function aplicarTraduccionCatalogo(
    datos: RespuestaCatalogo,
    traduccion: TraduccionCatalogo | null,
): RespuestaCatalogo {
    if (!traduccion) return datos

    const config: CatalogoConfigPublico = { ...datos.config }
    for (const campo of CAMPOS_CONFIG_TRADUCIBLES) {
        const valor = traduccion.config?.[campo]
        if (typeof valor === "string" && valor !== "") config[campo] = valor
    }

    // Hero (mini canva): cada elemento de texto se traduce por su id estable.
    const heroLayout = config.hero_layout
    if (heroLayout && traduccion.hero) {
        const traducirElementos = (lista?: typeof heroLayout.elementos) =>
            (lista || []).map(el => {
                const id = el.id || ""
                const tr = id ? traduccion.hero?.[id] : undefined
                if ((el.tipo === "texto" || el.tipo === "boton") && tr && typeof tr.texto === "string" && tr.texto !== "") {
                    return { ...el, texto: tr.texto }
                }
                return el
            })
        config.hero_layout = {
            ...heroLayout,
            ...(heroLayout.elementos ? { elementos: traducirElementos(heroLayout.elementos) } : {}),
            ...(heroLayout.elementos_movil ? { elementos_movil: traducirElementos(heroLayout.elementos_movil) } : {}),
        }
    }

    // Categorías: se conserva la clave original (nombre interno) y se traduce
    // el título/nota visibles. Si la categoría no tenía meta, se crea.
    const categoriasMeta: Record<string, CategoriaMetaPublica> = {
        ...(datos.categorias_meta || {}),
    }
    for (const [categoria, tr] of Object.entries(traduccion.categorias || {})) {
        const base = categoriasMeta[categoria] || { titulo: "", nota: "" }
        categoriasMeta[categoria] = {
            ...base,
            ...(tr.titulo !== undefined ? { titulo: tr.titulo } : {}),
            ...(tr.nota !== undefined ? { nota: tr.nota } : {}),
        }
    }

    const productos: ProductoPublico[] = datos.productos.map(p => {
        const original = p.producto || ""
        const tr = traduccion.productos?.[original]
        const variaciones = (p.variaciones || []).map(v => {
            const nombre = traduccion.variaciones?.[String(v.id)]
            return nombre ? { ...v, nombre } : v
        })
        const traducido: ProductoPublico = { ...p }
        if (tr?.nombre) traducido.producto = tr.nombre
        if (tr?.descripcion !== undefined) traducido.descripcion = tr.descripcion
        if (tr?.sufijo_precio !== undefined) traducido.sufijo_precio = tr.sufijo_precio
        if (p.variaciones) traducido.variaciones = variaciones
        return traducido
    })

    return {
        ...datos,
        config,
        productos,
        categorias_meta: categoriasMeta,
    }
}
