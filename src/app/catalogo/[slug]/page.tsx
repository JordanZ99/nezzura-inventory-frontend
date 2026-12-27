// ==============================================================================
// src/app/catalogo/[slug]/page.tsx  —  Server Component (metadata dinámica)
//
// Este archivo es un "envoltorio" servidor para la vista pública del catálogo.
// Hace dos cosas:
//   1. generateMetadata(): consulta el backend (servidor→servidor) y genera
//      los meta tags Open Graph/Twitter con el título, subtítulo e imagen del
//      tenant. Así, al compartir el link por WhatsApp/Facebook/Telegram el
//      preview muestra la tienda real y no los datos genéricos de Nezzura.
//   2. Renderiza <CatalogoView />, el Client Component que dibuja el catálogo
//      (mantiene su propio fetch del lado del cliente sin cambios).
//
// La imagen og:image se apunta directo a Cloudinary (ver lib/ogImage.ts): el
// antiguo opengraph-image en Edge devolvía 200 con cuerpo vacío en producción.
// ==============================================================================

import type { Metadata } from "next"
import CatalogoView from "./CatalogoView"
import { esGiroRestaurante, tituloCatalogo } from "@/lib/nombre-catalogo"
import { imagenOgCatalogo } from "@/lib/ogImage"
import { API_URL, urlSitio } from "@/lib/config"
import type { CatalogoConfigPublico } from "@/types"

interface CatalogoPublico {
    config: Pick<
        CatalogoConfigPublico,
        | "titulo" | "subtitulo" | "logo" | "tema"
        | "banner_url" | "banner_url_movil"
        | "hero_url" | "hero_url_movil"
        | "fondo_url" | "portada_logo_url"
    >
    giro?: string
}

/**
 * Consulta el endpoint público del catálogo desde el servidor.
 * Devuelve null si el catálogo no existe, está inactivo o hay un error de red.
 */
async function obtenerCatalogoPublico(slug: string): Promise<CatalogoPublico | null> {
    try {
        const res = await fetch(`${API_URL}/public/catalogo/${encodeURIComponent(slug)}`, {
            cache: "no-store",
        })
        if (!res.ok) return null
        return (await res.json()) as CatalogoPublico
    } catch {
        return null
    }
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
    const datos = await obtenerCatalogoPublico(params.slug)
    const config = datos?.config
    const esRestaurante = esGiroRestaurante(datos?.giro)

    const titulo = tituloCatalogo(config?.titulo, datos?.giro)
    const descripcion = config?.subtitulo?.trim() || (esRestaurante ? "Descubre nuestro menú" : "Descubre nuestros productos")
    const url = urlSitio(`/catalogo/${encodeURIComponent(params.slug)}`)
    const imagen = imagenOgCatalogo(config)
    const imagenAlt = `${titulo} — ${descripcion}`

    return {
        title: titulo,
        description: descripcion,
        openGraph: {
            title: titulo,
            description: descripcion,
            type: "website",
            url,
            siteName: titulo,
            images: [{ url: imagen, width: 1200, height: 630, alt: imagenAlt }],
        },
        twitter: {
            card: "summary_large_image",
            title: titulo,
            description: descripcion,
            images: [imagen],
        },
        alternates: { canonical: url },
    }
}

export default async function Page({ params }: { params: { slug: string } }) {
    // El giro viaja al Client Component para que el primer render ya diga
    // "Cargando Menú" en restaurante, sin esperar al fetch del cliente.
    const datos = await obtenerCatalogoPublico(params.slug)
    return <CatalogoView slug={params.slug} giro={datos?.giro} />
}
