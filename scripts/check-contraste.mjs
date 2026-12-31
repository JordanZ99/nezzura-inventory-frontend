// Verifica el contrato de contraste WCAG AA de la paleta Cozy Yellow.
// Replica las mezclas de globals.css (color-mix(in oklab, ...)) para comprobar
// los pares texto/superficie (>= 4.5:1) y controles/foco (>= 3:1).
// Uso: npm run check:contraste

const hexToRgb = h => {
    const s = h.replace('#', '')
    return [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16) / 255)
}
const srgbToLin = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const linToSrgb = c => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

function rgbToOklab([r, g, b]) {
    const [R, G, B] = [r, g, b].map(srgbToLin)
    const l = 0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B
    const m = 0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B
    const s = 0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B
    const [l_, m_, s_] = [l, m, s].map(v => Math.cbrt(v))
    return [
        0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
        1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
        0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
    ]
}
function oklabToRgb([L, a, b]) {
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b
    const s_ = L - 0.0894841775 * a - 1.291485548 * b
    const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3
    const r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
    const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
    const bb = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
    return [r, g, bb].map(v => Math.min(1, Math.max(0, linToSrgb(v))))
}
/** color-mix(in oklab, hexA pctA%, hexB) */
const mix = (hexA, pctA, hexB) => {
    const a = rgbToOklab(hexToRgb(hexA))
    const b = rgbToOklab(hexToRgb(hexB))
    const t = pctA / 100
    const m = a.map((v, i) => v * t + b[i] * (1 - t))
    return '#' + oklabToRgb(m).map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('')
}
const lum = hex => {
    const [r, g, b] = hexToRgb(hex).map(srgbToLin)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a, b) => {
    const la = lum(a), lb = lum(b)
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

const p = {
    brand: '#FEED90', accent: '#D5553F', accentStrong: '#A23522',
    ink: '#2E1A14', paper: '#FFFAEC', card: '#FFFEF8', sand: '#F1E7D2',
    white: '#FFFFFF', grad1end: '#7A281A',
}
const d = {
    textSecondary: mix(p.ink, 68, p.paper),
    borderDefault: mix(p.ink, 55, p.paper),
    hoverBg: mix(p.brand, 86, p.ink),
    onBrandSoft: mix(p.ink, 78, p.brand),
    edCreamSoft: mix(p.paper, 78, p.ink),
    edFeaturedSmall: mix(p.paper, 86, p.accentStrong),
    emptyPhoto: mix(p.ink, 60, p.sand),
    // Editorial: hero terracota oscuro con letras claras
    heroMuted: mix(p.paper, 86, p.accentStrong),
    heroPlaceholder: mix(p.paper, 72, p.accentStrong),
    // Gestor: sidebar amarilla con tinta café
    sidebarMuted: mix(p.ink, 78, p.brand),
    sidebarBorder: mix(p.ink, 55, p.brand),
}

const checks = [
    ['texto primario / crema', p.ink, p.paper, 4.5],
    ['texto primario / tarjeta', p.ink, p.card, 4.5],
    ['texto primario / arena', p.ink, p.sand, 4.5],
    ['texto secundario / crema', d.textSecondary, p.paper, 4.5],
    ['texto secundario / tarjeta', d.textSecondary, p.card, 4.5],
    ['texto secundario / arena', d.textSecondary, p.sand, 4.5],
    ['texto acento / crema', p.accentStrong, p.paper, 4.5],
    ['texto acento / arena', p.accentStrong, p.sand, 4.5],
    ['texto sobre marca (café/amarillo)', p.ink, p.brand, 4.5],
    ['texto atenuado sobre marca', d.onBrandSoft, p.brand, 4.5],
    ['acento titular / amarillo', p.accentStrong, p.brand, 3],
    ['hover primario: café sobre hover', p.ink, d.hoverBg, 4.5],
    ['borde por defecto / crema', d.borderDefault, p.paper, 3],
    ['borde por defecto / arena', d.borderDefault, p.sand, 3],
    ['borde por defecto / tarjeta', d.borderDefault, p.card, 3],
    ['foco / crema', p.accentStrong, p.paper, 3],
    ['foco / arena', p.accentStrong, p.sand, 3],
    ['foco / amarillo', p.accentStrong, p.brand, 3],
    ['foco / tarjeta', p.accentStrong, p.card, 3],
    ['blanco / terracota oscuro', p.white, p.accentStrong, 4.5],
    ['crema / terracota oscuro', p.paper, p.accentStrong, 4.5],
    ['texto pequeño destacada / terracota oscuro', d.edFeaturedSmall, p.accentStrong, 4.5],
    ['crema / café', p.paper, p.ink, 4.5],
    ['crema atenuada / café', d.edCreamSoft, p.ink, 4.5],
    ['blanco 70% / fin gradient-1', mix(p.white, 70, p.grad1end), p.grad1end, 4.5],
    ['blanco / fin gradient-1', p.white, p.grad1end, 4.5],
    ['crema / fin gradient-1', p.paper, p.grad1end, 4.5],
    ['placeholder foto vacía / arena', d.emptyPhoto, p.sand, 3],
    ['terracota / crema (decorativo)', p.accent, p.paper, 3],
    ['terracota / amarillo (subrayado)', p.accent, p.brand, 3],
    // Editorial: Hero terracota oscuro con letras claras
    ['hero titular crema / terracota oscuro', p.paper, p.accentStrong, 4.5],
    ['hero eyebrow y subtítulo / terracota oscuro', d.heroMuted, p.accentStrong, 4.5],
    ['hero acento amarillo / terracota oscuro', p.brand, p.accentStrong, 3],
    ['hero CTA café / amarillo', p.ink, p.brand, 4.5],
    ['hero foco amarillo / terracota oscuro', p.brand, p.accentStrong, 3],
    ['hero placeholder / terracota oscuro', d.heroPlaceholder, p.accentStrong, 3],
    // Gestor: sidebar amarilla
    ['sidebar texto café / amarillo', p.ink, p.brand, 4.5],
    ['sidebar etiquetas atenuadas / amarillo', d.sidebarMuted, p.brand, 4.5],
    ['sidebar borde / amarillo', d.sidebarBorder, p.brand, 3],
    ['sidebar hover café / hover', p.ink, d.hoverBg, 4.5],
    ['sidebar activo amarillo / café', p.brand, p.ink, 4.5],
]

let fails = 0
for (const [name, fg, bg, min] of checks) {
    const r = ratio(fg, bg)
    const ok = r >= min
    if (!ok) fails++
    console.log(`${ok ? 'OK  ' : 'FAIL'} ${r.toFixed(2).padStart(5)}:1 (min ${min})  ${name}  [${fg} / ${bg}]`)
}
if (fails) {
    console.error(`\n${fails} par(es) por debajo del mínimo.`)
    process.exit(1)
}
console.log('\nCozy Yellow: todos los pares cumplen el contrato de contraste.')
