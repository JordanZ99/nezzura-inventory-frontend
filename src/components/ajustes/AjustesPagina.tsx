"use client"
// ==============================================================================
// src/components/ajustes/AjustesPagina.tsx
// Marco común de las subpáginas de Ajustes (patrón lista índice → detalle):
// una sola columna centrada, botón Atrás visible, título y estado de guardado.
// Las filas y tarjetas hijas heredan el ancho; ninguna necesita su propio
// maxWidth ni un hero decorativo.
// ==============================================================================

import { useEffect, useRef, type ReactNode } from "react"
import Link from "next/link"
import Icon from "@/components/ui/Icon"
import EstadoGuardado from "./EstadoGuardado"
import type { EstadoGuardadoValor } from "@/hooks/useAutoguardado"

interface Props {
    titulo: string
    descripcion?: ReactNode
    /** Estado del autoguardado de la página; se muestra junto al título. */
    estado?: EstadoGuardadoValor
    volverHref?: string
    /** Texto accesible del botón Atrás. */
    volverLabel?: string
    children: ReactNode
}

export default function AjustesPagina({
    titulo,
    descripcion,
    estado,
    volverHref = "/personalizacion",
    volverLabel = "Volver a Ajustes",
    children,
}: Props) {
    const backRef = useRef<HTMLAnchorElement>(null)

    // Al entrar a una subpágina el foco va al botón Atrás: teclado y lectores
    // de pantalla tienen una salida obvia sin recorrer todo el contenido.
    useEffect(() => {
        backRef.current?.focus({ preventScroll: true })
    }, [])

    return (
        <div className="ajustes-pagina">
            <header className="ajustes-cabecera">
                <Link
                    ref={backRef}
                    href={volverHref}
                    className="ajustes-volver"
                    aria-label={volverLabel}
                    title={volverLabel}
                >
                    <Icon name="ChevronLeft" size={22} />
                </Link>
                <h1 className="ajustes-titulo">{titulo}</h1>
                {estado && <EstadoGuardado estado={estado} />}
            </header>
            {descripcion && <p className="ajustes-descripcion">{descripcion}</p>}
            {children}
        </div>
    )
}
