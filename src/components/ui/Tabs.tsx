"use client"
// ==============================================================================
// src/components/ui/Tabs.tsx
// Barra de pestañas accesible y única para todo el panel: role="tablist",
// roving tabindex y flechas ←/→/Inicio/Fin (patrón WAI-ARIA Tabs). Reemplaza
// los tres patrones distintos que convivían (SlidingPills, barra propia del
// CRM y chips del historial). Las pills de colores se reservan para filtros.
// ==============================================================================

import { useEffect, useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from "react"
import Icon from "@/components/ui/Icon"

export interface TabItem<T extends string> {
    id: T
    label: ReactNode
    icon?: string
}

interface Props<T extends string> {
    items: TabItem<T>[]
    value: T
    onChange: (id: T) => void
    ariaLabel: string
    /** Variante compacta para sub-navegación (Ventas, Gastos, Registro). */
    small?: boolean
    style?: CSSProperties
    className?: string
}

export default function Tabs<T extends string>({ items, value, onChange, ariaLabel, small, style, className }: Props<T>) {
    const botones = useRef(new Map<T, HTMLButtonElement>())

    // En móvil la barra es una fila con scroll horizontal: al cambiar de
    // pestaña (o enlazar una sub-vista) la activa se centra sola en el track
    // sin mover el scroll vertical de la página.
    useEffect(() => {
        const el = botones.current.get(value)
        el?.scrollIntoView?.({ block: "nearest", inline: "nearest" })
    }, [value, items.length])

    /** Mueve el foco y activa la pestaña en la posición `idx` (cíclico). */
    function enfocar(idx: number) {
        const total = items.length
        if (total === 0) return
        const i = ((idx % total) + total) % total
        const item = items[i]
        onChange(item.id)
        botones.current.get(item.id)?.focus()
    }

    function manejarTecla(e: KeyboardEvent<HTMLElement>, idx: number) {
        if (e.key === "ArrowRight") {
            e.preventDefault()
            enfocar(idx + 1)
        } else if (e.key === "ArrowLeft") {
            e.preventDefault()
            enfocar(idx - 1)
        } else if (e.key === "Home") {
            e.preventDefault()
            enfocar(0)
        } else if (e.key === "End") {
            e.preventDefault()
            enfocar(items.length - 1)
        }
    }

    return (
        <div
            role="tablist"
            aria-label={ariaLabel}
            className={`ui-tabs ${className ?? ""}`.trim()}
            style={style}
        >
            {items.map((item, i) => {
                const activo = item.id === value
                return (
                    <button
                        key={item.id}
                        ref={el => {
                            if (el) botones.current.set(item.id, el)
                            else botones.current.delete(item.id)
                        }}
                        type="button"
                        role="tab"
                        aria-selected={activo}
                        // Solo la pestaña activa está en el orden de tabulación:
                        // las flechas recorren el resto (evita 5 paradas con Tab).
                        tabIndex={activo ? 0 : -1}
                        className={`ui-tab${small ? " ui-tab--sm" : ""}`}
                        onClick={() => onChange(item.id)}
                        onKeyDown={e => manejarTecla(e, i)}
                    >
                        {item.icon && <Icon name={item.icon as never} size={small ? 15 : 16} />}
                        {item.label}
                    </button>
                )
            })}
        </div>
    )
}
