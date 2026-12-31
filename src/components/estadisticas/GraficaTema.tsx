"use client"
// ==============================================================================
// src/components/estadisticas/GraficaTema.tsx
// Piezas compartidas por las gráficas Recharts de Estadísticas:
//  - useMovimientoReducido: desactiva animaciones con prefers-reduced-motion.
//  - TooltipTema: tooltip oscuro/claro usando los tokens del tema activo.
//  - LeyendaSeries: leyenda propia (Recharts no permite estilizar fácil las
//    leyendas con variables CSS del tema).
// ==============================================================================

// Re-exporta el hook compartido para no romper imports existentes de las gráficas.
export { useMovimientoReducido } from "@/hooks/useMovimientoReducido"

interface TooltipItem {
    name?: string | number
    value?: number | string
    color?: string
    dataKey?: string | number
    payload?: { fill?: string }
}

interface TooltipTemaProps {
    active?: boolean
    payload?: TooltipItem[]
    label?: string | number
    formatter?: (valor: number | string) => string
}

/** Tooltip común para las gráficas; Recharts inyecta active/payload/label. */
export function TooltipTema({ active, payload, label, formatter }: TooltipTemaProps) {
    if (!active || !payload || payload.length === 0) return null

    return (
        <div style={{
            background: "var(--surface-sunken)",
            border: "1px solid var(--border-default)",
            borderRadius: 10,
            padding: "8px 10px",
            boxShadow: "var(--card-shadow)",
            fontSize: "0.75rem",
            color: "var(--text-primary)",
            maxWidth: 260,
        }}>
            {label !== undefined && label !== null && (
                <p style={{ margin: "0 0 4px", fontWeight: 800, color: "var(--text-primary)", wordBreak: "break-word" }}>
                    {label}
                </p>
            )}
            {payload.map((item, i) => {
                const color = item.color ?? item.payload?.fill ?? "var(--accent-fill)"
                const texto = formatter && item.value !== undefined
                    ? formatter(item.value)
                    : String(item.value ?? "")
                return (
                    <div key={`${item.dataKey ?? item.name ?? i}`} style={{ display: "flex", alignItems: "center", gap: 6, marginTop: i === 0 ? 0 : 3 }}>
                        <span style={{ width: 8, height: 8, borderRadius: 99, background: color, flexShrink: 0 }} />
                        <span style={{ color: "var(--text-secondary)" }}>{item.name}:</span>
                        <strong style={{ fontVariantNumeric: "tabular-nums" }}>{texto}</strong>
                    </div>
                )
            })}
        </div>
    )
}

/** Leyenda compacta con puntos de color del tema. */
export function LeyendaSeries({ items }: { items: { nombre: string; color: string }[] }) {
    return (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 12px", marginBottom: 8 }}>
            {items.map(item => (
                <span key={item.nombre} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.75rem", fontWeight: 700, color: "var(--text-secondary)" }}>
                    <span style={{ width: 8, height: 8, borderRadius: 99, background: item.color, flexShrink: 0 }} />
                    {item.nombre}
                </span>
            ))}
        </div>
    )
}

/** Formatea valores compactos para los ejes Y (evita "$1,234.50" en cada tick). */
export function formatoEjeMoneda(valor: number | string): string {
    const n = Number(valor) || 0
    const abs = Math.abs(n)
    if (abs >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`
    if (abs >= 1_000) return `$${(n / 1_000).toFixed(abs >= 10_000 ? 0 : 1)}k`
    return `$${n.toFixed(0)}`
}
