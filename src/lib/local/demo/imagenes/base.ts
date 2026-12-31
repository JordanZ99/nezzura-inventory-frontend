// ==============================================================================
// src/lib/local/demo/imagenes/base.ts
// Utilidades para dibujar las ilustraciones SVG ficticias de la demo.
//
// Reglas de diseño:
//   * Todo es inventado: objetos, etiquetas y la marca «Cumbre» son ficción.
//   * Son SVG locales embebidos como data URL: funcionan sin red, encajan en
//     el IndexedDB de la demo y los componentes ya resuelven `data:` como URL
//     directa (sin tocar Cloudinary).
//   * Lienzo cuadrado 400×400 con el motivo centrado: el POS y el catálogo
//     recortan a 1:1, 4:3 o 4:5 con `object-fit: cover`, así que el fondo llega
//     a los bordes y el sujeto queda dentro de la zona segura.
// ==============================================================================

export const FUENTE_SERIF = "Georgia, 'Times New Roman', serif"
export const FUENTE_SANS = "Arial, Helvetica, sans-serif"

export interface Escena {
    /** Degradado vertical del fondo (arriba → abajo). */
    fondo: [string, string]
    /** Contenido SVG (viewBox 400×400). */
    cuerpo: string
}

export function esc(s: string): string {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

export interface OpcionesTexto {
    size?: number
    fill?: string
    weight?: number | string
    family?: string
    anchor?: "start" | "middle" | "end"
    spacing?: number
    opacity?: number
}

export function texto(x: number, y: number, s: string, o: OpcionesTexto = {}): string {
    const size = o.size ?? 14
    const fill = o.fill ?? "#3a2418"
    const weight = o.weight ?? 700
    const family = o.family ?? FUENTE_SANS
    const anchor = o.anchor ?? "middle"
    const spacing = o.spacing ?? 0
    const opacity = o.opacity ?? 1
    return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${fill}" letter-spacing="${spacing}" opacity="${opacity}">${esc(s)}</text>`
}

/** Grano de café estilizado (elipse + surco). */
export function bean(x: number, y: number, rot = 0, fill = "#4e342e", scale = 1, opacity = 1): string {
    return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${scale})" opacity="${opacity}"><ellipse rx="10" ry="14" fill="${fill}"/><path d="M0 -10 C5 -4 5 4 0 10" fill="none" stroke="#f5e6d3" stroke-width="2.2" stroke-linecap="round" opacity=".55"/></g>`
}

/** Tres hilos de vapor que suben desde (x, y). */
export function vapor(x: number, y: number, color = "#ffffff", opacity = 0.75, scale = 1): string {
    return `<g transform="translate(${x} ${y}) scale(${scale})" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" opacity="${opacity}"><path d="M0 0 C-12 -14 10 -24 -2 -42"/><path d="M20 4 C8 -10 30 -20 18 -38"/><path d="M-20 6 C-32 -8 -10 -18 -22 -36"/></g>`
}

/** Sombra de contacto en dos capas (sin filtros: SVG ligero). */
export function sombra(cx = 200, cy = 344, rx = 104, ry = 14, color = "#2b1a10", opacity = 0.15): string {
    return `<ellipse cx="${cx}" cy="${cy + 4}" rx="${rx}" ry="${ry}" fill="${color}" opacity="${opacity}"/><ellipse cx="${cx}" cy="${cy}" rx="${rx * 0.78}" ry="${ry * 0.72}" fill="${color}" opacity="${opacity}"/>`
}

/** Placa de presentación (foto de variación: 250 g, 500 g, 1 kg…). */
function placa(textoPlaca: string): string {
    const ancho = Math.max(70, 26 + textoPlaca.length * 11)
    const x = 372 - ancho
    return `<g><rect x="${x}" y="52" width="${ancho}" height="36" rx="18" fill="#fffaf2" opacity=".96"/><rect x="${x}" y="52" width="${ancho}" height="36" rx="18" fill="none" stroke="#4e342e" stroke-opacity=".22" stroke-width="1.5"/><text x="${x + ancho / 2}" y="76" text-anchor="middle" font-family="${FUENTE_SANS}" font-size="17" font-weight="800" fill="#4e342e">${esc(textoPlaca)}</text></g>`
}

