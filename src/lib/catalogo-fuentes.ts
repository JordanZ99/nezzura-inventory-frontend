// ==============================================================================
// src/lib/catalogo-fuentes.ts
// Set curado de fuentes "display" del catálogo público (migración 044).
// Solo se aplican a nombres, precios, títulos de sección y hero; el resto
// (descripciones, stock, UI) queda en la sans neutra por contraste visual.
//
// 'serif' es el default de TODOS los catálogos (la serif elegante del Menú
// Carta). Las claves con googleCss cargan su CSS de Google Fonts en el
// catálogo bajo demanda. Claves válidas también en el backend
// (_FUENTES_CATALOGO en routers/catalogo_gestion.py).
// ==============================================================================

/**
 * Familias tipográficas compartidas por las plantillas del catálogo público
 * (grid-card, menú y su modal). Antes estaban repetidas literalmente en cada
 * componente. El fallback serif es intencional: `--font-display` puede faltar
 * mientras carga la config, y el fallback neutro ("inherit") lo usan otros
 * puntos (hero, grid-clásico) sin cambiar su render.
 */
export const FUENTE_DISPLAY = "var(--font-display, Georgia, serif)"
/** Monoespaciada para etiquetas cortas ("PRECIO", "POR KILO", sufijos). */
export const FUENTE_MONO = "ui-monospace, 'Cascadia Mono', 'Courier New', monospace"

export interface FuenteCatalogo {
    /** Clave almacenada en catalogo_config.fuente */
    key: string
    /** Etiqueta para el selector del gestor */
    label: string
    /** Font stack CSS (con fallbacks nativos) */
    stack: string
    /** CSS2 de Google Fonts a inyectar en <head> (opcional) */
    googleCss?: string
    /** Descripción informativa del selector */
    desc: string
    /**
     * Compensación óptica (1 = neutral): aplica como multiplicador al tamaño
     * de las fuentes display (--fd-scale). Existen fuentes con x-height chica
     * (Cormorant Garamond se ve pequeña al mismo px que una sans) → +escala;
     * las geométricas grandes (Poppins/Baloo) → −escala.
     */
    escala: number
}

export const FUENTES_CATALOGO: Record<string, FuenteCatalogo> = {
    sistema: {
        key: "sistema",
        label: "Actual (sin display)",
        stack: "inherit",
        desc: "La sans neutral del catálogo — default para todos los negocios.",
        escala: 1,
    },
    serif: {
        key: "serif",
        label: "Elegante (serif)",
        stack: "Georgia, 'Times New Roman', serif",
        desc: "La serif clásica del Grid Card, ahora opcional.",
        escala: 1.02,
    },
    playfair: {
        key: "playfair",
        label: "Playfair Display",
        stack: "'Playfair Display', Georgia, serif",
        googleCss: "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@500;600;700;800&display=swap",
        desc: "Restaurante fino",
        escala: 1.06,
    },
    fraunces: {
        key: "fraunces",
        label: "Fraunces",
        stack: "'Fraunces', Georgia, 'Times New Roman', serif",
        googleCss: "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700;9..144,800&display=swap",
        desc: "Serif editorial cálida (cafeterías, restaurantes)",
        escala: 1.04,
    },
    cormorant: {
        key: "cormorant",
        label: "Cormorant Garamond",
        stack: "'Cormorant Garamond', Georgia, serif",
        googleCss: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&display=swap",
        desc: "Restaurante editorial (más aire)",
        escala: 1.18,
    },
    poppins: {
        key: "poppins",
        label: "Poppins",
        stack: "'Poppins', system-ui, sans-serif",
        googleCss: "https://fonts.googleapis.com/css2?family=Poppins:wght@600;700;800&display=swap",
        desc: "Moderno amable (cafeterías, food trucks)",
        escala: 0.96,
    },
    quicksand: {
        key: "quicksand",
        label: "Quicksand",
        stack: "'Quicksand', system-ui, sans-serif",
        googleCss: "https://fonts.googleapis.com/css2?family=Quicksand:wght@600;700&display=swap",
        desc: "Redondita amigable (cute con sobriedad)",
        escala: 1.02,
    },
    oswald: {
        key: "oswald",
        label: "Oswald",
        stack: "'Oswald', system-ui, sans-serif",
        googleCss: "https://fonts.googleapis.com/css2?family=Oswald:wght@500;600;700&display=swap",
        desc: "Rústico condensado (parrilla, taquería)",
        escala: 1.1,
    },
    baloo2: {
        key: "baloo2",
        label: "Baloo 2",
        stack: "'Baloo 2', system-ui, sans-serif",
        googleCss: "https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&display=swap",
        desc: "Artesanal chunky (torterías, dulces)",
        escala: 0.95,
    },
    cinzel: {
        key: "cinzel",
        label: "Cinzel",
        stack: "'Cinzel', Georgia, 'Times New Roman', serif",
        googleCss: "https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700;800&display=swap",
        desc: "Romana clásica de títulos (estilo Trajan)",
        escala: 1.02,
    },
    jost: {
        key: "jost",
        label: "Jost",
        stack: "'Jost', system-ui, -apple-system, sans-serif",
        googleCss: "https://fonts.googleapis.com/css2?family=Jost:wght@500;600;700;800&display=swap",
        desc: "Geométrica moderna de carta (estilo Acier)",
        escala: 1.02,
    },
}

