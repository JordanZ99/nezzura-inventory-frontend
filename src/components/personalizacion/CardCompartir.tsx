"use client"
// ==============================================================================
// src/components/personalizacion/CardCompartir.tsx
// Tarjeta "Enlace y código QR" del catálogo público dentro de Ajustes →
// Catálogo → Publicar y compartir. Sin tarjeta propia con maxWidth: ocupa el
// ancho de la columna de Ajustes (patrón lista → detalle).
// ==============================================================================

import { useEffect, useState } from "react"
import Icon from "@/components/ui/Icon"
import { useToast } from "@/components/ui/Toast"
import { useNombreCatalogo } from "@/hooks/useNombreCatalogo"
import { QRCodeSVG, QRCodeCanvas } from "qrcode.react"
import { api, type CatalogoConfig, type DisponibilidadSlug } from "@/lib/api"

interface Props {
    catalogoConfig: CatalogoConfig | null
    CATALOGO_LINK: string
    qrCanvasRef: React.RefObject<HTMLCanvasElement>
    qrDescargado: boolean
    descargarQR: () => void
    compartirLink: () => void
    linkCopiado: boolean
    copiarLink: (slug: string) => void
    cambiarSlug: (slug: string) => Promise<{ ok: boolean; slug?: string; mensaje?: string }>
}

