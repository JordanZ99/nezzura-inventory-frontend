"use client"
// ==============================================================================
// src/components/personalizacion/CardCompartirDemo.tsx
// Tarjeta "Enlace y código QR" del catálogo público de la DEMO
// (`/catalogo/demo`) dentro de Ajustes → Catálogo → Publicar y compartir.
//
// A diferencia de `CardCompartir` (catálogo real del tenant), aquí el enlace
// es fijo y no editable: siempre sirve el seed ficticio de la Tostadora Cumbre.
// Reutiliza el mismo patrón visual que la tarjeta real para que la demo se
// sienta como el producto.
// ==============================================================================

import { useEffect, useRef, useState } from "react"
import { QRCodeSVG, QRCodeCanvas } from "qrcode.react"
import Icon from "@/components/ui/Icon"
import { urlSitio } from "@/lib/config"
import { SUBTITULO_CATALOGO_DEMO, TITULO_CATALOGO_DEMO } from "@/lib/local/demo/catalogo"

const ENLACE_DEMO = urlSitio("/catalogo/demo")
const ARCHIVO_QR = "catalogo-demo-qr.png"

type Aviso = "" | "copiado" | "error"

/**
 * Copia texto al portapapeles con Clipboard API y, si el navegador no la
 * expone o la deniega, cae al fallback síncrono (debe correr dentro del clic).
 */
async function copiarTexto(texto: string): Promise<boolean> {
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(texto)
            return true
        }
    } catch {
        // Permiso denegado o contexto no seguro: probar el fallback.
    }
    const previo = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const campo = document.createElement("textarea")
    campo.value = texto
    campo.setAttribute("readonly", "")
    campo.style.cssText = "position:fixed;top:0;left:0;opacity:0"
    document.body.appendChild(campo)
    campo.select()
    let ok = false
    try {
        ok = document.execCommand("copy")
    } catch {
        ok = false
    }
    campo.remove()
    if (previo) previo.focus({ preventScroll: true })
    return ok
}

