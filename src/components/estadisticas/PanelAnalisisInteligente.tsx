"use client"
// ==============================================================================
// src/components/estadisticas/PanelAnalisisInteligente.tsx
// Hallazgos del Análisis Inteligente: máximo 3 tarjetas visibles, ordenadas
// por severidad (urgente → revisar → información), cada una con título,
// recomendación y acción. El resto se abre bajo demanda para evitar un muro
// de texto. La letra pequeña técnica (rango, zona, privacidad) vive en el ⓘ.
// ==============================================================================

import { useState, type ComponentProps } from "react"
import Link from "next/link"
import Icon from "@/components/ui/Icon"
import type { AnalisisInteligente as Analisis, Hallazgo, Severidad } from "@/types"
import InfoTip from "./InfoTip"

type IconoNombre = ComponentProps<typeof Icon>["name"]

/** Cuántos hallazgos se ven sin pedirle más al usuario. */
const VISIBLES_POR_DEFECTO = 3

const ORDEN_SEVERIDAD: Record<Severidad, number> = { rojo: 0, amarillo: 1, verde: 2 }

const TONO: Record<Severidad, {
    etiqueta: string
    barra: string
    fondo: string
    texto: string
    icono: IconoNombre
}> = {
    rojo: {
        etiqueta: "Urgente",
        barra: "var(--error-main)",
        fondo: "var(--error-bg)",
        texto: "var(--error-text)",
        icono: "TriangleAlert",
    },
    amarillo: {
        etiqueta: "Para revisar",
        barra: "var(--warning-main)",
        fondo: "var(--warning-bg)",
        texto: "var(--warning-text)",
        icono: "CircleAlert",
    },
    verde: {
        etiqueta: "Información",
        barra: "var(--success-main)",
        fondo: "var(--success-bg)",
        texto: "var(--success-text)",
        icono: "CircleCheck",
    },
}

function TarjetaHallazgo({ h }: { h: Hallazgo }) {
    const t = TONO[h.severidad] ?? TONO.verde
    return (
        <article style={{
            display: "flex", gap: 12, padding: "12px 14px", borderRadius: 12,
            background: t.fondo,
            border: `1px solid color-mix(in srgb, ${t.barra} 30%, transparent)`,
        }}>
            <Icon name={t.icono} size={19} color={t.barra} />
            <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span style={{ fontSize: "0.75rem", fontWeight: 800, color: t.texto, textTransform: "uppercase", letterSpacing: 0.4 }}>
                        {t.etiqueta}
                    </span>
                    {h.ventana && (
                        <span
                            title="Sobre qué días se calculó este hallazgo"
                            style={{
                                fontSize: "0.75rem", fontWeight: 700, color: "var(--text-muted)",
                                background: "color-mix(in srgb, var(--bg-card) 75%, transparent)",
                                padding: "1px 8px", borderRadius: 999, whiteSpace: "nowrap",
                            }}
                        >
                            {h.ventana}
                        </span>
                    )}
                </div>
                <p style={{ margin: "4px 0 0", fontWeight: 800, fontSize: "0.9rem", color: "var(--text-main)" }}>
                    {h.titulo}
                </p>
                <p style={{ margin: "3px 0 0", fontSize: "0.82rem", color: "var(--text-muted)", lineHeight: 1.5 }}>
                    {h.detalle}
                </p>
                <p style={{ margin: "5px 0 0", fontSize: "0.82rem", fontWeight: 600, color: "var(--text-main)", lineHeight: 1.5 }}>
                    → {h.recomendacion}
                </p>
                {h.accion && (
                    <Link
                        href={h.accion.href}
                        style={{
                            display: "inline-flex", alignItems: "center", gap: 6, marginTop: 9,
                            padding: "6px 12px", borderRadius: 9, fontSize: "0.78rem", fontWeight: 800,
                            background: "var(--bg-card)", color: "var(--text-main)",
                            border: "1px solid var(--border-primary)", textDecoration: "none",
                        }}
                    >
                        <Icon name="ArrowRight" size={14} color="var(--text-muted)" />
                        {h.accion.texto}
                    </Link>
                )}
            </div>
        </article>
    )
}

interface Props {
    datos: Analisis | null
    cargando: boolean
    error: string | null
    onCerrar: () => void
    onReintentar?: () => void
}

