"use client"
// ==============================================================================
// src/components/ajustes/AjustesLista.tsx
// Filas y grupos del índice de Ajustes (estilo apps sociales): icono, título,
// resumen del estado y chevron; toda la fila es un <Link> real (URL, teclado,
// clic central). Los grupos se separan por título y espacio, no por cajas
// anidadas.
// ==============================================================================

import type { ReactNode } from "react"
import Link from "next/link"
import Icon from "@/components/ui/Icon"

interface GrupoProps {
    titulo: string
    children: ReactNode
}

export function AjustesGrupo({ titulo, children }: GrupoProps) {
    return (
        <section className="ajustes-grupo" aria-label={titulo}>
            <h2 className="ajustes-grupo-titulo">{titulo}</h2>
            <div className="ajustes-lista">{children}</div>
        </section>
    )
}

interface FilaProps {
    href: string
    icono: string
    titulo: string
    /** Resumen de una línea con el estado actual del ajuste. */
    subtitulo?: string
    /** Muestra icono de enlace externo en vez de chevron. */
    externo?: boolean
}

export function AjustesFila({ href, icono, titulo, subtitulo, externo }: FilaProps) {
    return (
        <Link href={href} className="ajustes-fila">
            <span className="ajustes-fila-icono" aria-hidden>
                <Icon name={icono as any} size={19} />
            </span>
            <span className="ajustes-fila-texto">
                <span className="ajustes-fila-titulo">{titulo}</span>
                {subtitulo && <span className="ajustes-fila-sub">{subtitulo}</span>}
            </span>
            <Icon
                name={externo ? "ExternalLink" : "ChevronRight"}
                size={externo ? 16 : 19}
                className="ajustes-fila-flecha"
            />
        </Link>
    )
}

interface FilaBotonProps {
    icono: string
    titulo: string
    onClick: () => void
    peligro?: boolean
    deshabilitado?: boolean
}

/** Fila accionable (no navega): p. ej. Cerrar sesión. */
export function AjustesFilaBoton({ icono, titulo, onClick, peligro, deshabilitado }: FilaBotonProps) {
    return (
        <button
            type="button"
            className={`ajustes-fila ajustes-fila--boton${peligro ? " ajustes-fila--peligro" : ""}`}
            onClick={onClick}
            disabled={deshabilitado}
        >
            <span className="ajustes-fila-icono" aria-hidden>
                <Icon name={icono as any} size={19} />
            </span>
            <span className="ajustes-fila-texto">
                <span className="ajustes-fila-titulo">{titulo}</span>
            </span>
        </button>
    )
}
