// ==============================================================================
// src/lib/local/demo/imagenes/index.ts
// Punto de entrada de las imágenes ficticias de la cuenta demo.
//
// FOTOS_REALES mapea los productos que ya tienen foto realista generada en
// `public/demo/productos/` (WebP locales); el resto usa su escena SVG como
// fallback mientras se completa el catálogo. Las variaciones reutilizan la
// foto del producto cuando existe, o su escena SVG con etiqueta si no. El logo
// de «Tostadora Cumbre» sigue siendo un emblema SVG local.
// ==============================================================================

import { type Escena, FUENTE_SERIF, construirSVG, texto, bean } from "./base"
import {
    escenaChiapasGrano, escenaVeracruzGrano, escenaOaxacaGrano, escenaGeisha,
    escenaEspressoGrano, escenaDescafeinadoGrano, escenaMananaGrano,
} from "./bolsas"
import {
    escenaChiapasMolido, escenaEspressoMolido, escenaMananaMolido, escenaDescafeinadoMolido,
} from "./molidos"
import {
    escenaEspressoDoble, escenaFiltradoDia, escenaCapuchino, escenaLatteVainilla,
    escenaColdBrew, escenaFrappeCafe, escenaFrappeCaramelo,
} from "./bebidas"
import {
    escenaLecheEntera, escenaJarabeVainilla, escenaJarabeCaramelo, escenaCremaParaBatir,
} from "./insumos"
import {
    escenaPrensaFrancesa, escenaDripperV60, escenaFiltrosV60, escenaBasculaDigital,
    escenaMolinoManual, escenaTazaTermica, escenaJarraVidrio,
} from "./accesorios"
import {
    escenaGalletaAvena, escenaBrownie, escenaConchaCafe, escenaPanqueCafeNuez,
} from "./reposteria"

/**
 * Escenas indexadas por el nombre EXACTO del producto en `DEMO_SEED_VERSION`.
 * Si se renombra un producto del seed hay que actualizar también esta clave,
 * o caerá en la escena genérica.
 */
const ESCENAS: Record<string, () => Escena> = {
    // Café de origen y mezclas en grano
    "Café Chiapas en grano": escenaChiapasGrano,
    "Café Veracruz en grano": escenaVeracruzGrano,
    "Café Oaxaca en grano": escenaOaxacaGrano,
    "Geisha de edición limitada": escenaGeisha,
    "Mezcla Espresso Casa en grano": escenaEspressoGrano,
    "Descafeinado en grano": escenaDescafeinadoGrano,
    "Mezcla de filtro Mañana en grano": escenaMananaGrano,
    // Café molido
    "Café Chiapas molido para olla": escenaChiapasMolido,
    "Espresso Casa molido": escenaEspressoMolido,
    "Filtro Mañana molido": escenaMananaMolido,
    "Descafeinado molido": escenaDescafeinadoMolido,
    // Cafetería
    "Espresso doble": escenaEspressoDoble,
    "Filtrado del día": escenaFiltradoDia,
    "Capuchino": escenaCapuchino,
    "Latte de vainilla": escenaLatteVainilla,
    "Cold brew 355 ml": escenaColdBrew,
    "Frappe de café": escenaFrappeCafe,
    "Frappe de caramelo": escenaFrappeCaramelo,
    // Insumos de barra
    "Leche entera 1 L": escenaLecheEntera,
    "Jarabe de vainilla 500 ml": escenaJarabeVainilla,
    "Jarabe de caramelo 500 ml": escenaJarabeCaramelo,
    "Crema para batir 500 ml": escenaCremaParaBatir,
    // Métodos y accesorios
    "Prensa francesa 1 L": escenaPrensaFrancesa,
    "Dripper V60 cerámico": escenaDripperV60,
    "Filtros V60 (100 piezas)": escenaFiltrosV60,
    "Báscula digital 0.1 g": escenaBasculaDigital,
    "Molino manual de café": escenaMolinoManual,
    "Taza térmica 350 ml": escenaTazaTermica,
    "Jarra de vidrio para servir 600 ml": escenaJarraVidrio,
    // Repostería
    "Galleta de avena y café": escenaGalletaAvena,
    "Brownie de chocolate con café": escenaBrownie,
    "Concha de café": escenaConchaCafe,
    "Panqué de café y nuez": escenaPanqueCafeNuez,
}

/** Respaldo neutro si algún día se añade un producto sin ilustración propia. */
function escenaGenerica(): Escena {
    const cuerpo = `<ellipse cx="200" cy="344" rx="104" ry="14" fill="#2b1a10" opacity=".15"/>
<path d="M132 142 L268 142 L280 326 Q280 342 260 342 L140 342 Q120 342 120 326 Z" fill="#b98a63"/>
<rect x="150" y="174" width="100" height="120" rx="10" fill="#fbf3e6"/>
${texto(200, 204, "CUMBRE", { size: 9, fill: "#6b4a35", spacing: 2.4 })}
<line x1="180" y1="216" x2="220" y2="216" stroke="#b98a63" stroke-width="1.5"/>
${bean(200, 256, 18, "#4e342e", 1.45)}
${bean(140, 330, -24, "#4a2c1a", 0.8)}${bean(262, 330, 24, "#4a2c1a", 0.76)}`
    return { fondo: ["#f5e9da", "#d9bfa1"], cuerpo }
}

