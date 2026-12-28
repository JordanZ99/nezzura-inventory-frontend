// ==============================================================================
// src/lib/ogImage.ts
// URL de la imagen preset (Open Graph / Twitter) del catálogo público.
//
// La imagen 1200×630 se genera al vuelo en el backend con Pillow:
//   GET {API_URL}/public/catalogo/{slug}/og.png?v={hash}
// Composición: fondo sólido del color del tema del catálogo + logo del negocio
// + nombre del negocio (tenants.empresa) + "Catálogo"/"Menú" según el giro.
//
// Se genera en el backend (no con next/og) porque el antiguo opengraph-image
// en Edge devolvía 200 vacío en producción y next/og falla en Windows.
// El hash de marca invalida la caché cuando cambia logo/nombre/tema/giro.
// ==============================================================================

import type { CatalogoConfigPublico } from "@/types"
import { API_URL, urlSitio } from "@/lib/config"

type ConfigOg = Partial<Pick<
    CatalogoConfigPublico,
    "logo" | "portada_logo_url" | "tema" | "titulo" | "empresa"
>>

/** Hash corto y determinista para invalidar la caché del preview. */
function hashVersion(valores: Array<string | null | undefined>): string {
    const texto = valores.map(v => v || "").join("|")
    let hash = 2166136261
    for (let i = 0; i < texto.length; i++) {
        hash ^= texto.charCodeAt(i)
        hash = Math.imul(hash, 16777619)
    }
    return (hash >>> 0).toString(36)
}

/** URL absoluta (HTTPS) de la imagen OG generada por el backend. */
export function imagenOgCatalogo(
    slug: string,
    config: ConfigOg | null | undefined,
    giro?: string | null,
): string {
    if (!slug || !config) return urlSitio("/og-default.jpg")
    const version = hashVersion([
        "og-v2",
        slug,
        config.logo,
        config.portada_logo_url,
        config.empresa,
        config.titulo,
        config.tema,
        giro,
    ])
    const base = API_URL.replace(/\/+$/, "")
    return `${base}/public/catalogo/${encodeURIComponent(slug)}/og.png?v=${version}`
}