/** Lienzo 400×400 con fondo degradado + halo y Devuelve el data URL. */
export function construirSVG(e: Escena, etiqueta?: string): string {
    const [c1, c2] = e.fondo
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="560" viewBox="0 0 400 400">
<defs>
<linearGradient id="fondo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>
<radialGradient id="halo" cx="50%" cy="44%" r="58%"><stop offset="0" stop-color="#ffffff" stop-opacity=".55"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
</defs>
<rect width="400" height="400" fill="url(#fondo)"/>
<circle cx="200" cy="190" r="184" fill="url(#halo)"/>
<circle cx="44" cy="46" r="64" fill="#ffffff" opacity=".12"/>
<circle cx="358" cy="362" r="86" fill="#3b2519" opacity=".06"/>
${e.cuerpo}
${etiqueta ? placa(etiqueta) : ""}
</svg>`
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

// ============================================================================
// Motivos para las etiquetas de bolsa (coordenadas absolutas dentro de la
// etiqueta: centro x=200, y≈266).
// ============================================================================

export function motivoMontana(color: string): string {
    return `<circle cx="215" cy="256" r="6" fill="#d99b3d"/><path d="M170 282 L188 256 L198 269 L210 249 L232 282 Z" fill="${color}" opacity=".9"/><path d="M210 249 L204 261 L210 257 L215 265 L218 256 Z" fill="#ffffff" opacity=".65"/>`
}

export function motivoOlas(color: string): string {
    return `<g fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round"><path d="M168 258 q10 -10 20 0 t20 0 t20 0"/><path d="M168 270 q10 -10 20 0 t20 0 t20 0" opacity=".68"/><path d="M168 282 q10 -10 20 0 t20 0 t20 0" opacity=".4"/></g>`
}

export function motivoSol(color: string): string {
    return `<circle cx="200" cy="266" r="11" fill="${color}"/><g stroke="${color}" stroke-width="3" stroke-linecap="round"><line x1="200" y1="246" x2="200" y2="251"/><line x1="200" y1="281" x2="200" y2="286"/><line x1="180" y1="266" x2="185" y2="266"/><line x1="215" y1="266" x2="220" y2="266"/><line x1="186" y1="252" x2="190" y2="256"/><line x1="210" y1="276" x2="214" y2="280"/><line x1="214" y1="252" x2="210" y2="256"/><line x1="190" y1="276" x2="186" y2="280"/></g>`
}

export function motivoFlor(color: string, centro = "#e0a43a"): string {
    return `<g transform="translate(200 266)"><g fill="${color}" opacity=".92"><ellipse cx="0" cy="-11" rx="5.5" ry="9"/><ellipse cx="0" cy="-11" rx="5.5" ry="9" transform="rotate(72)"/><ellipse cx="0" cy="-11" rx="5.5" ry="9" transform="rotate(144)"/><ellipse cx="0" cy="-11" rx="5.5" ry="9" transform="rotate(216)"/><ellipse cx="0" cy="-11" rx="5.5" ry="9" transform="rotate(288)"/></g><circle r="5" fill="${centro}"/></g>`
}

export function motivoTaza(color: string): string {
    return `<g transform="translate(200 266)"><path d="M-18 -6 L18 -6 Q16 14 0 14 Q-16 14 -18 -6 Z" fill="${color}"/><path d="M18 -2 Q30 -2 28 6 Q26 12 18 10" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round"/><ellipse cx="0" cy="-6" rx="16" ry="4" fill="#fbf3e6"/><path d="M-4 -16 q-4 -5 0 -10 M6 -16 q-4 -5 0 -10" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" opacity=".5"/></g>`
}

export function motivoGota(color: string): string {
    return `<path d="M200 246 C214 262 220 272 214 281 C209 288 191 288 186 281 C180 272 186 262 200 246 Z" fill="${color}" opacity=".9"/><path d="M194 268 q-4 8 2 13" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".6"/>`
}

export function motivoAmanecer(color: string, horizonte = "#c47a2c"): string {
    return `<path d="M184 274 A16 16 0 0 1 216 274 Z" fill="${color}"/><g stroke="${horizonte}" stroke-width="3" stroke-linecap="round"><line x1="170" y1="274" x2="230" y2="274"/><line x1="200" y1="248" x2="200" y2="242"/><line x1="183" y1="257" x2="178" y2="252"/><line x1="217" y1="257" x2="222" y2="252"/></g>`
}
