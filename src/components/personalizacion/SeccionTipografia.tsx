"use client"
// ==============================================================================
// src/components/personalizacion/SeccionTipografia.tsx
// Bloque "Tipografía" del editor de Diseño del catálogo (vive en Plantilla).
//
// Dos modos:
//   - Plantillas full-page (Editorial, Vitrina, Carta, Comic): catálogo único
//     de tipografías con nombre (Editorial, Vitrina, Carta, Comic + extras
//     par-*) utilizable en CUALQUIER plantilla. La propia de la plantilla
//     activa se marca como "Predeterminada de {plantilla}" y, al elegirla, se
//     guarda "plantilla" para que siga a la plantilla si se cambia de ella.
//   - Plantillas legadas y personalizados: selector histórico de fuente
//     display; los personalizados muestran la tipografía bloqueada.
// ==============================================================================

import { useEffect, useState } from "react"
import Icon from "@/components/ui/Icon"
import {
    CSS_GESTOR_FUENTES,
    CSS_GESTOR_TIPOGRAFIAS,
    FUENTE_PLANTILLA,
    FUENTES_CATALOGO,
    FUENTES_ORDEN,
    TIPOGRAFIAS_ORDEN,
    TIPOGRAFIAS_PRESET,
    esPlantillaConTipografia,
    normalizarPresetKey,
    normalizarTemplateComic,
    presetKeyDePlantilla,
    type FuentePar,
} from "@/lib/catalogo-fuentes"
import type { PropsSeccionConfig } from "./tipos"

function cargarCss(id: string, href: string | undefined) {
    if (!href || document.getElementById(id)) return
    const link = document.createElement("link")
    link.id = id
    link.rel = "stylesheet"
    link.href = href
    document.head.appendChild(link)
}

/** Muestra "Aa" en la display + una línea de muestra en la fuente de cuerpo. */
function MuestraTipo({ display, body }: { display: FuentePar; body: FuentePar }) {
    return (
        <span style={{ display: "inline-flex", alignItems: "baseline", gap: 10, flexShrink: 0 }}>
            <span
                aria-hidden="true"
                style={{
                    fontFamily: display.stack,
                    fontWeight: 700,
                    fontSize: "1.7rem",
                    lineHeight: 1,
                    color: "var(--text-accent)",
                }}
            >
                Aa
            </span>
            <span
                aria-hidden="true"
                style={{
                    fontFamily: body.stack,
                    fontSize: "0.8rem",
                    fontWeight: 600,
                    color: "var(--text-secondary)",
                    whiteSpace: "nowrap",
                }}
            >
                Café de origen
            </span>
        </span>
    )
}

const tarjetaBase: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 14,
    padding: "12px 14px",
    borderRadius: 12,
    width: "100%",
    textAlign: "left",
}

const estiloChevron = { marginLeft: "auto", display: "flex", alignItems: "center", gap: 6, flexShrink: 0 } as const

const insigniaPropia: React.CSSProperties = {
    display: "inline-block",
    marginLeft: 6,
    padding: "2px 7px",
    borderRadius: 999,
    background: "var(--primary-soft)",
    border: "1px solid var(--border-accent)",
    color: "var(--text-accent)",
    fontSize: "0.6rem",
    fontWeight: 800,
    letterSpacing: "0.02em",
    verticalAlign: "middle",
    whiteSpace: "nowrap",
}

