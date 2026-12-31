"use client"
// ==============================================================================
// src/components/ui/SeccionHeader.tsx
// Encabezado de sección: ícono + etiqueta en mayúsculas + línea separadora.
// Encapsula el patrón que se repetía 5 veces en personalizacion/page.tsx.
// ==============================================================================

import Icon from "@/components/ui/Icon"

interface SeccionHeaderProps {
    icono: string
    titulo: string
}

export default function SeccionHeader({ icono, titulo }: SeccionHeaderProps) {
    return (
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
            <Icon name={icono as any} size={15} color="var(--text-accent)" />
            <span style={{ fontFamily: "var(--font-gestor-display)", fontSize: "0.82rem", fontWeight: 700, color: "var(--text-accent)", textTransform: "uppercase", letterSpacing: 1 }}>
                {titulo}
            </span>
            <div style={{ flex: 1, height: 1.5, background: "var(--border-default)", borderRadius: 1 }} />
        </div>
    )
}
