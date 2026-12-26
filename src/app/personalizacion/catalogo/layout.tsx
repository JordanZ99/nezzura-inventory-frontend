"use client"
// ==============================================================================
// src/app/personalizacion/catalogo/layout.tsx
// Layout de las subpáginas de Ajustes → Catálogo: provee una instancia
// compartida de la configuración del catálogo (ver CatalogoAjustesContext).
// ==============================================================================

import type { ReactNode } from "react"
import { CatalogoAjustesProvider } from "@/components/personalizacion/CatalogoAjustesContext"

export default function CatalogoAjustesLayout({ children }: { children: ReactNode }) {
    return <CatalogoAjustesProvider>{children}</CatalogoAjustesProvider>
}