export default function PanelAnalisisInteligente({ datos, cargando, error, onCerrar, onReintentar }: Props) {
    const [verTodos, setVerTodos] = useState(false)

    if (cargando) {
        return (
            <div className="card fade-up" style={{ padding: "18px 20px", display: "flex", alignItems: "center", gap: 12 }} role="status">
                <style>{`@keyframes anSpin { to { transform: rotate(360deg) } }`}</style>
                <div style={{
                    width: 14, height: 14, borderRadius: "50%", border: "2px solid var(--border-primary)",
                    borderTopColor: "var(--primary-mid)", animation: "anSpin 0.8s linear infinite",
                }} />
                <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--text-muted)" }}>Analizando tu negocio…</p>
            </div>
        )
    }

    if (error) {
        return (
            <div className="card fade-up" role="alert" style={{ padding: "16px 20px", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
                <Icon name="TriangleAlert" size={20} color="var(--error-main)" />
                <div style={{ flex: "1 1 220px", minWidth: 0 }}>
                    <p style={{ margin: 0, fontSize: "0.88rem", fontWeight: 700, color: "var(--text-main)" }}>
                        No pudimos generar el análisis de este período.
                    </p>
                    <p style={{ margin: "3px 0 0", fontSize: "0.78rem", color: "var(--text-muted)" }}>
                        Revisa tu conexión e inténtalo de nuevo; tus datos no se modificaron.
                    </p>
                </div>
                {onReintentar && (
                    <button
                        type="button"
                        className="btn-ghost"
                        onClick={onReintentar}
                        style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.8rem", padding: "7px 12px" }}
                    >
                        <Icon name="RefreshCw" size={14} /> Reintentar
                    </button>
                )}
            </div>
        )
    }

    if (!datos) return null

    const ordenados = [...datos.hallazgos].sort((a, b) => ORDEN_SEVERIDAD[a.severidad] - ORDEN_SEVERIDAD[b.severidad])
    const mostrados = verTodos ? ordenados : ordenados.slice(0, VISIBLES_POR_DEFECTO)
    const ocultos = ordenados.length - mostrados.length
    const urgentes = ordenados.filter(h => h.severidad === "rojo").length

    const detalleCalculo = `Ventas y gastos del ${datos.rango_analizado.desde} al ${datos.rango_analizado.hasta} (zona ${datos.zona_horaria}). Los hallazgos de inventario usan su propia ventana, indicada en cada tarjeta. Se calcula en tu servidor: tus datos no salen de aquí.`

    return (
        <div className="card fade-up" style={{ padding: "18px 20px" }}>
            {/* ── Header ── */}
            <div style={{ display: "flex", alignItems: "flex-start", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
                <Icon name="Sparkles" size={20} color="var(--primary-mid)" />
                <div style={{ flex: 1, minWidth: 200, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <h3 style={{ margin: 0, fontWeight: 800, fontSize: "0.98rem", color: "var(--text-main)" }}>
                        Análisis Inteligente
                    </h3>
                    {datos.cold_start ? (
                        <span style={{ fontSize: "0.75rem", fontWeight: 800, padding: "2px 9px", borderRadius: 999, background: "var(--bg-card2)", color: "var(--text-muted)" }}>
                            {datos.mensaje}
                        </span>
                    ) : ordenados.length === 0 ? (
                        <span style={{ fontSize: "0.75rem", fontWeight: 800, padding: "2px 9px", borderRadius: 999, background: "var(--success-bg)", color: "var(--success-text)" }}>
                            Todo en orden
                        </span>
                    ) : urgentes > 0 ? (
                        <span style={{ fontSize: "0.75rem", fontWeight: 800, padding: "2px 9px", borderRadius: 999, background: "var(--error-bg)", color: "var(--error-text)" }}>
                            {urgentes} urgente{urgentes > 1 ? "s" : ""}
                        </span>
                    ) : (
                        <span style={{ fontSize: "0.75rem", fontWeight: 800, padding: "2px 9px", borderRadius: 999, background: "var(--bg-card2)", color: "var(--text-muted)" }}>
                            {ordenados.length} hallazgo{ordenados.length > 1 ? "s" : ""}
                        </span>
                    )}
                    <InfoTip texto={detalleCalculo} etiqueta="Cómo se calcula" />
                </div>
                <button
                    type="button"
                    onClick={onCerrar}
                    aria-label="Cerrar análisis"
                    title="Cerrar análisis"
                    style={{
                        background: "transparent", border: "1px solid var(--border-primary)", borderRadius: 10,
                        padding: "6px 8px", cursor: "pointer", display: "flex", alignItems: "center",
                    }}
                >
                    <Icon name="X" size={16} color="var(--text-muted)" />
                </button>
            </div>

            {datos.cold_start ? (
                <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--text-muted)", lineHeight: 1.6 }}>
                    Con unas semanas más de ventas registradas, aquí verás qué producto se está agotando, qué dinero está
                    parado en el inventario y qué días conviene empujar.
                </p>
            ) : ordenados.length === 0 ? (
                <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", borderRadius: 12, background: "var(--success-bg)" }}>
                    <Icon name="CircleCheck" size={18} color="var(--success-main)" />
                    <p style={{ margin: 0, fontSize: "0.85rem", fontWeight: 600, color: "var(--success-text)" }}>
                        Nada urgente: tu rotación, márgenes y gastos están dentro de lo esperado para este período.
                    </p>
                </div>
            ) : (
                <>
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                        {mostrados.map(h => <TarjetaHallazgo key={`${h.tipo}-${h.titulo}`} h={h} />)}
                    </div>
                    {ordenados.length > VISIBLES_POR_DEFECTO && (
                        <button
                            type="button"
                            onClick={() => setVerTodos(v => !v)}
                            style={{
                                display: "inline-flex", alignItems: "center", gap: 8, marginTop: 12, padding: "8px 13px",
                                borderRadius: 10, border: "1px solid var(--border-primary)",
                                background: "var(--bg-card2)", color: "var(--text-main)",
                                fontSize: "0.78rem", fontWeight: 800, cursor: "pointer",
                            }}
                        >
                            <Icon name={verTodos ? "ChevronUp" : "ChevronDown"} size={15} color="var(--text-muted)" />
                            {verTodos ? "Ver solo los principales" : `Ver todos los hallazgos (${ordenados.length})`}
                        </button>
                    )}
                </>
            )}
        </div>
    )
}
