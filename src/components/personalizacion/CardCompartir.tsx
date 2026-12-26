"use client"
// ==============================================================================
// src/components/personalizacion/CardCompartir.tsx
// Tarjeta "Enlace y código QR" del catálogo público dentro de Ajustes →
// Catálogo → Publicar y compartir. Sin tarjeta propia con maxWidth: ocupa el
// ancho de la columna de Ajustes (patrón lista → detalle).
// ==============================================================================

import Icon from "@/components/ui/Icon"
import { useNombreCatalogo } from "@/hooks/useNombreCatalogo"
import { QRCodeSVG, QRCodeCanvas } from "qrcode.react"
import type { CatalogoConfig } from "@/lib/api"

interface Props {
    catalogoConfig: CatalogoConfig | null
    CATALOGO_LINK: string
    qrCanvasRef: React.RefObject<HTMLCanvasElement>
    qrDescargado: boolean
    descargarQR: () => void
    compartirLink: () => void
    linkCopiado: boolean
    copiarLink: (slug: string) => void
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
}: Props) {
    const { Nombre, nombreMin } = useNombreCatalogo()
    const activo = !!catalogoConfig?.activo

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
                <span style={{ fontSize: "0.82rem", fontWeight: 700, color: activo ? "var(--success-text)" : "var(--error-text)" }}>
                    {activo ? `${Nombre} activo` : `${Nombre} inactivo`}
                </span>
            </div>

            {catalogoConfig?.slug ? (
                <>
                    {/* Enlace público */}
                    <div className="ajustes-campo">
                        <label className="ajustes-etiqueta" htmlFor="catalogo-enlace">Enlace público</label>
                        <div style={{ display: "flex", gap: 8 }}>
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
                                <Icon name={linkCopiado ? "Check" : "Copy"} size={14} color="var(--on-primary)" />
                                {linkCopiado ? "Copiado" : "Copiar"}
                            </button>
                        </div>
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
                                <Icon name={qrDescargado ? "Check" : "Download"} size={15} color="var(--on-primary)" />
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
                            <Icon name="ExternalLink" size={16} color="var(--on-primary)" /> Abrir {nombreMin}
                        </a>
                    </div>
                </>
            ) : (
                <p className="ajustes-ayuda">Guarda la configuración para generar el enlace de tu {nombreMin}.</p>
            )}
        </div>
    )
}