/** Orden de presentación en el selector del gestor */
export const FUENTES_ORDEN = [
    "sistema", "serif", "playfair", "fraunces", "cormorant", "cinzel", "poppins", "jost", "quicksand", "oswald", "baloo2",
]

/**
 * Extrae el parámetro family=... de un CSS2 de Google Fonts individual.
 */
function familiaDeCss(url: string): string {
    const m = url.match(/family=([^&]+)/)
    return m ? m[1] : ""
}

/**
 * CSS2 combinado con TODAS las familias del catálogo, para el selector
 * visual del gestor (previsualización por tarjeta). Un solo request que
 * el navegador cachea por ~1 año.
 */
export const CSS_GESTOR_FUENTES =
    "https://fonts.googleapis.com/css2?" +
    FUENTES_ORDEN
        .map(k => FUENTES_CATALOGO[k].googleCss)
        .filter(Boolean)
        .map(u => `family=${familiaDeCss(u as string)}`)
        .join("&") +
    "&display=swap"

/** Normaliza cualquier valor de config a una opción válida ('sistema' fallback). */
export function normalizarFuente(fuente: string | null | undefined): FuenteCatalogo {
    if (fuente && FUENTES_CATALOGO[fuente]) return FUENTES_CATALOGO[fuente]
    return FUENTES_CATALOGO.sistema
}

// ==============================================================================
// Tipografías por dirección (2026): pares display + cuerpo (+ mono) que aplican
// a las plantillas full-page (Editorial, Vitrina, Carta, Comic).
//
// - Cada plantilla tiene su tipografía con su mismo nombre (editorial, vitrina,
//   carta, comic) y puede usarse en CUALQUIER plantilla full-page.
// - `"plantilla"`: usa la tipografía propia de la plantilla activa (así, al
//   cambiar de plantilla, la tipografía sigue a la nueva por defecto).
// - Presets extra con prefijo `par-*` (no chocan con claves legadas como
//   `playfair`).
// Las claves legadas (serif, jost, fraunces…) siguen funcionando en plantillas
// legadas y diseños personalizados; se ignoran en las full-page.
// ==============================================================================

export interface FuentePar {
    label: string
    stack: string
    /** Parámetro family=... listo para CSS2 de Google Fonts */
    google: string
}