export function escenaProducto(nombre: string): Escena {
    return (ESCENAS[nombre] ?? escenaGenerica)()
}

/**
 * Fotos realistas ya generadas en `frontend/public/demo/productos/` (WebP
 * 1024×1024 optimizado). Si un producto está aquí, se sirve su archivo
 * estático en vez de la escena SVG. Ir añadiendo el resto del catálogo
 * conforme se generen las fotos y subir DEMO_SEED_VERSION en seed.ts.
 */
const FOTOS_REALES: Record<string, string> = {
    // Cafés en grano (7/7 con foto realista)
    "Café Chiapas en grano": "/demo/productos/chiapas-grano.webp",
    "Café Veracruz en grano": "/demo/productos/veracruz-grano.webp",
    "Café Oaxaca en grano": "/demo/productos/oaxaca-grano.webp",
    "Geisha de edición limitada": "/demo/productos/geisha-grano.webp",
    "Mezcla Espresso Casa en grano": "/demo/productos/espresso-grano.webp",
    "Descafeinado en grano": "/demo/productos/descafeinado-grano.webp",
    "Mezcla de filtro Mañana en grano": "/demo/productos/manana-grano.webp",
    // Cafés molidos (2/4)
    "Café Chiapas molido para olla": "/demo/productos/chiapas-molido.webp",
    "Descafeinado molido": "/demo/productos/descafeinado-molido.webp",
    // Cafetería (2/7)
    "Capuchino": "/demo/productos/capuchino.webp",
    "Cold brew 355 ml": "/demo/productos/cold-brew.webp",
    // Métodos y accesorios (1/7)
    "Báscula digital 0.1 g": "/demo/productos/bascula-digital.webp",
    // Repostería (2/4)
    "Brownie de chocolate con café": "/demo/productos/brownie-chocolate.webp",
    "Concha de café": "/demo/productos/concha-cafe.webp",
}

/** Ilustración principal del producto (foto realista si existe, o SVG data URL). */
export function imagenProductoDemo(nombre: string, etiqueta?: string): string {
    return FOTOS_REALES[nombre] ?? construirSVG(escenaProducto(nombre), etiqueta)
}

/**
 * Foto de una variación: si el producto ya tiene foto realista se reutiliza;
 * si no, la escena SVG del producto con una placa de presentación (250 g, 500 g, 1 kg…).
 */
export function imagenVariacionDemo(producto: string, variacion: string): string {
    return FOTOS_REALES[producto] ?? construirSVG(escenaProducto(producto), variacion)
}

/**
 * Emblema ficticio de «Tostadora Cumbre · Demo»: insignia circular color
 * espresso con montañas crema, sol dorado y el nombre de la marca. Sustituye
 * al placeholder de iniciales en el perfil y en el catálogo local.
 */
function construirLogo(): string {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
<defs>
<linearGradient id="fondoLogo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3d33"/><stop offset="1" stop-color="#2a1812"/></linearGradient>
<radialGradient id="brilloLogo" cx="50%" cy="34%" r="62%"><stop offset="0" stop-color="#c48a5a" stop-opacity=".45"/><stop offset="1" stop-color="#c48a5a" stop-opacity="0"/></radialGradient>
</defs>
<circle cx="80" cy="80" r="78" fill="url(#fondoLogo)"/>
<circle cx="80" cy="80" r="74" fill="url(#brilloLogo)"/>
<circle cx="80" cy="80" r="68" fill="none" stroke="#d9a441" stroke-width="2.2" stroke-opacity=".8"/>
<circle cx="80" cy="80" r="63" fill="none" stroke="#f7ead8" stroke-width="1" stroke-opacity=".22"/>
<circle cx="104" cy="52" r="11" fill="#e3ad4c"/>
<path d="M104 36 v-5 M120 52 h5 M115 41 l4 -4 M115 63 l4 4" fill="none" stroke="#e3ad4c" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>
<path d="M28 104 L56 70 L68 84 L84 62 L106 90 L116 78 L134 104 Z" fill="#f7ead8"/>
<path d="M84 62 L76 74 L84 70 L90 78 L94 68 Z" fill="#d8bfa2" opacity=".85"/>
<path d="M56 70 L50 78 L57 75 L62 82 L66 75 Z" fill="#d8bfa2" opacity=".75"/>
<path d="M22 112 Q52 96 82 108 Q112 120 140 104 L140 124 Q140 132 132 132 L28 132 Q20 132 20 124 Z" fill="#3c231a" opacity=".9"/>
<path d="M26 108 Q56 94 84 105 Q114 116 138 102" fill="none" stroke="#d9a441" stroke-width="2.2" stroke-linecap="round" opacity=".9"/>
${texto(80, 126, "CUMBRE", { size: 16, family: FUENTE_SERIF, fill: "#f7ead8", spacing: 2.2, weight: 700 })}
${texto(80, 138, "TOSTADORA", { size: 5.6, fill: "#d9a441", spacing: 2 })}
</svg>`
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export const LOGO_DEMO = construirLogo()
