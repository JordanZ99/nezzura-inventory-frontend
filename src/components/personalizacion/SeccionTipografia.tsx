"use client"
// ==============================================================================
// src/components/personalizacion/SeccionTipografia.tsx
// Bloque "Tipografía" del editor de Diseño del catálogo (vive en Plantilla).
//
// Dos modos:
//   - Plantillas full-page (Editorial, Vitrina, Carta, Bazar): muestran la
//     pareja curada de la plantilla ("Predeterminada de Carta") y permiten
//     elegir un preset de par tipográfico (display + cuerpo + mono) o volver a
//     la de la plantilla. Las claves legadas se ignoran en estas plantillas.
//   - Plantillas legadas y personalizados: conservan el selector histórico de
//     fuente display; los personalizados muestran la tipografía bloqueada.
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
    TIPOGRAFIA_POR_PLANTILLA,
    esPlantillaConTipografia,
    presetDeFuente,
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

export function SeccionTipografia({
    catalogoConfig,
    setCatalogoConfig,
    autoguardar,
    renderGuardado,
}: PropsSeccionConfig) {
    const [desglosada, setDesglosada] = useState(false)
    const plantilla = catalogoConfig?.template || "grid-clasico"
    const esPersonalizado = plantilla === "personalizado"
    const esFullPage = esPlantillaConTipografia(plantilla)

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
            ) : esFullPage ? (
                (() => {
                    const def = TIPOGRAFIA_POR_PLANTILLA[plantilla]
                    const presetActivo = presetDeFuente(catalogoConfig?.fuente)
                    const activa = presetActivo || null
                    const displayActiva = activa ? activa.display : def.display
                    const bodyActiva = activa ? activa.body : def.body
                    const nombreActivo = activa ? activa.label : `Predeterminada de ${def.label}`
                    const descActivo = activa ? activa.desc : "La pareja curada de esta plantilla"
                    return (
                        <>
                            <p style={{ fontSize: "0.72rem", color: "var(--text-secondary)", margin: "0 0 10px", fontWeight: 500 }}>
                                Títulos, nombres y precios usan la fuente display; descripciones y etiquetas usan la de cuerpo.
                                Cada plantilla trae su pareja por defecto.
                            </p>

                            {/* Cabecera: tipografía activa (default de la plantilla o preset) */}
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
                                <MuestraTipo display={displayActiva} body={bodyActiva} />
                                <span style={{ minWidth: 0, flex: 1 }}>
                                    <span style={{ display: "block", fontSize: "0.86rem", fontWeight: 800, color: "var(--text-primary)" }}>
                                        {nombreActivo}
                                    </span>
                                    <span style={{ display: "block", fontSize: "0.71rem", fontWeight: 600, color: "var(--text-secondary)", lineHeight: 1.35 }}>
                                        {displayActiva.label} + {bodyActiva.label}
                                        {!activa ? " · de la plantilla" : ""}
                                    </span>
                                    <span style={{ display: "block", fontSize: "0.68rem", fontWeight: 500, color: "var(--text-secondary)", marginTop: 2 }}>
                                        {descActivo}
                                    </span>
                                </span>
                                <span style={estiloChevron}>
                                    <Icon name="CircleCheck" size={18} color="var(--text-accent)" />
                                    <Icon name={desglosada ? "ChevronUp" : "ChevronDown"} size={18} color="var(--text-secondary)" />
                                </span>
                            </button>

                            {desglosada && (
                                <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 10 }}>
                                    {/* Volver a la pareja de la plantilla */}
                                    {activa && (
                                        <button
                                            type="button"
                                            onClick={() => elegir(FUENTE_PLANTILLA)}
                                            style={{
                                                ...tarjetaBase,
                                                border: "2px solid var(--border-default)",
                                                background: "var(--surface-sunken)",
                                                cursor: "pointer",
                                            }}
                                        >
                                            <MuestraTipo display={def.display} body={def.body} />
                                            <span style={{ minWidth: 0 }}>
                                                <span style={{ display: "block", fontSize: "0.84rem", fontWeight: 700, color: "var(--text-primary)" }}>
                                                    Predeterminada de {def.label}
                                                </span>
                                                <span style={{ display: "block", fontSize: "0.71rem", fontWeight: 600, color: "var(--text-secondary)" }}>
                                                    {def.display.label} + {def.body.label} · pareja curada de la plantilla
                                                </span>
                                            </span>
                                        </button>
                                    )}
                                    {TIPOGRAFIAS_ORDEN.filter(k => k !== presetActivo?.key).map(k => {
                                        const p = TIPOGRAFIAS_PRESET[k]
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
                                                <MuestraTipo display={p.display} body={p.body} />
                                                <span style={{ minWidth: 0 }}>
                                                    <span style={{ display: "block", fontSize: "0.84rem", fontWeight: 700, color: "var(--text-primary)" }}>
                                                        {p.label}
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
                    )
                })()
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