export function CardCompartir({
    catalogoConfig,
    CATALOGO_LINK,
    qrCanvasRef,
    qrDescargado,
    descargarQR,
    compartirLink,
    linkCopiado,
    copiarLink,
    cambiarSlug,
}: Props) {
    const { mostrarMsg } = useToast()
    const { Nombre, nombreMin } = useNombreCatalogo()
    const activo = !!catalogoConfig?.activo

    // ── Edición manual del enlace público (migración 112) ──
    const [editandoSlug, setEditandoSlug] = useState(false)
    const [slugInput, setSlugInput] = useState("")
    const [verificandoSlug, setVerificandoSlug] = useState(false)
    const [guardandoSlug, setGuardandoSlug] = useState(false)
    const [estadoSlug, setEstadoSlug] = useState<DisponibilidadSlug | null>(null)
    const [errorSlug, setErrorSlug] = useState("")

    function abrirEditorSlug() {
        setSlugInput(catalogoConfig?.slug || "")
        setEstadoSlug(null)
        setErrorSlug("")
        setEditandoSlug(true)
    }

    function cerrarEditorSlug() {
        setEditandoSlug(false)
        setEstadoSlug(null)
        setErrorSlug("")
    }

    // Verifica disponibilidad con debounce mientras se escribe. Solo se pide
    // al backend cuando hay texto; los errores de formato también los valida
    // el backend y se muestran con texto (no solo color).
    useEffect(() => {
        if (!editandoSlug) return
        const texto = slugInput.trim()
        if (!texto) {
            setEstadoSlug(null)
            setVerificandoSlug(false)
            setErrorSlug("")
            return
        }
        let vivo = true
        setVerificandoSlug(true)
        setErrorSlug("")
        const timer = setTimeout(async () => {
            try {
                const res = await api.verificarSlugCatalogo(texto)
                if (vivo) setEstadoSlug(res)
            } catch (e: unknown) {
                if (vivo) {
                    setEstadoSlug(null)
                    setErrorSlug(e instanceof Error ? e.message : "No se pudo verificar la disponibilidad")
                }
            } finally {
                if (vivo) setVerificandoSlug(false)
            }
        }, 450)
        return () => {
            vivo = false
            clearTimeout(timer)
        }
    }, [slugInput, editandoSlug])

    async function guardarSlug() {
        if (!estadoSlug?.disponible || estadoSlug.mismo) return
        setGuardandoSlug(true)
        setErrorSlug("")
        const res = await cambiarSlug(estadoSlug.slug_normalizado)
        setGuardandoSlug(false)
        if (res.ok) {
            mostrarMsg(true, res.mensaje || "Enlace del catálogo actualizado")
            cerrarEditorSlug()
            setSlugInput("")
        } else {
            setErrorSlug(res.mensaje || "No se pudo actualizar el enlace")
        }
    }

    const slugInvalido = Boolean(estadoSlug && !estadoSlug.disponible)
    const puedeGuardarSlug = Boolean(
        estadoSlug?.disponible &&
        !estadoSlug.mismo &&
        estadoSlug.slug_normalizado &&
        !verificandoSlug &&
        !guardandoSlug
    )

    return (
        <div className="ajustes-seccion" style={{ marginBottom: 0 }}>
            <div>
                <h2 className="ajustes-seccion-titulo">Enlace y código QR</h2>
                <p className="ajustes-ayuda" style={{ marginTop: 4 }}>
                    Comparte tu {nombreMin} con tus clientes.
                </p>
            </div>

            {/* Estado del catálogo */}
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", flexShrink: 0, background: activo ? "#4caf50" : "#e53935" }} />
                <span style={{ fontSize: "0.82rem", fontWeight: 700, color: activo ? "var(--status-success-text)" : "var(--status-error-text)" }}>
                    {activo ? `${Nombre} activo` : `${Nombre} inactivo`}
                </span>
            </div>

            {catalogoConfig?.slug ? (
                <>
                    {/* Enlace público */}
                    <div className="ajustes-campo">
                        <label className="ajustes-etiqueta" htmlFor="catalogo-enlace">Enlace público</label>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                            <input
                                id="catalogo-enlace"
                                readOnly
                                value={CATALOGO_LINK}
                                onClick={e => (e.target as HTMLInputElement).select()}
                                className="input-primary"
                                style={{ flex: 1, minWidth: 0, fontSize: "0.78rem", fontFamily: "monospace" }}
                            />
                            <button
                                type="button"
                                onClick={() => copiarLink(catalogoConfig.slug)}
                                className="btn-primary"
                                style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "9px 14px", fontSize: "0.8rem", whiteSpace: "nowrap", flexShrink: 0 }}
                            >
                                <Icon name={linkCopiado ? "Check" : "Copy"} size={14} color="var(--text-on-brand)" />
                                {linkCopiado ? "Copiado" : "Copiar"}
                            </button>
                            {!editandoSlug && (
                                <button
                                    type="button"
                                    onClick={abrirEditorSlug}
                                    className="btn-ghost"
                                    style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "9px 12px", fontSize: "0.8rem", whiteSpace: "nowrap", flexShrink: 0 }}
                                >
                                    <Icon name="Pencil" size={14} /> Editar enlace
                                </button>
                            )}
                        </div>

                        {editandoSlug && (
                            <div style={{
                                marginTop: 10, padding: "12px 14px", borderRadius: 12,
                                border: "1px solid var(--border-subtle)", background: "var(--surface-sunken)",
                                display: "flex", flexDirection: "column", gap: 8,
                            }}>
                                <label htmlFor="catalogo-slug-input" className="ajustes-etiqueta">
                                    Nuevo enlace público
                                </label>
                                <p id="catalogo-slug-hint" style={{ margin: 0, fontSize: "0.74rem", color: "var(--text-secondary)", fontWeight: 600, lineHeight: 1.4 }}>
                                    Escribe el nombre corto de tu negocio. Se convierten mayúsculas y acentos a minúsculas y guiones.
                                </p>
                                <div style={{
                                    display: "flex", alignItems: "stretch", borderRadius: 10, overflow: "hidden",
                                    border: `1.5px solid ${slugInvalido ? "var(--status-error-text)" : "var(--border-default)"}`,
                                    background: "var(--surface-card)",
                                }}>
                                    <span aria-hidden="true" style={{
                                        display: "flex", alignItems: "center", padding: "0 10px",
                                        fontSize: "0.72rem", fontWeight: 700, color: "var(--text-secondary)",
                                        background: "var(--surface-sunken)", borderRight: "1px solid var(--border-subtle)",
                                        whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                                    }}>
                                        /catalogo/
                                    </span>
                                    <input
                                        id="catalogo-slug-input"
                                        value={slugInput}
                                        onChange={e => { setSlugInput(e.target.value); setEstadoSlug(null); setErrorSlug("") }}
                                        disabled={guardandoSlug}
                                        autoFocus
                                        maxLength={80}
                                        autoCapitalize="none"
                                        autoCorrect="off"
                                        spellCheck={false}
                                        aria-describedby="catalogo-slug-hint catalogo-slug-status"
                                        aria-invalid={slugInvalido || undefined}
                                        style={{
                                            flex: 1, minWidth: 0, border: "none", outline: "none",
                                            background: "transparent", color: "var(--text-primary)",
                                            padding: "9px 10px", fontSize: "0.86rem", fontWeight: 700,
                                            fontFamily: "monospace",
                                        }}
                                    />
                                </div>

                                <p
                                    id="catalogo-slug-status"
                                    role={slugInvalido || errorSlug ? "alert" : "status"}
                                    aria-live="polite"
                                    style={{
                                        margin: 0, fontSize: "0.78rem", fontWeight: 700, lineHeight: 1.4,
                                        color: errorSlug || slugInvalido ? "var(--status-error-text)" : "var(--status-success-text)",
                                        display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap",
                                    }}
                                >
                                    {verificandoSlug ? (
                                        <span style={{ color: "var(--text-secondary)" }}>Comprobando disponibilidad…</span>
                                    ) : errorSlug ? (
                                        errorSlug
                                    ) : !slugInput.trim() ? (
                                        <span style={{ color: "var(--text-secondary)" }}>Escribe un enlace para comprobar si está libre.</span>
                                    ) : estadoSlug ? (
                                        estadoSlug.disponible ? (
                                            estadoSlug.mismo
                                                ? <span style={{ color: "var(--text-secondary)" }}>Ese ya es tu enlace actual.</span>
                                                : <>
                                                    <Icon name="Check" size={14} />
                                                    Disponible: /catalogo/{estadoSlug.slug_normalizado}
                                                  </>
                                        ) : (
                                            <>
                                                <Icon name="CircleX" size={14} />
                                                {estadoSlug.mensaje || "Ese enlace no está disponible."}
                                                {estadoSlug.sugerencia && (
                                                    <button
                                                        type="button"
                                                        className="btn-ghost"
                                                        onClick={() => { setSlugInput(estadoSlug.sugerencia || ""); setEstadoSlug(null); setErrorSlug("") }}
                                                        style={{ fontSize: "0.72rem", padding: "4px 8px" }}
                                                    >
                                                        Usar {estadoSlug.sugerencia}
                                                    </button>
                                                )}
                                            </>
                                        )
                                    ) : null}
                                </p>

                                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                    <button
                                        type="button"
                                        className="btn-primary"
                                        onClick={() => void guardarSlug()}
                                        disabled={!puedeGuardarSlug}
                                        style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.78rem", padding: "8px 12px" }}
                                    >
                                        <Icon name="Save" size={14} color="var(--text-on-brand)" />
                                        {guardandoSlug ? "Guardando…" : "Guardar enlace"}
                                    </button>
                                    <button
                                        type="button"
                                        className="btn-ghost"
                                        onClick={cerrarEditorSlug}
                                        disabled={guardandoSlug}
                                        style={{ fontSize: "0.78rem", padding: "8px 12px" }}
                                    >
                                        Cancelar
                                    </button>
                                </div>
                                <p style={{ margin: 0, fontSize: "0.72rem", color: "var(--text-secondary)", fontWeight: 600, lineHeight: 1.4 }}>
                                    Los enlaces y códigos QR anteriores seguirán funcionando: apuntan al mismo {nombreMin}.
                                </p>
                            </div>
                        )}
                    </div>

                    {/* QR + acciones */}
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
                        <div style={{
                            background: "#fff", padding: 14, borderRadius: 16,
                            boxShadow: "0 4px 20px rgba(0,0,0,0.06)",
                            display: "flex", alignItems: "center", justifyContent: "center",
                        }}>
                            <QRCodeSVG value={CATALOGO_LINK} size={176} bgColor="#ffffff" fgColor="#000000" level="M" />
                        </div>

                        {/* QR canvas (oculto, solo para descargar PNG en alta resolución) */}
                        <div style={{ display: "none" }}>
                            <QRCodeCanvas ref={qrCanvasRef} value={CATALOGO_LINK} size={512} bgColor="#ffffff" fgColor="#000000" level="M" />
                        </div>

                        <div className="ajustes-grid ajustes-grid--2" style={{ width: "100%" }}>
                            <button
                                type="button"
                                onClick={descargarQR}
                                className="btn-primary"
                                style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "10px 14px", fontSize: "0.8rem" }}
                            >
                                <Icon name={qrDescargado ? "Check" : "Download"} size={15} color="var(--text-on-brand)" />
                                {qrDescargado ? "Descargado" : "Descargar QR"}
                            </button>
                            <button
                                type="button"
                                onClick={() => void compartirLink()}
                                className="btn-ghost"
                                style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "10px 14px", fontSize: "0.8rem" }}
                            >
                                <Icon name="Share2" size={15} />
                                Compartir
                            </button>
                        </div>

                        <a
                            href={CATALOGO_LINK}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-primary"
                            style={{
                                display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                                width: "100%", padding: "11px 14px", fontSize: "0.84rem", textDecoration: "none",
                            }}
                        >
                            <Icon name="ExternalLink" size={16} color="var(--text-on-brand)" /> Abrir {nombreMin}
                        </a>
                    </div>
                </>
            ) : (
                <p className="ajustes-ayuda">Guarda la configuración para generar el enlace de tu {nombreMin}.</p>
            )}
        </div>
    )
}
