"use client"
// ==============================================================================
// src/components/estadisticas/PeriodoBar.tsx
// Selector de período contable compartido por Resumen, Ventas, Gastos y CRM.
//  - Escritorio: 4 presets visibles + toggle "Personalizado" que despliega
//    fechas Desde/Hasta con validación (Desde ≤ Hasta) y "Todo el histórico".
//  - Móvil: el período es un disparador compacto que muestra el rango activo
//    y abre una hoja inferior (Modal sheet) con los presets, el rango
//    personalizado y "Todo el histórico". Así no compite con las pestañas ni
//    gasta 150 px antes del primer dato.
//  - La etiqueta muestra el rango concreto ("1 – 22 dic 2026") y avisa
//    "Actualizando…" mientras recargan datos.
// ==============================================================================

import { useState, type Dispatch, type SetStateAction } from "react"
import type { DateRangePickerValue } from "@tremor/react"
import Icon from "@/components/ui/Icon"
import { Modal } from "@/components/ui/Modal"
import type { PresetPeriodo } from "@/hooks/useEstadisticasUI"

interface Props {
    preset: PresetPeriodo
    setPreset: (p: PresetPeriodo) => void
    dates: DateRangePickerValue
    setDates: Dispatch<SetStateAction<DateRangePickerValue>>
    cargando?: boolean
}

const PRESETS: { value: PresetPeriodo; label: string }[] = [
    { value: "mtd", label: "Este mes" },
    { value: "mes-anterior", label: "Mes anterior" },
    { value: "ultimos-30", label: "30 días" },
    { value: "ytd", label: "Este año" },
]

const ETIQUETAS_FALLBACK: Record<PresetPeriodo, string> = {
    mtd: "Este mes",
    "mes-anterior": "Mes anterior",
    "ultimos-30": "Últimos 30 días",
    ytd: "Este año",
    todo: "Todo el histórico",
    custom: "Personalizado",
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]

/** Date local → "YYYY-MM-DD" para <input type="date"> (sin desfase UTC). */
function fechaInput(d?: Date): string {
    if (!d) return ""
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, "0")
    const dia = String(d.getDate()).padStart(2, "0")
    return `${y}-${m}-${dia}`
}

/** "YYYY-MM-DD" → Date local a mediodía (evita corrimientos de zona). */
function parseFechaInput(valor: string): Date | undefined {
    if (!valor) return undefined
    const [y, m, d] = valor.split("-").map(Number)
    if (!y || !m || !d) return undefined
    return new Date(y, m - 1, d)
}

function corta(d: Date): string {
    return `${d.getDate()} ${MESES[d.getMonth()]}`
}

/** Rango real que representa cada preset (para etiqueta y borrador del picker). */
function rangoDePreset(preset: PresetPeriodo, dates: DateRangePickerValue): { desde?: Date; hasta?: Date } {
    const hoy = new Date()
    if (preset === "mtd") return { desde: new Date(hoy.getFullYear(), hoy.getMonth(), 1), hasta: hoy }
    if (preset === "ytd") return { desde: new Date(hoy.getFullYear(), 0, 1), hasta: hoy }
    if (preset === "ultimos-30") return { desde: dates.from, hasta: dates.to ?? hoy }
    if (preset === "mes-anterior") return { desde: dates.from, hasta: dates.to }
    return { desde: dates.from, hasta: dates.to }
}

function etiquetaRango(preset: PresetPeriodo, dates: DateRangePickerValue): string {
    if (preset === "todo") return ETIQUETAS_FALLBACK.todo
    const { desde, hasta } = rangoDePreset(preset, dates)
    if (!desde) return ETIQUETAS_FALLBACK[preset]
    if (!hasta) return `Desde el ${corta(desde)} ${desde.getFullYear()}`
    const mismoAnio = desde.getFullYear() === hasta.getFullYear()
    return mismoAnio
        ? `${corta(desde)} – ${corta(hasta)} ${hasta.getFullYear()}`
        : `${corta(desde)} ${desde.getFullYear()} – ${corta(hasta)} ${hasta.getFullYear()}`
}

