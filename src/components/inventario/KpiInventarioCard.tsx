"use client"
// ==============================================================================
// src/components/inventario/KpiInventarioCard.tsx
// Tarjeta KPI del Inventario:
//  - Count-up de 0 al valor real al cargar los datos (o del valor anterior al
//    nuevo tras un restock/edición) reutilizando useCountUp.
//  - En móvil el valor ocupa todo el ancho de la card (icono arriba); en
//    escritorio conserva el layout horizontal icono + texto.
//  - La card muestra el monto resumido (sin centavos / compacto en millones).
//    El valor exacto con centavos se ve al tocar la card en el modal de detalle.
// ==============================================================================

import Icon from "@/components/ui/Icon"
import { useCountUp } from "@/hooks/useCountUp"
import { fmtMoneda, fmtMonedaKpi, fmtPuntos } from "@/lib/formato"

interface Props {
    label: string
    valor: number
    tipo: "entero" | "moneda"
    icon: string
    alerta?: boolean
    /** Retraso escalonado del count-up (ms) */
    delay?: number
    /** La card está seleccionada (modal de explicación abierto) */
    activo?: boolean
    onClick: () => void
}

export default function KpiInventarioCard({
    label,
    valor,
    tipo,
    icon,
    alerta = false,
    delay = 0,
    activo = false,
    onClick,
}: Props) {
    const valorAnimado = useCountUp(valor, { delay })

    const valorMostrado = tipo === "entero"
        ? fmtPuntos(valorAnimado)
        : fmtMonedaKpi(valorAnimado)

    // Valor exacto (con centavos) solo para accesibilidad; visualmente se
    // muestra en el modal al tocar la card.
    const valorExacto = tipo === "entero" ? fmtPuntos(valor) : fmtMoneda(valor)

    return (
        <div
            role="button"
            tabIndex={0}
            aria-label={`${label}: ${valorExacto}. Toca para ver el detalle`}
            className="card fade-up flex min-w-0 flex-col gap-2 md:flex-row md:items-center md:gap-3"
            onClick={onClick}
            onKeyDown={e => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    onClick()
                }
            }}
            style={{
                padding: "12px 14px",
                cursor: "pointer",
                transition: "all 0.15s",
                border: activo ? "2px solid var(--border-accent)" : "2px solid transparent",
                minWidth: 0,
            }}
            onMouseEnter={e => {
                e.currentTarget.style.transform = "translateY(-2px)"
                e.currentTarget.style.boxShadow = "0 4px 16px var(--primary-glow)"
            }}
            onMouseLeave={e => {
                e.currentTarget.style.transform = ""
                e.currentTarget.style.boxShadow = ""
            }}
        >
            <div
                className="h-9 w-9 md:h-10 md:w-10"
                style={{
                    background: "var(--gradient-1)",
                    borderRadius: 12,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                }}
            >
                <Icon name={icon as never} size={22} color="var(--primary-soft)" />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{
                    margin: 0,
                    fontSize: "0.65rem",
                    color: "var(--text-secondary)",
                    fontWeight: 600,
                    textTransform: "uppercase",
                    letterSpacing: 0.8,
                    lineHeight: 1.25,
                }}>
                    {label}
                </p>
                <p style={{
                    margin: "2px 0 0",
                    fontWeight: 800,
                    fontSize: "clamp(1rem, 4.4vw, 1.15rem)",
                    lineHeight: 1.1,
                    letterSpacing: "-0.02em",
                    fontVariantNumeric: "tabular-nums",
                    color: alerta ? "#b45309" : "var(--text-primary)",
                    whiteSpace: "nowrap",
                }}>
                    {valorMostrado}
                </p>
            </div>
        </div>
    )
}
