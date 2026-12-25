// ==============================================================================
// src/lib/config.ts
// URLs públicas del frontend centralizadas y validadas al importar.
//
// Antes cada componente repetía el fallback de NEXT_PUBLIC_API_URL y el origen
// del sitio dependía de la URL temporal de Vercel (lo que filtraba previews en
// canonical, Open Graph y enlaces compartidos). Aquí hay una sola definición.
// ==============================================================================

export const DEFAULT_API_URL = "http://127.0.0.1:8000"
export const DEFAULT_SITE_URL = "https://productos.nezzura.digital"

/**
 * Normaliza una URL base http(s) a su origen, sin barra final.
 * Falla en build/arranque si la variable está mal formada para no publicar
 * enlaces o peticiones a un dominio inválido.
 */
export function normalizarUrlConfig(valor: string | undefined, porDefecto: string, nombre = "URL"): string {
    const crudo = (valor || "").trim()
    const base = crudo || porDefecto
    if (base.includes("*") || base.includes("\\")) {
        throw new Error(`${nombre}: no se permiten comodines ni barras invertidas.`)
    }
    let url: URL
    try {
        url = new URL(base)
    } catch {
        throw new Error(`${nombre}: URL mal formada.`)
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
        throw new Error(`${nombre}: solo se admite http:// o https://.`)
    }
    if (url.username || url.password || url.search || url.hash) {
        throw new Error(`${nombre}: no se permiten credenciales, query ni fragmento.`)
    }
    if (url.pathname !== "/" && url.pathname !== "") {
        throw new Error(`${nombre}: debe ser un origen sin ruta.`)
    }
    return url.origin
}

export const API_URL = normalizarUrlConfig(
    process.env.NEXT_PUBLIC_API_URL,
    DEFAULT_API_URL,
    "NEXT_PUBLIC_API_URL",
)

export const SITE_URL = normalizarUrlConfig(
    process.env.NEXT_PUBLIC_SITE_URL,
    DEFAULT_SITE_URL,
    "NEXT_PUBLIC_SITE_URL",
)

/** Construye un enlace absoluto sobre la URL pública canónica del sitio. */
export function urlSitio(path = "/"): string {
    if (!path) return SITE_URL
    return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`
}

/**
 * URL para flujos que deben volver al mismo host donde se pidieron (p. ej.
 * recuperación de contraseña). En producción y previews usa SITE_URL; en
 * desarrollo sin NEXT_PUBLIC_SITE_URL conserva window.location.origin para
 * poder probar contra localhost.
 */
export function urlActualDesarrollo(path = "/"): string {
    const tieneSiteUrl = Boolean((process.env.NEXT_PUBLIC_SITE_URL || "").trim())
    if (
        process.env.NODE_ENV === "development" &&
        !tieneSiteUrl &&
        typeof window !== "undefined"
    ) {
        const origen = window.location.origin.replace(/\/+$/, "")
        if (!path) return origen
        return `${origen}${path.startsWith("/") ? path : `/${path}`}`
    }
    return urlSitio(path)
}