const PARES: Record<string, FuentePar> = {
    instrumentSerif: { label: "Instrument Serif", stack: '"Instrument Serif", Georgia, "Times New Roman", serif', google: "Instrument+Serif:ital@0;1" },
    dmSans: { label: "DM Sans", stack: '"DM Sans", system-ui, -apple-system, sans-serif', google: "DM+Sans:wght@400;500;600;700" },
    bigShoulders: { label: "Big Shoulders Display", stack: '"Big Shoulders Display", "Arial Narrow", Impact, sans-serif', google: "Big+Shoulders+Display:wght@700;800;900" },
    instrumentSans: { label: "Instrument Sans", stack: '"Instrument Sans", system-ui, sans-serif', google: "Instrument+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500" },
    dmMono: { label: "DM Mono", stack: '"DM Mono", ui-monospace, "Cascadia Mono", monospace', google: "DM+Mono:wght@400;500" },
    cormorant: { label: "Cormorant Garamond", stack: '"Cormorant Garamond", Georgia, serif', google: "Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600" },
    jost: { label: "Jost", stack: '"Jost", system-ui, -apple-system, sans-serif', google: "Jost:ital,wght@0,400;0,500;0,600;0,700;0,800;1,500;1,600" },
    archivoBlack: { label: "Archivo Black", stack: '"Archivo Black", Impact, sans-serif', google: "Archivo+Black" },
    spaceGrotesk: { label: "Space Grotesk", stack: '"Space Grotesk", system-ui, sans-serif', google: "Space+Grotesk:wght@400;500;600;700" },
    spaceMono: { label: "Space Mono", stack: '"Space Mono", ui-monospace, "Cascadia Mono", monospace', google: "Space+Mono:wght@400;700" },
    fraunces: { label: "Fraunces", stack: '"Fraunces", Georgia, "Times New Roman", serif', google: "Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,600;0,9..144,700;0,9..144,800;1,9..144,500;1,9..144,600" },
    cinzel: { label: "Cinzel", stack: '"Cinzel", Georgia, "Times New Roman", serif', google: "Cinzel:wght@500;600;700;800" },
    oswald: { label: "Oswald", stack: '"Oswald", system-ui, sans-serif', google: "Oswald:wght@500;600;700" },
    baloo2: { label: "Baloo 2", stack: '"Baloo 2", system-ui, sans-serif', google: "Baloo+2:wght@600;700;800" },
    quicksand: { label: "Quicksand", stack: '"Quicksand", system-ui, sans-serif', google: "Quicksand:wght@600;700" },
    playfair: { label: "Playfair Display", stack: '"Playfair Display", Georgia, serif', google: "Playfair+Display:ital,wght@0,500;0,600;0,700;0,800;1,500;1,600" },
}

export interface TipografiaPreset {
    key: string
    label: string
    desc: string
    display: FuentePar
    body: FuentePar
    mono: FuentePar
    escala: number
}

/** `"plantilla"`: la tipografía propia de la plantilla activa. */
export const FUENTE_PLANTILLA = "plantilla"

/**
 * Las cuatro primeras (editorial, vitrina, carta, comic) son las tipografías
 * propias de cada plantilla full-page y se pueden aplicar en cualquier otra.
 * Las `par-*` son pares extra.
 */
export const TIPOGRAFIAS_PRESET: Record<string, TipografiaPreset> = {
    editorial: {
        key: "editorial", label: "Editorial", desc: "Titulares condensados + sans neutra (la de la plantilla Editorial)",
        display: PARES.bigShoulders, body: PARES.instrumentSans, mono: PARES.dmMono, escala: 1,
    },
    vitrina: {
        key: "vitrina", label: "Vitrina", desc: "Serif de revista con acentos en itálica + sans limpia (la de Vitrina)",
        display: PARES.instrumentSerif, body: PARES.dmSans, mono: PARES.dmMono, escala: 1,
    },
    carta: {
        key: "carta", label: "Carta", desc: "Menú impreso: serif de contraste + geométrica (la de Carta)",
        display: PARES.cormorant, body: PARES.jost, mono: PARES.dmMono, escala: 1,
    },
    comic: {
        key: "comic", label: "Comic", desc: "Pesada de cartel + grotesca (la de Comic)",
        display: PARES.archivoBlack, body: PARES.spaceGrotesk, mono: PARES.spaceMono, escala: 0.95,
    },
    "par-moderna": {
        key: "par-moderna", label: "Moderna", desc: "Geométrica + sans neutra, versátil y limpia",
        display: PARES.jost, body: PARES.dmSans, mono: PARES.dmMono, escala: 1,
    },
    "par-calida": {
        key: "par-calida", label: "Cálida", desc: "Serif editorial cercana + sans",
        display: PARES.fraunces, body: PARES.dmSans, mono: PARES.dmMono, escala: 1.02,
    },
    "par-romana": {
        key: "par-romana", label: "Romana", desc: "Versalitas clásicas + geométrica",
        display: PARES.cinzel, body: PARES.jost, mono: PARES.dmMono, escala: 1,
    },
    "par-condensada": {
        key: "par-condensada", label: "Condensada", desc: "Condensada rústica + grotesca",
        display: PARES.oswald, body: PARES.spaceGrotesk, mono: PARES.spaceMono, escala: 1.02,
    },
    "par-dulce": {
        key: "par-dulce", label: "Dulce", desc: "Redonda amable + redonda",
        display: PARES.baloo2, body: PARES.quicksand, mono: PARES.dmMono, escala: 0.96,
    },
    "par-playfair": {
        key: "par-playfair", label: "Playfair", desc: "Serif de alto contraste + geométrica",
        display: PARES.playfair, body: PARES.jost, mono: PARES.dmMono, escala: 1.02,
    },
}

