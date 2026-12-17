"use client"
// ==============================================================================
// src/components/ui/TrafficMeter.tsx
// Medidor de tráfico (migración 093): muestra el consumo de la API autenticada,
// el conector MCP y el catálogo público con sus límites uniformes de minuto y
// día. Los contadores son durables del servidor (no del plan).
//
//   modo "completo" → sidebar desktop: minuto y día con barras y números.
//   modo "alerta"   → sólo aparece al cruzar 80% o exceder el límite
//                     (aviso flotante sobre StorageMeter en móvil).
//
// Informativo: si el backend falla, aún carga o no está disponible (Modo
// Local), no se dibuja nada.
// ==============================================================================

import Link from "next/link"
import { useTrafico } from "@/hooks/useTrafico"

function fmtNumero(n: number): string {
    return Math.round(n || 0).toLocaleString("es-MX")
}

function fmtEntero(n: number): string {
    return Math.round(n || 0).toLocaleString("es-MX")
}

function colorPorPorcentaje(pct: number, excedido: boolean): string {
    if (excedido || pct >= 95) return "#e53935"
    if (pct >= 80) return "#fb8c00"
    return "var(--primary-mid)"
}

function etiquetaEstado(pct: number, excedido: boolean): string {
    if (excedido) return "Límite alcanzado"
    if (pct >= 95) return "Tráfico al límite"
    if (pct >= 80) return "Tráfico alto"
    return "Tráfico normal"
}

export default function TrafficMeter({ modo = "completo" }: { modo?: "completo" | "alerta" }) {
    const { data, isError, isPending } = useTrafico()

    // Sin dato útil no se dibuja nada (misma política que StorageMeter).
    if (isError || isPending || !data || !data.disponible) return null

    const { totales } = data
    const pctMinuto = Math.max(0, totales.minuto_porcentaje || 0)
    const pctDia = Math.max(0, totales.dia_porcentaje || 0)
    const pctMax = Math.max(pctMinuto, pctDia)
    const excedido = Boolean(totales.minuto_excedido || totales.dia_excedido)
    const color = colorPorPorcentaje(pctMax, excedido)
    const etiqueta = etiquetaEstado(pctMax, excedido)

    if (modo === "alerta") {
        // Solo se alerta al cruzar el 80% o al exceder (el backend ya corta con
        // 429; este aviso es para que el dueño lo vea antes de quedarse sin POS).
        if (pctMax < 80 && !excedido) return null
        const detalleMinuto = `${fmtNumero(totales.minuto_actual)}/${fmtNumero(totales.minuto_limite)} por min`
        const detalleDia = `${fmtNumero(totales.dia_actual)}/${fmtNumero(totales.dia_limite)} hoy`
        return (
            <Link href="/personalizacion" style={{
                position: "fixed",
                bottom: "calc(128px + env(safe-area-inset-bottom, 0px))",
                left: 12,
                right: 12,
                zIndex: 190,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                padding: "8px 12px",
                borderRadius: 12,
                background: excedido ? "#fdecea" : "#fff3e0",
                border: `1px solid ${color}`,
                textDecoration: "none",
                boxShadow: "0 4px 14px rgba(0,0,0,0.12)",
            }}>
                <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#3c2c1e", lineHeight: 1.3 }}>
                    {etiqueta}: {detalleMinuto} · {detalleDia}
                </span>
                <span style={{ fontSize: "0.7rem", fontWeight: 800, color, whiteSpace: "nowrap" }}>
                    Ver →
                </span>
            </Link>
        )
    }

    return (
        <div
            title={`Tráfico: ${fmtEntero(totales.minuto_actual)} de ${fmtEntero(totales.minuto_limite)} por minuto · ${fmtEntero(totales.dia_actual)} de ${fmtEntero(totales.dia_limite)} hoy`}
            style={{ padding: "0 16px", marginBottom: 14 }}
        >
            <div style={{
                display: "flex", justifyContent: "space-between", alignItems: "center",
                fontSize: "0.62rem", fontWeight: 700,
                color: "var(--layout-muted, var(--primary-light))",
                marginBottom: 4, letterSpacing: 0.3,
            }}>
                <span>{etiqueta}</span>
                <span>Tráfico</span>
            </div>

            {/* Minuto */}
            <div style={{ marginBottom: 7 }}>
                <div style={{
                    display: "flex", justifyContent: "space-between",
                    fontSize: "0.62rem", fontWeight: 600,
                    color: "var(--layout-muted, var(--primary-light))", marginBottom: 2,
                }}>
                    <span>Minuto</span>
                    <span>{fmtNumero(totales.minuto_actual)} / {fmtNumero(totales.minuto_limite)}</span>
                </div>
                <div style={{ height: 5, borderRadius: 3, background: "var(--primary-soft, rgba(0,0,0,0.08))", overflow: "hidden" }}>
                    <div style={{
                        width: `${Math.min(100, pctMinuto)}%`, height: "100%", borderRadius: 3,
                        background: colorPorPorcentaje(pctMinuto, totales.minuto_excedido),
                        transition: "width 0.4s ease",
                    }} />
                </div>
            </div>

            {/* Día */}
            <div>
                <div style={{
                    display: "flex", justifyContent: "space-between",
                    fontSize: "0.62rem", fontWeight: 600,
                    color: "var(--layout-muted, var(--primary-light))", marginBottom: 2,
                }}>
                    <span>Hoy</span>
                    <span>{fmtNumero(totales.dia_actual)} / {fmtNumero(totales.dia_limite)}</span>
                </div>
                <div style={{ height: 5, borderRadius: 3, background: "var(--primary-soft, rgba(0,0,0,0.08))", overflow: "hidden" }}>
                    <div style={{
                        width: `${Math.min(100, pctDia)}%`, height: "100%", borderRadius: 3,
                        background: colorPorPorcentaje(pctDia, totales.dia_excedido),
                        transition: "width 0.4s ease",
                    }} />
                </div>
            </div>
        </div>
    )
}
