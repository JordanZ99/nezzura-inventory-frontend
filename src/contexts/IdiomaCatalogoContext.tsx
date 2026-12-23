"use client"
// ==============================================================================
// src/contexts/IdiomaCatalogoContext.tsx
// Contexto mínimo para que los componentes del catálogo público usen los
// textos fijos traducidos (botones, estados, accesibilidad y pedido) sin
// recibir el idioma por props en cada nivel.
// Fuera del provider devuelve español: los componentes siguen funcionando
// aunque se usen en otro contexto.
// ==============================================================================

import { createContext, useContext, type ReactNode } from "react"
import {
    normalizarIdiomaCatalogo,
    tCatalogo,
    type ClaveTextoCatalogo,
    type IdiomaCatalogo,
} from "@/lib/i18n/catalogo"
import type { IdiomaDisponible } from "@/types"

export interface IdiomaCatalogoContexto {
    idioma: IdiomaCatalogo
    idiomas: IdiomaDisponible[]
    cargandoIdioma: boolean
    cambiarIdioma: (codigo: string) => void
    t: (clave: ClaveTextoCatalogo, vars?: Record<string, string | number>) => string
    /** Nombre visible de una categoría ya traducida (clave interna → etiqueta). */
    tCategoria: (categoria: string) => string
}

const POR_DEFECTO: IdiomaCatalogoContexto = {
    idioma: "es",
    idiomas: [{ codigo: "es", nombre: "Español" }],
    cargandoIdioma: false,
    cambiarIdioma: () => {},
    t: (clave, vars) => tCatalogo("es", clave, vars),
    tCategoria: categoria => categoria,
}

const Contexto = createContext<IdiomaCatalogoContexto>(POR_DEFECTO)

export function ProveedorIdiomaCatalogo({
    value,
    children,
}: {
    value: IdiomaCatalogoContexto
    children: ReactNode
}) {
    return <Contexto.Provider value={value}>{children}</Contexto.Provider>
}

export function useCatalogoI18n(): IdiomaCatalogoContexto {
    return useContext(Contexto)
}

/** Alias para componentes que también usan `normalizarIdiomaCatalogo`. */
export { normalizarIdiomaCatalogo }