export function SeccionTipografia({
    catalogoConfig,
    setCatalogoConfig,
    autoguardar,
    renderGuardado,
}: PropsSeccionConfig) {
    const [desglosada, setDesglosada] = useState(false)
    const plantilla = normalizarTemplateComic(catalogoConfig?.template || "grid-clasico")
    const esPersonalizado = plantilla === "personalizado"
    const esFullPage = esPlantillaConTipografia(plantilla)
    const propiaKey = esFullPage ? presetKeyDePlantilla(plantilla) : ""

    // Fuentes para previsualizar: todos los pares para full-page, las fuentes
    // legadas para el selector histórico. Se carga una sola vez por tipo.
    useEffect(() => {
        if (esPersonalizado) return
        if (esFullPage) cargarCss("css-tipografias-gestor", CSS_GESTOR_TIPOGRAFIAS)
        else cargarCss("css-fuentes-gestor", CSS_GESTOR_FUENTES)
    }, [esFullPage, esPersonalizado])

    const elegir = (valor: string) => {
        setCatalogoConfig(prev => prev ? { ...prev, fuente: valor } : null)
        autoguardar("fuente", { fuente: valor })
        setDesglosada(false)
    }

    // En full-page la clave activa es el preset elegido o, si no hay override
    // válido (vacío, 'plantilla' o clave legada), la propia de la plantilla.
    const clavePreset = esFullPage ? normalizarPresetKey(catalogoConfig?.fuente) : null
    const activaKey = clavePreset || propiaKey
    const activa = esFullPage ? TIPOGRAFIAS_PRESET[activaKey] : null
    const esPropia = esFullPage && activaKey === propiaKey

    return (
        <div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 10 }}>
                <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase" }}>
                    Tipografía
                </span>
                {renderGuardado("fuente")}
            </div>

            {esPersonalizado ? (
                <div style={{ ...tarjetaBase, border: "1px dashed var(--border-default)", background: "var(--surface-sunken)" }}>
                    <Icon name="Lock" size={18} color="var(--text-secondary)" />
                    <div style={{ minWidth: 0 }}>
                        <span style={{ display: "block", fontWeight: 700, fontSize: "0.82rem", color: "var(--text-primary)" }}>
                            Tipografía a medida
                        </span>
                        <p style={{ margin: "2px 0 0", fontSize: "0.72rem", color: "var(--text-secondary)", fontWeight: 500 }}>
                            El diseño personalizado define su propia tipografía; no se cambia desde aquí.
                        </p>
                    </div>
                </div>
            ) : esFullPage && activa ? (
                <>
                    <p style={{ fontSize: "0.72rem", color: "var(--text-secondary)", margin: "0 0 10px", fontWeight: 500 }}>
                        Cada plantilla trae su tipografía (Editorial, Vitrina, Carta y Comic) y puedes usar cualquiera en otra plantilla.
                        Los títulos y precios usan la display; descripciones y etiquetas, la de cuerpo.
                    </p>

                    {/* Tipografía activa */}
                    <button
                        type="button"
                        onClick={() => setDesglosada(v => !v)}
                        aria-expanded={desglosada}
                        style={{
                            ...tarjetaBase,
                            border: "2px solid var(--border-accent)",
                            background: "var(--primary-soft)",
                            cursor: "pointer",
                        }}
                    >
                        <MuestraTipo display={activa.display} body={activa.body} />
                        <span style={{ minWidth: 0, flex: 1 }}>
                            <span style={{ display: "block", fontSize: "0.86rem", fontWeight: 800, color: "var(--text-primary)" }}>
                                {activa.label}
                                {esPropia && <span style={insigniaPropia}>Predeterminada de {activa.label}</span>}
                            </span>
                            <span style={{ display: "block", fontSize: "0.71rem", fontWeight: 600, color: "var(--text-secondary)", lineHeight: 1.35 }}>
                                {activa.display.label} + {activa.body.label}
                            </span>
                            <span style={{ display: "block", fontSize: "0.68rem", fontWeight: 500, color: "var(--text-secondary)", marginTop: 2 }}>
                                {activa.desc}
                            </span>
                        </span>
                        <span style={estiloChevron}>
                            <Icon name="CircleCheck" size={18} color="var(--text-accent)" />
                            <Icon name={desglosada ? "ChevronUp" : "ChevronDown"} size={18} color="var(--text-secondary)" />
                        </span>
                    </button>

                    {desglosada && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 10 }}>
                            {TIPOGRAFIAS_ORDEN.filter(k => k !== activaKey).map(k => {
                                const p = TIPOGRAFIAS_PRESET[k]
                                const esPropiaDeLaPlantilla = k === propiaKey
                                return (
                                    <button
                                        key={k}
                                        type="button"
                                        onClick={() => elegir(esPropiaDeLaPlantilla ? FUENTE_PLANTILLA : k)}
                                        style={{
                                            ...tarjetaBase,
                                            border: "2px solid var(--border-default)",
                                            background: "var(--surface-sunken)",
                                            cursor: "pointer",
                                        }}
                                    >
                                        <MuestraTipo display={p.display} body={p.body} />
                                        <span style={{ minWidth: 0 }}>
                                            <span style={{ display: "block", fontSize: "0.84rem", fontWeight: 700, color: "var(--text-primary)" }}>
                                                {p.label}
                                                {esPropiaDeLaPlantilla && (
                                                    <span style={insigniaPropia}>Predeterminada de {p.label}</span>
                                                )}
                                            </span>
                                            <span style={{ display: "block", fontSize: "0.71rem", fontWeight: 600, color: "var(--text-secondary)" }}>
                                                {p.display.label} + {p.body.label}
                                            </span>
                                            <span style={{ display: "block", fontSize: "0.68rem", fontWeight: 500, color: "var(--text-secondary)", marginTop: 2 }}>
                                                {p.desc}
                                            </span>
                                        </span>
                                    </button>
                                )
                            })}
                        </div>
                    )}
                </>
            ) : (
                (() => {
                    // Plantillas legadas / shell: selector histórico de una fuente.
                    const claveActiva = catalogoConfig?.fuente && FUENTES_CATALOGO[catalogoConfig.fuente]
                        ? catalogoConfig.fuente
                        : "sistema"
                    const fActiva = FUENTES_CATALOGO[claveActiva] || FUENTES_CATALOGO.sistema
                    return (
                        <>
                            <p style={{ fontSize: "0.72rem", color: "var(--text-secondary)", margin: "0 0 10px", fontWeight: 500 }}>
                                Se aplica a nombres, precios y títulos del catálogo. Los textos informativos quedan en la fuente neutral.
                            </p>
                            <button
                                type="button"
                                onClick={() => setDesglosada(v => !v)}
                                aria-expanded={desglosada}
                                style={{
                                    ...tarjetaBase,
                                    border: "2px solid var(--border-accent)",
                                    background: "var(--primary-soft)",
                                    cursor: "pointer",
                                }}
                            >
                                <span
                                    style={{
                                        fontFamily: fActiva.stack === "inherit" ? undefined : fActiva.stack,
                                        fontWeight: 700,
                                        fontSize: "1.2rem",
                                        color: "var(--text-accent)",
                                        overflow: "hidden",
                                        textOverflow: "ellipsis",
                                        whiteSpace: "nowrap",
                                        flexShrink: 1,
                                        minWidth: 0,
                                    }}
                                >
                                    {fActiva.label}
                                </span>
                                <span style={estiloChevron}>
                                    <span style={{ textAlign: "right", maxWidth: 170 }}>
                                        <span style={{ display: "block", fontSize: "0.7rem", color: "var(--text-secondary)", fontWeight: 600, lineHeight: 1.35 }}>
                                            {fActiva.desc}
                                        </span>
                                    </span>
                                    <Icon name={desglosada ? "ChevronUp" : "ChevronDown"} size={18} color="var(--text-secondary)" />
                                </span>
                            </button>
                            {desglosada && (
                                <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 10 }}>
                                    {FUENTES_ORDEN.filter(k => k !== claveActiva).map(k => {
                                        const f = FUENTES_CATALOGO[k]
                                        return (
                                            <button
                                                key={k}
                                                type="button"
                                                onClick={() => elegir(k)}
                                                style={{
                                                    ...tarjetaBase,
                                                    border: "2px solid var(--border-default)",
                                                    background: "var(--surface-sunken)",
                                                    cursor: "pointer",
                                                }}
                                            >
                                                <span
                                                    style={{
                                                        fontFamily: f.stack === "inherit" ? undefined : f.stack,
                                                        fontWeight: 700,
                                                        fontSize: "1.2rem",
                                                        color: "var(--text-primary)",
                                                        overflow: "hidden",
                                                        textOverflow: "ellipsis",
                                                        whiteSpace: "nowrap",
                                                        flexShrink: 1,
                                                        minWidth: 0,
                                                    }}
                                                >
                                                    {f.label}
                                                </span>
                                                <span style={{ marginLeft: "auto", flexShrink: 0, maxWidth: 170 }}>
                                                    <span style={{ display: "block", margin: 0, fontSize: "0.7rem", color: "var(--text-secondary)", fontWeight: 600, lineHeight: 1.35 }}>
                                                        {f.desc}
                                                    </span>
                                                </span>
                                            </button>
                                        )
                                    })}
                                </div>
                            )}
                        </>
                    )
                })()
            )}
        </div>
    )
}
