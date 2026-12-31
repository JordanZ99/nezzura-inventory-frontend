"use client"
// ==============================================================================
// src/components/personalizacion/CardTrafico.tsx
// Tarjeta de "Tráfico del negocio" (migración 093): desglose por bucket
// (Almacenamiento, junto al uso de espacio) con ventana de minuto y
// de día UTC. Los límites son uniformes para todos los planes y cada bucket
// es independiente: un pico de visitantes/bots en el catálogo no consume el
// cupo del POS ni del agente.
//
// Sólo se muestra en la nube y con datos disponibles; si falla o está
// cargando no estorba.
// ==============================================================================

import Icon from "@/components/ui/Icon"
import { useTrafico } from "@/hooks/useTrafico"
import { useNombreCatalogo } from "@/hooks/useNombreCatalogo"
import type { BloqueTrafico, BucketTrafico } from "@/types"

const BUCKETS: { clave: BucketTrafico; nombre: string; descripcion: string; icono: string }[] = [
    {
        clave: "api",
        nombre: "API del gestor",
        descripcion: "Cada petición autenticada del POS y pantallas del negocio.",
        icono: "Smartphone",
    },
    {
        clave: "mcp",
        nombre: "Conector MCP (agente IA)",
        descripcion: "Llamadas del agente; además conserva su cuota diaria y ráfaga por clave.",
        icono: "Bot",
    },
    {
        clave: "catalogo",
        nombre: "Catálogo público",
        descripcion: "Visitas a tu catálogo en línea; aislado del POS y del agente.",
        icono: "Globe",
    },
]

function fmtNumero(n: number): string {
    return Math.round(n || 0).toLocaleString("es-MX")
}

function colorEstado(pct: number, excedido: boolean): string {
    if (excedido || pct >= 95) return "#e53935"
    if (pct >= 80) return "#fb8c00"
    return "var(--text-accent)"
}

function etiquetaEstado(pct: number, excedido: boolean): string {
    if (excedido) return "Límite alcanzado"
    if (pct >= 95) return "Al límite"
    if (pct >= 80) return "Cerca del límite"
    return "Normal"
}