export const TIPOGRAFIAS_ORDEN = [
    "editorial", "vitrina", "carta", "comic",
    "par-moderna", "par-calida", "par-romana", "par-condensada", "par-dulce", "par-playfair",
]

/** Claves de la migración 118 que cambiaron de nombre en la 119. */
const PRESET_ALIAS: Record<string, string> = {
    "par-editorial": "vitrina",
    "par-clasica": "carta",
    "par-impacto": "comic",
}

/** Plantilla → clave de su tipografía propia (mismo nombre que la plantilla). */
export const TIPOGRAFIA_POR_PLANTILLA: Record<string, string> = {
    editorial: "editorial",
    vitrina: "vitrina",
    carta: "carta",
    comic: "comic",
}

/** Normaliza el alias legado 'bazar' → 'comic'. */
export function normalizarTemplateComic(template?: string | null): string {
    return template === "bazar" ? "comic" : (template || "")
}

export function esPlantillaConTipografia(template?: string | null): boolean {
    return normalizarTemplateComic(template) in TIPOGRAFIA_POR_PLANTILLA
}

export function presetKeyDePlantilla(template?: string | null): string {
    return TIPOGRAFIA_POR_PLANTILLA[normalizarTemplateComic(template)] || ""
}

/** Devuelve la clave canónica del preset (resolviendo alias) o null. */
export function normalizarPresetKey(fuente: string | null | undefined): string | null {
    if (!fuente) return null
    const k = PRESET_ALIAS[fuente] || fuente
    return k in TIPOGRAFIAS_PRESET ? k : null
}

/** Devuelve el preset si `fuente` es una clave de tipografía (o alias); si no, null. */
export function presetDeFuente(fuente: string | null | undefined): TipografiaPreset | null {
    const k = normalizarPresetKey(fuente)
    return k ? TIPOGRAFIAS_PRESET[k] : null
}

/** URL combinada de Google Fonts para un conjunto de familias (deduplicada). */
export function urlGoogleFuentes(familias: FuentePar[]): string {
    const vistos = new Set<string>()
    const params: string[] = []
    for (const f of familias) {
        if (vistos.has(f.google)) continue
        vistos.add(f.google)
        params.push(`family=${f.google}`)
    }
    return params.length ? `https://fonts.googleapis.com/css2?${params.join("&")}&display=swap` : ""
}

/** Todas las familias de pares tipográficos (previsualización del gestor). */
export const CSS_GESTOR_TIPOGRAFIAS = urlGoogleFuentes(Object.values(PARES))

export interface TipografiaResuelta {
    modo: "plantilla" | "preset" | "legado"
    display: { label: string; stack: string }
    body: { label: string; stack: string }
    mono: { label: string; stack: string }
    escala: number
    googleCss: string
}

const BODY_SISTEMA = { label: "Sistema", stack: "system-ui, -apple-system, sans-serif" }

/**
 * Resuelve la tipografía activa del catálogo:
 * - Full-page (editorial/vitrina/carta/comic): preset elegido (incluye
 *   tipografías con nombre de otra plantilla) o la propia de la plantilla.
 *   Las claves legadas se ignoran aquí para que la plantilla muestre su
 *   dirección propia al cambiar de plantilla.
 * - Resto (shell genérico, legadas, personalizados): comportamiento histórico
 *   de `fuente` (`--font-display` + `--fd-scale`).
 */
export function resolverTipografia(config: { template?: string | null; fuente?: string | null }): TipografiaResuelta {
    const plantilla = normalizarTemplateComic(config.template)
    if (esPlantillaConTipografia(plantilla)) {
        const propia = TIPOGRAFIA_POR_PLANTILLA[plantilla]
        const clave = normalizarPresetKey(config.fuente)
        const preset = TIPOGRAFIAS_PRESET[clave || propia]
        return {
            modo: clave && clave !== propia ? "preset" : "plantilla",
            display: { label: preset.display.label, stack: preset.display.stack },
            body: { label: preset.body.label, stack: preset.body.stack },
            mono: { label: preset.mono.label, stack: preset.mono.stack },
            escala: preset.escala,
            googleCss: urlGoogleFuentes([preset.display, preset.body, preset.mono]),
        }
    }
    const legado = normalizarFuente(config.fuente)
    return {
        modo: "legado",
        display: { label: legado.label, stack: legado.stack },
        body: BODY_SISTEMA,
        mono: { label: PARES.dmMono.label, stack: PARES.dmMono.stack },
        escala: legado.escala ?? 1,
        googleCss: legado.googleCss || "",
    }
}
