"use client"
// ==============================================================================
// src/components/catalogo/personalizados/index.ts
// Registro de diseños a medida (template = 'personalizado', mig 118).
//
// Cada entrada asocia un `personalizado_id` (guardado en catalogo_config) con
// su componente. `santa-fe` es la carta dorada de Santa Fe (ladrillo, mármol y
// portada con viñeta, en CSS bajo `.cp-santafe`); `menu-pdf` es la base
// reutilizable para digitalizar cartas impresas sin esa capa.
//
// Los diseños a medida se renderizan dentro del shell de CatalogoView (hero,
// buscador, modal, canasta, idiomas) para reutilizar todo ese comportamiento.
// ==============================================================================

import type { ComponentType } from "react"
import type { CatalogoPlantillaProps } from "@/types"
import CatalogoMenu from "@/components/CatalogoMenu"

export interface DisenoPersonalizado {
    id: string
    nombre: string
    descripcion: string
    Componente: ComponentType<CatalogoPlantillaProps>
    /** Capa visual propia que se activa como `cp-<capa>` en el root del catálogo */
    capa?: string
}

export const PERSONALIZADOS: Record<string, DisenoPersonalizado> = {
    "menu-pdf": {
        id: "menu-pdf",
        nombre: "Menú PDF",
        descripcion: "Carta impresa digitalizada: renglones con puntos guía, variaciones, notas y fotos opcionales.",
        Componente: CatalogoMenu,
    },
    "santa-fe": {
        id: "santa-fe",
        nombre: "Santa Fe · Carta dorada",
        descripcion: "Carta sobre ladrillo con títulos en oro, portada de tapa y panel de mármol.",
        Componente: CatalogoMenu,
        capa: "santa-fe",
    },
}

export function obtenerPersonalizado(id?: string | null): DisenoPersonalizado {
    return PERSONALIZADOS[id || ""] || PERSONALIZADOS["menu-pdf"]
}