function FilaConsumo({
    etiqueta, actual, limite, porcentaje, excedido,
}: {
    etiqueta: string
    actual: number
    limite: number
    porcentaje: number
    excedido: boolean
}) {
    const pct = Math.max(0, Math.min(100, porcentaje || 0))
    const color = colorEstado(porcentaje || 0, excedido)
    return (
        <div style={{ flex: 1, minWidth: 140 }}>
            <div style={{
                display: "flex", justifyContent: "space-between", alignItems: "baseline",
                gap: 8, marginBottom: 4,
            }}>
                <span style={{ fontSize: "0.68rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.4 }}>
                    {etiqueta}
                </span>
                <span style={{ fontSize: "0.72rem", fontWeight: 800, color: excedido ? "#b71c1c" : "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                    {fmtNumero(actual)} / {fmtNumero(limite)}
                </span>
            </div>
            <div style={{ height: 6, borderRadius: 3, background: "var(--border-subtle)", overflow: "hidden" }}>
                <div style={{
                    width: `${pct}%`, height: "100%", borderRadius: 3,
                    background: color, transition: "width 0.4s ease",
                }} />
            </div>
            <p style={{ margin: "3px 0 0", fontSize: "0.65rem", fontWeight: 700, color: color }}>
                {etiquetaEstado(porcentaje || 0, excedido)} · {Math.round(porcentaje || 0)}%
            </p>
        </div>
    )
}

function BucketCard({ bucket, def }: { bucket: BloqueTrafico; def: typeof BUCKETS[number] }) {
    const pctMax = Math.max(bucket.minuto_porcentaje || 0, bucket.dia_porcentaje || 0)
    const excedido = bucket.minuto_excedido || bucket.dia_excedido
    const alerta = excedido || pctMax >= 80
    return (
        <div style={{
            padding: "12px 14px", borderRadius: 12,
            background: "var(--surface-sunken)",
            border: `1px solid ${excedido ? "#e53935" : alerta ? "#fb8c00" : "var(--border-default)"}`,
            display: "flex", flexDirection: "column", gap: 10,
        }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                <Icon name={def.icono as any} size={17} color={alerta ? (excedido ? "#e53935" : "#fb8c00") : "var(--text-accent)"} />
                <div style={{ minWidth: 0 }}>
                    <p style={{ margin: 0, fontSize: "0.82rem", fontWeight: 800, color: "var(--text-primary)" }}>
                        {def.nombre}
                    </p>
                    <p style={{ margin: "1px 0 0", fontSize: "0.68rem", color: "var(--text-secondary)", lineHeight: 1.35 }}>
                        {def.descripcion}
                    </p>
                </div>
            </div>
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
                <FilaConsumo
                    etiqueta="Minuto"
                    actual={bucket.minuto_actual}
                    limite={bucket.minuto_limite}
                    porcentaje={bucket.minuto_porcentaje}
                    excedido={bucket.minuto_excedido}
                />
                <FilaConsumo
                    etiqueta="Día (UTC)"
                    actual={bucket.dia_actual}
                    limite={bucket.dia_limite}
                    porcentaje={bucket.dia_porcentaje}
                    excedido={bucket.dia_excedido}
                />
            </div>
        </div>
    )
}

export default function CardTrafico() {
    const { data, isError, isPending } = useTrafico()
    const { Nombre, nombreMin } = useNombreCatalogo()

    if (isError || isPending || !data || !data.disponible) return null

    const generado = (() => {
        try {
            return new Date(data.generado_en).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
        } catch {
            return ""
        }
    })()

    return (
        <div className="card fade-up" style={{ padding: "24px 28px", flex: "1 1 420px", maxWidth: 720 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <Icon name="Activity" size={22} color="var(--text-accent)" />
                <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>Tráfico del negocio</h2>
            </div>
            <p style={{ fontSize: "0.8rem", color: "var(--text-secondary)", margin: "0 0 16px", lineHeight: 1.5 }}>
                Límites uniformes para todos los negocios, sin importar el plan. Son tres cupos
                independientes: un pico de visitantes o bots en tu {nombreMin} público nunca te deja
                sin POS ni afecta al agente. Las ventanas se cuentan en UTC (minuto y día).
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {BUCKETS.map(def => (
                    <BucketCard
                        key={def.clave}
                        bucket={data.buckets[def.clave]}
                        def={def.clave === "catalogo"
                            ? { ...def, nombre: `${Nombre} público`, descripcion: `Visitas a tu ${nombreMin} en línea; aislado del POS y del agente.` }
                            : def}
                    />
                ))}
            </div>

            <div style={{
                marginTop: 14, display: "flex", alignItems: "center", justifyContent: "space-between",
                gap: 10, flexWrap: "wrap",
                padding: "9px 12px", borderRadius: 10,
                background: "var(--surface-sunken)", border: "1px solid var(--border-subtle)",
            }}>
                <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                    <Icon name="Info" size={15} color="var(--text-secondary)" />
                    <span style={{ fontSize: "0.72rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                        Total del minuto: {fmtNumero(data.totales.minuto_actual)}/{fmtNumero(data.totales.minuto_limite)}
                        {" · "}hoy: {fmtNumero(data.totales.dia_actual)}/{fmtNumero(data.totales.dia_limite)}
                    </span>
                </div>
                {generado && (
                    <span style={{ fontSize: "0.68rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                        Actualizado {generado}
                    </span>
                )}
            </div>

            <p style={{ margin: "10px 0 0", fontSize: "0.68rem", color: "var(--text-secondary)", fontWeight: 600, lineHeight: 1.45 }}>
                Al alcanzar un límite el servidor responde <strong>429</strong> con <strong>Retry-After</strong>.
                Si tu contador falla, el servidor deja pasar la solicitud (fail-open) para no tumbar la caja.
            </p>
        </div>
    )
}
