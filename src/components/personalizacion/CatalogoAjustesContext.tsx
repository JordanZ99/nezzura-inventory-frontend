"use client"
// ==============================================================================
// src/components/personalizacion/CatalogoAjustesContext.tsx
// Mantiene UNA sola instancia de useConfigCatalogo mientras el usuario navega
// entre las subpáginas de Catálogo (layout anidado). Así:
//   - no se vuelve a pedir la config en cada subpágina,
//   - los debounces pendientes de textos no se cortan al cambiar de sección,
//   - no hay carrera entre el flush del PATCH y el GET de la siguiente página.
// ==============================================================================

import { createContext, useContext, type ReactNode } from "react"
import { useConfigCatalogo } from "@/hooks/useConfigCatalogo"

export type ConfigCatalogoHook = ReturnType<typeof useConfigCatalogo>

const Ctx = createContext<ConfigCatalogoHook | null>(null)

export function CatalogoAjustesProvider({ children }: { children: ReactNode }) {
    const config = useConfigCatalogo("catalogo")
    return <Ctx.Provider value={config}>{children}</Ctx.Provider>
}

export function useCatalogoAjustes(): ConfigCatalogoHook {
    const ctx = useContext(Ctx)
    if (!ctx) throw new Error("useCatalogoAjustes debe usarse dentro de CatalogoAjustesProvider")
    return ctx
}
