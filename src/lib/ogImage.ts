// ==============================================================================
// src/lib/ogImage.ts
// Imagen para previews de WhatsApp/Facebook/X del catálogo público.
//
// Antes se generaba con next/og en un Edge Function (opengraph-image.tsx), pero
// en producción devolvía 200 con cuerpo vacío (0 bytes) para todos los
// catálogos. En su lugar usamos una imagen real de Cloudinary ya optimizada a
// 1200×630 JPEG: la portada/banner/hero del catálogo si existe, o el logo
// centrado sobre el color del tema. Es instantánea y liviana para WhatsApp.
// ==============================================================================

import type { CatalogoConfigPublico } from "@/types"
import { normalizarTema } from "@/lib/temas"
import { urlSitio } from "@/lib/config"

type ConfigOg = Partial<Pick<
    CatalogoConfigPublico,
    "banner_url" | "banner_url_movil" | "hero_url" | "hero_url_movil" |
    "fondo_url" | "portada_logo_url" | "logo" | "tema" | "titulo" | "subtitulo"
>>

/** Color sólido por tema para el fondo cuando solo hay logo. */
const FONDOS_TEMA: Record<string, string> = {
    default: "3a7dbf",
    midnightSlate: "1f2321",
    strawberry: "f33376",
    cozyYellow: "eb7456",
    botanical: "24a85b",
    cottonCandy: "f472b6",
    blackGrill: "1b1b1b",
    "dorado-ladrillo": "0a0908",
}

/** Inserta una transformación de Cloudinary en /image/upload/ (o null si no es Cloudinary). */
function transformarCloudinary(url: string, transformacion: string): string | null {
    try {
        const u = new URL(url)
        if (!u.hostname.includes("res.cloudinary.com")) return null
        const marca = "/image/upload/"
        if (!u.pathname.includes(marca)) return null
        const [antes, despues] = u.pathname.split(marca)
        u.pathname = `${antes}${marca}${transformacion}/${despues.replace(/^\/+/, "")}`
        return u.toString()
    } catch {
        return null
    }
}

function urlSegura(url: string | null | undefined): string | null {
    if (!url) return null
    try {
        const u = new URL(url)
        return u.protocol === "https:" ? u.toString() : null
    } catch {
        return null
    }
}

/**
 * URL absoluta de la imagen de preview del catálogo (siempre HTTPS y JPEG).
 * 1) Banner/hero/fondo → recorte 1200×630.
 * 2) Solo logo → logo centrado sobre el color del tema (1200×630).
 * 3) Sin imágenes → imagen por defecto de Nezzura en /og-default.jpg.
 */
export function imagenOgCatalogo(config: ConfigOg | null | undefined): string {
    const cfg = config || {}
    const portada = [
        cfg.banner_url, cfg.hero_url, cfg.banner_url_movil,
        cfg.hero_url_movil, cfg.fondo_url,
    ].find((v) => typeof v === "string" && v.trim()) as string | undefined

    if (portada) {
        const conTransformacion = transformarCloudinary(
            portada,
            "w_1200,h_630,c_fill,g_auto,f_jpg,q_auto:good",
        )
        const directa = conTransformacion || urlSegura(portada)
        if (directa) return directa
    }

    const logo = (cfg.portada_logo_url || cfg.logo || "").trim()
    if (logo) {
        const color = FONDOS_TEMA[normalizarTema(cfg.tema)] || FONDOS_TEMA.default
        const conTransformacion = transformarCloudinary(
            logo,
            `w_1200,h_630,c_pad,b_rgb:${color},f_jpg,q_auto:good`,
        )
        const directa = conTransformacion || urlSegura(logo)
        if (directa) return directa
    }

    return urlSitio("/og-default.jpg")
}