export function CardCompartirDemo() {
    const [aviso, setAviso] = useState<Aviso>("")
    const [qrDescargado, setQrDescargado] = useState(false)
    const qrCanvasRef = useRef<HTMLCanvasElement>(null)
    const timerAviso = useRef<number | undefined>(undefined)
    const timerQr = useRef<number | undefined>(undefined)

    useEffect(() => () => {
        window.clearTimeout(timerAviso.current)
        window.clearTimeout(timerQr.current)
    }, [])

    function mostrarAviso(tipo: Exclude<Aviso, "">) {
        window.clearTimeout(timerAviso.current)
        setAviso("")
        // Pequeño respiro para que el lector de pantalla vuelva a anunciar el
        // mensaje aunque sea el mismo que la vez anterior.
        window.requestAnimationFrame(() => setAviso(tipo))
        timerAviso.current = window.setTimeout(() => setAviso(""), 2500)
    }

    async function copiarEnlace() {
        const ok = await copiarTexto(ENLACE_DEMO)
        mostrarAviso(ok ? "copiado" : "error")
    }

    async function descargarQR() {
        const canvas = qrCanvasRef.current
        if (!canvas) return
        try {
            const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"))
            if (!blob) return
            const url = URL.createObjectURL(blob)
            const a = document.createElement("a")
            a.href = url
            a.download = ARCHIVO_QR
            document.body.appendChild(a)
            a.click()
            document.body.removeChild(a)
            window.setTimeout(() => URL.revokeObjectURL(url), 5000)
            window.clearTimeout(timerQr.current)
            setQrDescargado(true)
            timerQr.current = window.setTimeout(() => setQrDescargado(false), 2500)
        } catch {
            mostrarAviso("error")
        }
    }

    async function compartir() {
        const datos = {
            title: TITULO_CATALOGO_DEMO,
            text: `${TITULO_CATALOGO_DEMO} — ${SUBTITULO_CATALOGO_DEMO}`,
            url: ENLACE_DEMO,
        }
        if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
            try {
                await navigator.share(datos)
                return
            } catch (e) {
                // El usuario canceló el diálogo nativo: no es un error.
                if (e instanceof Error && e.name === "AbortError") return
            }
        }
        const ok = await copiarTexto(ENLACE_DEMO)
        mostrarAviso(ok ? "copiado" : "error")
    }

    return (
        <div className="ajustes-seccion" style={{ marginBottom: 0 }}>
            <div>
                <h2 className="ajustes-seccion-titulo">Enlace y código QR</h2>
                <p className="ajustes-ayuda" style={{ marginTop: 4 }}>
                    Así se ve el catálogo público de la demo. El enlace es fijo y muestra siempre
                    los datos de ejemplo: los cambios que hagas en la demo no se publican aquí.
                </p>
            </div>

            <div className="ajustes-campo">
                <label className="ajustes-etiqueta" htmlFor="catalogo-demo-enlace">Enlace público</label>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <input
                        id="catalogo-demo-enlace"
                        readOnly
                        value={ENLACE_DEMO}
                        onClick={e => (e.target as HTMLInputElement).select()}
                        className="input-primary"
                        style={{ flex: 1, minWidth: 0, fontSize: "0.78rem", fontFamily: "monospace" }}
                    />
                    <button
                        type="button"
                        onClick={() => void copiarEnlace()}
                        className="btn-primary"
                        style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "9px 14px", fontSize: "0.8rem", whiteSpace: "nowrap", flexShrink: 0 }}
                    >
                        <Icon name={aviso === "copiado" ? "Check" : "Copy"} size={14} color="var(--text-on-brand)" />
                        {aviso === "copiado" ? "Copiado" : "Copiar"}
                    </button>
                </div>
                <span
                    role="status"
                    aria-live="polite"
                    style={{
                        minHeight: "1.1em",
                        fontSize: "0.74rem",
                        fontWeight: 700,
                        color: aviso === "error" ? "var(--status-error-text)" : "var(--status-success-text)",
                    }}
                >
                    {aviso === "copiado" ? "Enlace copiado" : aviso === "error" ? "No se pudo copiar el enlace" : ""}
                </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
                <div style={{
                    background: "#fff", padding: 14, borderRadius: 16,
                    boxShadow: "0 4px 20px rgba(0,0,0,0.06)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                }}>
                    <QRCodeSVG value={ENLACE_DEMO} size={176} bgColor="#ffffff" fgColor="#000000" level="M" />
                </div>

                {/* QR en canvas (oculto): solo para descargar el PNG en alta resolución */}
                <div style={{ display: "none" }}>
                    <QRCodeCanvas ref={qrCanvasRef} value={ENLACE_DEMO} size={512} bgColor="#ffffff" fgColor="#000000" level="M" />
                </div>

                <div className="ajustes-grid ajustes-grid--2" style={{ width: "100%" }}>
                    <button
                        type="button"
                        onClick={() => void descargarQR()}
                        className="btn-primary"
                        style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "10px 14px", fontSize: "0.8rem" }}
                    >
                        <Icon name={qrDescargado ? "Check" : "Download"} size={15} color="var(--text-on-brand)" />
                        {qrDescargado ? "Descargado" : "Descargar QR"}
                    </button>
                    <button
                        type="button"
                        onClick={() => void compartir()}
                        className="btn-ghost"
                        style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "10px 14px", fontSize: "0.8rem" }}
                    >
                        <Icon name="Share2" size={15} />
                        Compartir
                    </button>
                </div>

                <a
                    href="/catalogo/demo"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary"
                    style={{
                        display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                        width: "100%", padding: "11px 14px", fontSize: "0.84rem", textDecoration: "none",
                    }}
                >
                    <Icon name="ExternalLink" size={16} color="var(--text-on-brand)" /> Abrir catálogo demo
                </a>
            </div>
        </div>
    )
}
