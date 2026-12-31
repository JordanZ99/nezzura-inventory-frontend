"use client"
// ==============================================================================
// src/app/catalogo/demo/CatalogoDemo.tsx
// Monta el catálogo público de la demo en el cliente.
//
// Por qué en un efecto y no en el Server Component: las ilustraciones del
// seed son SVG inline (data URLs) y serializarlas en el HTML/RSC inflaba la
// página a ~850 KB. Construirlas aquí con `construirCatalogoDemo()` deja el
// HTML inicial mínimo y el catálogo se arma en milisegundos sin red.
// ==============================================================================

import { useEffect, useState } from "react"
import CatalogoView from "../[slug]/CatalogoView"
import PantallaCargaCatalogo from "@/components/catalogo/PantallaCargaCatalogo"
import { construirCatalogoDemo } from "@/lib/local/demo/catalogo"
import type { RespuestaCatalogo } from "@/types"

export default function CatalogoDemo() {
    const [datos, setDatos] = useState<RespuestaCatalogo | null>(null)

    useEffect(() => {
        setDatos(construirCatalogoDemo())
    }, [])

    if (!datos) {
        return <PantallaCargaCatalogo etiqueta="Cargando catálogo…" />
    }

    return (
        <CatalogoView
            slug="demo"
            giro={datos.giro}
            datosIniciales={datos}
            idiomaInicial={null}
            selectorIdiomaInicial={false}
        />
    )
}
