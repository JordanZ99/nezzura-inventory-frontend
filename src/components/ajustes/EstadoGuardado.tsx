"use client"
// ==============================================================================
// src/components/ajustes/EstadoGuardado.tsx
// Indicador único de autoguardado ("Guardando… / Guardado / Error") que se
// muestra en la cabecera de cada subpágina de Ajustes. Centralizarlo evita
// que cada tarjeta invente su propio texto o spinner.
// ==============================================================================

import Icon from "@/components/ui/Icon"
import type { EstadoGuardadoValor } from "@/hooks/useAutoguardado"

interface Props {
    estado: EstadoGuardadoValor
    /** Texto para el estado guardado (por defecto "Guardado"). */
    textoGuardado?: string
}

export default function EstadoGuardado({ estado, textoGuardado = "Guardado" }: Props) {
    if (estado === "inactivo") return null

    return (
        <span
            className={`ajustes-estado ajustes-estado--${estado}`}
            role="status"
            aria-live="polite"
        >
            {estado === "guardando" && (
                <>
                    <span className="ajustes-spinner" aria-hidden />
                    Guardando…
                </>
            )}
            {estado === "guardado" && (
                <>
                    <Icon name="Check" size={14} />
                    {textoGuardado}
                </>
            )}
            {estado === "error" && (
                <>
                    <Icon name="TriangleAlert" size={14} />
                    No se guardó
                </>
            )}
        </span>
    )
}
