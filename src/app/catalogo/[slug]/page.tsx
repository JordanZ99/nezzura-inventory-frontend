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
// La imagen og:image se genera en /catalogo/[slug]/og (Node.js + ImageResponse;
// ver lib/ogImage.ts). El antiguo opengraph-image en Edge devolvía 200 vacío.
// ==============================================================================

import type { Metadata } from "next"
import { cookies } from "next/headers"
import CatalogoView from "./CatalogoView"
import { esGiroRestaurante, tituloCatalogo } from "@/lib/nombre-catalogo"
import { imagenOgCatalogo } from "@/lib/ogImage"
import { API_URL, urlSitio } from "@/lib/config"
import { normalizarTema } from "@/lib/temas"
import { idiomasVisibles } from "@/lib/i18n/catalogo"
import { idiomaValidoEn, nombreCookieIdioma } from "@/lib/catalogo-idioma"
import type { RespuestaCatalogo } from "@/types"

/**
 * Consulta el endpoint público del catálogo desde el servidor.
 * Devuelve null si el catálogo no existe, está inactivo o hay un error de red.
 */
async function obtenerCatalogoPublico(slug: string): Promise<RespuestaCatalogo | null> {
    try {
        const res = await fetch(`${API_URL}/public/catalogo/${encodeURIComponent(slug)}`, {
            cache: "no-store",
        })
        if (!res.ok) return null
        return (await res.json()) as RespuestaCatalogo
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
    const imagen = imagenOgCatalogo(params.slug, config, datos?.giro)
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
    // El tema del catálogo se aplica en el HTML inicial ANTES de pintar: el
    // script del layout raíz omite el tema del gestor en /catalogo, así que
    // aquí se fija el del tenant para que loader y menú nazcan con su paleta.
    const temaCatalogo = normalizarTema(datos?.config?.tema)
    const scriptTema = `document.documentElement.setAttribute('data-theme', ${JSON.stringify(temaCatalogo).replace(/</g, "\\u003c")});`

    // Idioma: la cookie espejo permite decidir desde el HTML del servidor si
    // esta primera visita debe mostrar el selector (multi-idioma sin
    // preferencia) o cargar directo el menú (preferencia guardada / un solo
    // idioma), sin parpadeo de loader antes del selector.
    const idiomas = idiomasVisibles(datos?.idiomas)
    const cookieIdioma = datos ? cookies().get(nombreCookieIdioma(params.slug))?.value : undefined
    const idiomaGuardado = idiomaValidoEn(idiomas, cookieIdioma)
    const selectorIdiomaInicial = Boolean(datos) && idiomas.length > 1 && !idiomaGuardado

    return (
        <>
            {datos && <script dangerouslySetInnerHTML={{ __html: scriptTema }} />}
            <CatalogoView
                key={params.slug}
                slug={params.slug}
                giro={datos?.giro}
                datosIniciales={datos}
                idiomaInicial={idiomaGuardado}
                selectorIdiomaInicial={selectorIdiomaInicial}
            />
        </>
    )
}