export default function PeriodoBar({ preset, setPreset, dates, setDates, cargando }: Props) {
    // Panel desplegable de escritorio y hoja inferior de móvil comparten
    // los borradores de fechas para validar igual en ambos.
    const [abierto, setAbierto] = useState(false)
    const [hojaAbierta, setHojaAbierta] = useState(false)
    const [desdeDraft, setDesdeDraft] = useState("")
    const [hastaDraft, setHastaDraft] = useState("")

    const rangoInvertido = Boolean(desdeDraft && hastaDraft && desdeDraft > hastaDraft)
    const faltaFecha = !desdeDraft || !hastaDraft
    const esPersonalizado = preset === "custom" || preset === "todo"

    function precargarBorradores() {
        const r = rangoDePreset(preset, dates)
        setDesdeDraft(fechaInput(r.desde))
        setHastaDraft(fechaInput(r.hasta))
    }

    function alternarPersonalizado() {
        if (!abierto) precargarBorradores()
        setAbierto(v => !v)
    }

    function abrirHoja() {
        precargarBorradores()
        setHojaAbierta(true)
    }

    function elegirPreset(p: PresetPeriodo) {
        setPreset(p)
        setAbierto(false)
    }

    function aplicarRango() {
        const desde = parseFechaInput(desdeDraft)
        const hasta = parseFechaInput(hastaDraft)
        if (!desde || !hasta || rangoInvertido) return
        setDates({ from: desde, to: hasta })
        setPreset("custom")
        setAbierto(false)
    }

    function aplicarTodo() {
        setPreset("todo")
        setAbierto(false)
    }

    function cerrarHoja() {
        setHojaAbierta(false)
    }

    /** Presets + toggle "Personalizado" (versión escritorio). */
    const presetsEscritorio = (
        <div className="est-periodo-presets" role="group" aria-label="Período contable">
            {PRESETS.map(p => (
                <button
                    key={p.value}
                    type="button"
                    className="est-preset"
                    aria-pressed={preset === p.value}
                    onClick={() => elegirPreset(p.value)}
                >
                    {p.label}
                </button>
            ))}
            <button
                type="button"
                className="est-preset est-preset-custom"
                aria-pressed={esPersonalizado}
                aria-expanded={abierto}
                aria-controls="est-periodo-personalizado"
                onClick={alternarPersonalizado}
            >
                <Icon name="Calendar" size={14} />
                Personalizado
            </button>
        </div>
    )

    const camposPersonalizados = (
        <>
            <div className="est-hoja-fechas">
                <label>
                    <span>Desde</span>
                    <input
                        type="date"
                        className="input-primary"
                        value={desdeDraft}
                        max={hastaDraft || undefined}
                        onChange={e => setDesdeDraft(e.target.value)}
                    />
                </label>
                <label>
                    <span>Hasta</span>
                    <input
                        type="date"
                        className="input-primary"
                        value={hastaDraft}
                        min={desdeDraft || undefined}
                        onChange={e => setHastaDraft(e.target.value)}
                    />
                </label>
            </div>
            {rangoInvertido && (
                <p role="alert" style={{ margin: 0, fontSize: "0.78rem", fontWeight: 600, color: "var(--status-error-text)" }}>
                    La fecha «Desde» no puede ser posterior a «Hasta».
                </p>
            )}
        </>
    )

    return (
        <>
            {/* ── Escritorio (≥768 px): barra de presets ── */}
            <div className="est-periodo est-periodo--escritorio">
                {presetsEscritorio}

                <div className="est-periodo-meta">
                    {cargando && (
                        <span className="est-refrescando" role="status">Actualizando…</span>
                    )}
                    <span className="est-periodo-label">
                        <Icon name="Calendar" size={14} color="var(--text-secondary)" />
                        {etiquetaRango(preset, dates)}
                    </span>
                </div>

                {abierto && (
                    <div id="est-periodo-personalizado" className="est-periodo-custom">
                        {camposPersonalizados}
                        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                            <button
                                type="button"
                                className="btn-primary"
                                onClick={aplicarRango}
                                disabled={faltaFecha || rangoInvertido}
                                style={{ fontSize: "0.8rem", padding: "8px 14px" }}
                            >
                                Aplicar rango
                            </button>
                            <button
                                type="button"
                                className="btn-ghost"
                                onClick={aplicarTodo}
                                aria-pressed={preset === "todo"}
                                style={{ fontSize: "0.8rem", padding: "8px 14px" }}
                            >
                                Todo el histórico
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* ── Móvil (<768 px): disparador compacto → hoja inferior ── */}
            <button
                type="button"
                className="est-periodo-trigger"
                onClick={abrirHoja}
                aria-haspopup="dialog"
                aria-expanded={hojaAbierta}
            >
                <span className="est-periodo-trigger-icono">
                    <Icon name="Calendar" size={18} color="var(--text-accent)" />
                </span>
                <span className="est-periodo-trigger-texto">
                    <span className="est-periodo-trigger-label">Período</span>
                    <strong className="est-periodo-trigger-valor">{etiquetaRango(preset, dates)}</strong>
                </span>
                {cargando && (
                    <>
                        <span className="est-spinner" aria-hidden="true" />
                        <span className="sr-only">Actualizando…</span>
                    </>
                )}
                <Icon name="ChevronDown" size={18} color="var(--text-secondary)" />
            </button>

            {hojaAbierta && (
                <Modal
                    open
                    onClose={cerrarHoja}
                    labelledBy="est-periodo-hoja-titulo"
                    sheet
                    maxWidth={460}
                >
                    <div className="ui-modal-head">
                        <h2 id="est-periodo-hoja-titulo" style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
                            <Icon name="Calendar" size={18} color="var(--text-accent)" /> Elegir período
                        </h2>
                        <button type="button" className="ui-modal-close" onClick={cerrarHoja} aria-label="Cerrar">
                            <Icon name="X" size={18} />
                        </button>
                    </div>
                    <div className="ui-modal-body est-hoja-periodo">
                        <div className="est-hoja-presets" role="group" aria-label="Períodos rápidos">
                            {PRESETS.map(p => (
                                <button
                                    key={p.value}
                                    type="button"
                                    className="est-hoja-preset"
                                    aria-pressed={preset === p.value}
                                    onClick={() => { setPreset(p.value); setAbierto(false); cerrarHoja() }}
                                >
                                    {p.label}
                                </button>
                            ))}
                            <button
                                type="button"
                                className="est-hoja-preset est-hoja-preset--ancho"
                                aria-pressed={preset === "todo"}
                                onClick={() => { setPreset("todo"); setAbierto(false); cerrarHoja() }}
                            >
                                Todo el histórico
                            </button>
                        </div>
                        <div className="est-hoja-custom">
                            <p className="est-hoja-sub">Rango personalizado</p>
                            {camposPersonalizados}
                            <button
                                type="button"
                                className="btn-primary est-hoja-aplicar"
                                disabled={faltaFecha || rangoInvertido}
                                onClick={() => { aplicarRango(); cerrarHoja() }}
                            >
                                Aplicar rango
                            </button>
                        </div>
                    </div>
                </Modal>
            )}
        </>
    )
}
