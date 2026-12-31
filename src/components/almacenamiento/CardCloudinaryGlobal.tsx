"use client"
// ==============================================================================
// src/components/almacenamiento/CardCloudinaryGlobal.tsx
// Tarjeta de consumo GLOBAL de Cloudinary (migración 113).
//
// Es account-level: suma TODOS los negocios y NO forma parte de la cuota del
// plan del tenant. Sólo se muestra al dueño/admin (la página la monta bajo esa
// condición y el backend lo exige con requiere_propietario_tenant). Cloudinary
// actualiza el usage una vez al día, así que el dato puede tener retraso.
// ==============================================================================

import Icon from "@/components/ui/Icon"
import { useCloudinaryUso } from "@/hooks/useAlmacenamiento"
import { fmtPeso } from "@/lib/api/almacenamiento"

function fmtNumero(n: number): string {
    return Math.round(Number(n) || 0).toLocaleString("es-MX")
}

function fmtCreditos(n: number): string {
    return (Number(n) || 0).toLocaleString("es-MX", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 3,
    })
}

function colorCreditos(pct: number): string {
    if (pct >= 95) return "#e53935"
    if (pct >= 80) return "#fb8c00"
    return "var(--text-accent)"
}

function fmtFecha(valor?: string | null): string {
    if (!valor) return ""
    const fecha = new Date(valor.length <= 10 ? `${valor}T12:00:00` : valor)
    if (Number.isNaN(fecha.getTime())) return valor
    return fecha.toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" })
}

function fmtFechaHora(valor?: string | null): string {
    if (!valor) return ""
    const fecha = new Date(valor)
    if (Number.isNaN(fecha.getTime())) return valor
    return fecha.toLocaleString("es-MX", {
        day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
    })
}

type NombreIcono = Parameters<typeof Icon>[0]["name"]

function Metrica({
    icono, nombre, valor, detalle,
}: {
    icono: NombreIcono
    nombre: string
    valor: string
    detalle: string
}) {
    return (
        <div style={{
            padding: "11px 12px", borderRadius: 12,
            background: "var(--surface-sunken)",
            border: "1px solid var(--border-subtle)",
            minWidth: 0,
        }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                <Icon name={icono} size={15} color="var(--text-accent)" />
                <span style={{ fontSize: "0.66rem", fontWeight: 800, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.4 }}>
                    {nombre}
                </span>
            </div>
            <div style={{ fontSize: "1.05rem", fontWeight: 800, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                {valor}
            </div>
            <div style={{ fontSize: "0.65rem", color: "var(--text-secondary)", marginTop: 2 }}>
                {detalle}
            </div>
        </div>
    )
}

export default function CardCloudinaryGlobal() {
    const { data, isPending, isError } = useCloudinaryUso()

    // Cargando/error/sin snapshot: no estorba en la página.
    if (isPending || isError || !data || !data.disponible) return null

    const pct = Math.max(0, Math.min(100, Number(data.credits_porcentaje) || 0))
    const color = colorCreditos(pct)
    const corte = fmtFecha(data.ultimo_reporte)
    const actualizado = fmtFechaHora(data.actualizado_en)

    return (
        <div className="card fade-up" style={{ padding: "22px 24px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 8, flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <Icon name="Cloud" size={22} color="var(--text-accent)" />
                    <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800, color: "var(--text-primary)" }}>
                        Uso global de Cloudinary
                    </h2>
                </div>
                {data.plan && (
                    <span style={{
                        fontSize: "0.68rem", fontWeight: 800, color: "var(--text-accent)",
                        background: "var(--surface-sunken)", border: "1px solid var(--border-subtle)",
                        padding: "4px 9px", borderRadius: 999,
                    }}>
                        Plan {data.plan}
                    </span>
                )}
            </div>

            <p style={{ fontSize: "0.78rem", color: "var(--text-secondary)", margin: "0 0 14px", lineHeight: 1.5 }}>
                Consumo de <strong>toda la cuenta de Cloudinary</strong> (todos los negocios), no solo
                de tu plan. Es informativo: no cambia tu cuota ni bloquea tus subidas. Cloudinary
                actualiza el uso una vez al día, así que el dato puede tener retraso.
            </p>

            {/* Créditos del periodo (el límite real del plan) */}
            <div style={{ marginBottom: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, marginBottom: 5 }}>
                    <span style={{ fontSize: "0.72rem", fontWeight: 800, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.4 }}>
                        Créditos del periodo
                    </span>
                    <span style={{ fontSize: "0.8rem", fontWeight: 800, color: pct >= 80 ? color : "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                        {fmtCreditos(Number(data.credits_usados) || 0)} / {fmtCreditos(Number(data.credits_limite) || 0)}
                        <span style={{ color, marginLeft: 6 }}>({pct.toFixed(1)}%)</span>
                    </span>
                </div>
                <div style={{ height: 9, borderRadius: 5, background: "var(--border-subtle)", overflow: "hidden" }}>
                    <div style={{
                        width: `${pct}%`, height: "100%", borderRadius: 5,
                        background: color, transition: "width 0.4s ease",
                    }} />
                </div>
            </div>

            {/* Métricas facturables principales */}
            <div style={{
                display: "grid", gap: 10,
                gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
            }}>
                <Metrica
                    icono="HardDrive"
                    nombre="Almacenamiento"
                    valor={fmtPeso(Number(data.storage_bytes) || 0)}
                    detalle={`${fmtCreditos(Number(data.storage_credits) || 0)} créditos · ${fmtNumero(Number(data.resources) || 0)} originales`}
                />
                <Metrica
                    icono="Globe"
                    nombre="Tráfico (bandwidth)"
                    valor={fmtPeso(Number(data.bandwidth_bytes) || 0)}
                    detalle={`${fmtCreditos(Number(data.bandwidth_credits) || 0)} créditos entregados`}
                />
                <Metrica
                    icono="Zap"
                    nombre="Transformaciones"
                    valor={fmtNumero(Number(data.transformations) || 0)}
                    detalle={`${fmtCreditos(Number(data.transformations_credits) || 0)} créditos · ${fmtNumero(Number(data.derived_resources) || 0)} derivados`}
                />
            </div>

            <div style={{
                marginTop: 14, display: "flex", alignItems: "center", justifyContent: "space-between",
                gap: 10, flexWrap: "wrap",
                padding: "9px 12px", borderRadius: 10,
                background: "var(--surface-sunken)", border: "1px solid var(--border-subtle)",
            }}>
                <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                    <Icon name="Info" size={15} color="var(--text-secondary)" />
                    <span style={{ fontSize: "0.7rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                        {fmtNumero(Number(data.requests) || 0)} solicitudes
                        {corte ? ` · último corte de Cloudinary: ${corte}` : ""}
                    </span>
                </div>
                {actualizado && (
                    <span style={{ fontSize: "0.66rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                        Caché actualizada {actualizado}
                    </span>
                )}
            </div>

            {data.desactualizado && (
                <p style={{ margin: "10px 0 0", fontSize: "0.7rem", fontWeight: 700, color: "#b26a00" }}>
                    No se pudo consultar Cloudinary ahora mismo; se muestra el último dato guardado
                    {data.error ? ` (${data.error})` : ""}.
                </p>
            )}
        </div>
    )
}
