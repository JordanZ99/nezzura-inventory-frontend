// ==============================================================================
// src/components/estadisticas/crm/crmUi.tsx
// Piezas visuales compartidas por las vistas del CRM: tarjetas KPI compactas,
// chips de segmento/etiqueta, badges, campos de formulario y overlay modal.
// ==============================================================================

import type { ReactNode } from "react"
import Icon from "@/components/ui/Icon"
import type { Etiqueta } from "@/types"
import InfoTip from "../InfoTip"

export function CardKpi({ label, valor, detalle, borde, ayuda }: { label: string; valor: string; detalle: string; borde: string; ayuda?: string }) {
    // Tinte de fondo + borde completo en vez de barra lateral de acento: el
    // color sigue identificando la métrica sin el patrón "side-tab" repetido.
    return (
        <div style={{
            padding: "12px 16px", borderRadius: 12, minWidth: 0,
            background: `color-mix(in srgb, ${borde} 7%, var(--surface-sunken))`,
            border: `1px solid color-mix(in srgb, ${borde} 28%, var(--border-default))`,
        }}>
            <p style={{ margin: "0 0 3px", fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em", display: "flex", alignItems: "center", gap: 4 }}>
                {label}
                {ayuda && <InfoTip texto={ayuda} etiqueta={label} />}
            </p>
            <p style={{ margin: 0, fontWeight: 800, fontSize: "1.2rem", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{valor}</p>
            <p style={{ margin: "3px 0 0", fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 600 }}>{detalle}</p>
        </div>
    )
}

export function ChipSegmento({ activo, onClick, label, conteo, descripcion }: { activo: boolean; onClick: () => void; label: string; conteo: number; descripcion: string }) {
    return (
        <button
            type="button"
            onClick={onClick}
            title={descripcion}
            style={{
                padding: "5px 11px", borderRadius: 999, fontSize: "0.75rem", fontWeight: 700, cursor: "pointer",
                border: "1px solid var(--border-default)",
                background: activo ? "var(--accent-fill)" : "var(--surface-sunken)",
                color: activo ? "var(--text-on-brand)" : "var(--text-primary)",
                display: "inline-flex", alignItems: "center", gap: 6,
                transition: "background 0.15s, border-color 0.15s",
            }}
        >
            {label}
            <span style={{
                background: activo ? "rgba(255,255,255,0.25)" : "var(--accent-fill)",
                color: "var(--text-on-brand)",
                borderRadius: 999, padding: "1px 7px", fontSize: "0.75rem",
            }}>{conteo}</span>
        </button>
    )
}

export function ChipEtiqueta({ etiqueta }: { etiqueta: Etiqueta }) {
    return (
        <span style={{
            display: "inline-flex", alignItems: "center", gap: 5,
            padding: "2px 8px", borderRadius: 999, fontSize: "0.75rem", fontWeight: 700,
            background: "var(--surface-sunken)", border: `1px solid ${etiqueta.color}`,
            color: "var(--text-primary)", whiteSpace: "nowrap",
        }}>
            <span style={{ width: 7, height: 7, borderRadius: 999, background: etiqueta.color, display: "inline-block", flexShrink: 0 }} />
            {etiqueta.nombre}
        </span>
    )
}

export function Badge({ icon, texto, color }: { icon: string; texto: string; color: string }) {
    return (
        <span style={{
            display: "inline-flex", alignItems: "center", gap: 4,
            padding: "3px 9px", borderRadius: 999, fontSize: "0.75rem", fontWeight: 700,
            background: "var(--surface-sunken)", border: "1px solid var(--border-default)",
            color,
        }}>
            <Icon name={icon as never} size={11} color={color} /> {texto}
        </span>
    )
}

export function Campo({ label, requerido, error, children }: { label: string; requerido: boolean; error?: string; children: ReactNode }) {
    return (
        <div style={{ marginBottom: 12 }}>
            <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", display: "block", marginBottom: 4 }}>
                {label}{requerido && <span style={{ color: "var(--status-error-text)" }}> *</span>}
            </span>
            {children}
            {error && (
                <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--status-error-text)", display: "inline-flex", alignItems: "center", gap: 4, marginTop: 4 }}>
                    <Icon name="TriangleAlert" size={11} /> {error}
                </span>
            )}
        </div>
    )
}

export function Overlay({ children, onClose, ancho = 480 }: { children: ReactNode; onClose: () => void; ancho?: number }) {
    return (
        <div
            style={{
                position: "fixed", inset: 0, zIndex: 9999,
                display: "flex", alignItems: "center", justifyContent: "center",
                background: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)", padding: 24,
            }}
            onClick={onClose}
        >
            <div
                className="card"
                style={{
                    maxWidth: ancho, width: "100%", padding: 24, maxHeight: "88vh", overflowY: "auto",
                    display: "block", boxShadow: "0 20px 60px rgba(0,0,0,0.3)", border: "1px solid var(--border-subtle)",
                }}
                onClick={e => e.stopPropagation()}
            >
                {children}
            </div>
        </div>
    )
}

export const inputTabla = {
    width: "100%",
    fontSize: "0.8rem",
    padding: "8px 10px",
    borderRadius: 8,
    border: "1px solid var(--border-default)",
    background: "var(--surface-sunken)",
    color: "var(--text-primary)",
    outline: "none",
    fontWeight: 600,
} as const

/** Variante con borde rojo para resaltar un campo obligatorio faltante. */
export const inputError = {
    ...inputTabla,
    border: "1px solid var(--status-error-main)",
    background: "color-mix(in srgb, var(--status-error-main) 8%, transparent)",
}

export const btnPlano = {
    padding: "9px 18px", borderRadius: 10, fontWeight: 700, fontSize: "0.8rem",
    cursor: "pointer", display: "flex", alignItems: "center", gap: 8,
    background: "var(--surface-sunken)", color: "var(--text-primary)", border: "1px solid var(--border-default)",
} as const
