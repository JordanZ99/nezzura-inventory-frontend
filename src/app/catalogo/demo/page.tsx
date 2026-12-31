// ==============================================================================
// src/app/catalogo/demo/page.tsx — Catálogo público de la DEMO
//
// Segmento estático: Next lo resuelve antes que `[slug]`, así que un negocio
// real nunca pasa por aquí (el slug "demo" queda reservado en el backend).
//
// La página solo aporta metadata/OG y el tema inicial; el catálogo lo arma
// `CatalogoDemo` en el navegador con una función pura desde el seed ficticio
// (sin red, sin IndexedDB y sin ejecutar `sembrarDemo`). El resultado usa el
// mismo `CatalogoView` que un catálogo real (plantillas, temas, búsqueda,
// modal y canasta) y siempre muestra el seed fijo: los cambios que un visitante
// haga en la demo local no se publican aquí.
// ==============================================================================

import type { Metadata } from "next"
import CatalogoDemo from "./CatalogoDemo"
import {
    SUBTITULO_CATALOGO_DEMO,
    TEMA_CATALOGO_DEMO,
    TITULO_CATALOGO_DEMO,
} from "@/lib/local/demo/catalogo"
import { urlSitio } from "@/lib/config"

const url = urlSitio("/catalogo/demo")
const imagen = urlSitio("/og-default.jpg")
const imagenAlt = `${TITULO_CATALOGO_DEMO} — ${SUBTITULO_CATALOGO_DEMO}`

export const metadata: Metadata = {
    title: TITULO_CATALOGO_DEMO,
    description: SUBTITULO_CATALOGO_DEMO,
    openGraph: {
        title: TITULO_CATALOGO_DEMO,
        description: SUBTITULO_CATALOGO_DEMO,
        type: "website",
        url,
        siteName: TITULO_CATALOGO_DEMO,
        images: [{ url: imagen, width: 1200, height: 630, alt: imagenAlt }],
    },
    twitter: {
        card: "summary_large_image",
        title: TITULO_CATALOGO_DEMO,
        description: SUBTITULO_CATALOGO_DEMO,
        images: [imagen],
    },
    alternates: { canonical: url },
}

export default function CatalogoDemoPage() {
    // El tema del catálogo se fija en el HTML inicial (como en [slug]) para que
    // el loader y la primera pintura nazcan con la paleta correcta.
    const scriptTema = `document.documentElement.setAttribute('data-theme', ${JSON.stringify(TEMA_CATALOGO_DEMO)});`

    return (
        <>
            <script dangerouslySetInnerHTML={{ __html: scriptTema }} />
            <CatalogoDemo />
        </>
    )
}
