"use client"
// ==============================================================================
// src/components/catalogo/BotonIdiomas.tsx
// Selector de idioma del catálogo público. Se monta arriba a la derecha del
// Hero con position:absolute (no fixed): se ve solo al inicio y se va con el
// scroll. Solo aparece cuando hay más de un idioma activo.
// Menú accesible: Escape y clic fuera cierran; aria-expanded en el botón.
// ==============================================================================

import { useEffect, useRef, useState } from "react"
import Icon from "@/components/ui/Icon"
import { useCatalogoI18n } from "@/contexts/IdiomaCatalogoContext"

export default function BotonIdiomas() {
    const { idioma, idiomas, cargandoIdioma, cambiarIdioma, t } = useCatalogoI18n()
    const [abierto, setAbierto] = useState(false)
    const raizRef = useRef<HTMLDivElement>(null)
    const botonRef = useRef<HTMLButtonElement>(null)

    // Cerrar al hacer clic/tap fuera o con Escape (listeners solo mientras abre)
    useEffect(() => {
        if (!abierto) return
        const onPointerDown = (e: PointerEvent) => {
            if (raizRef.current && !raizRef.current.contains(e.target as Node)) setAbierto(false)
        }
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setAbierto(false)
                botonRef.current?.focus()
            }
        }
        document.addEventListener("pointerdown", onPointerDown)
        document.addEventListener("keydown", onKeyDown)
        return () => {
            document.removeEventListener("pointerdown", onPointerDown)
            document.removeEventListener("keydown", onKeyDown)
        }
    }, [abierto])

    if (idiomas.length <= 1) return null

    return (
        <div
            ref={raizRef}
            style={{
                position: "absolute",
                top: "max(14px, env(safe-area-inset-top))",
                right: "max(14px, env(safe-area-inset-right))",
                zIndex: 70,
            }}
        >
            <button
                ref={botonRef}
                type="button"
                onClick={() => setAbierto(v => !v)}
                aria-label={t("idioma.aria")}
                aria-expanded={abierto}
                aria-busy={cargandoIdioma}
                title={t("idioma.aria")}
                style={{
                    width: 42,
                    height: 42,
                    borderRadius: "50%",
                    border: "1px solid rgba(255,255,255,0.28)",
                    background: "rgba(0,0,0,0.42)",
                    backdropFilter: "blur(6px)",
                    WebkitBackdropFilter: "blur(6px)",
                    color: "#fff",
                    cursor: cargandoIdioma ? "wait" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: "0 4px 16px rgba(0,0,0,0.22)",
                    opacity: cargandoIdioma ? 0.75 : 1,
                    transition: "background 0.15s, opacity 0.15s",
                }}
                onMouseEnter={e => { e.currentTarget.style.background = "rgba(0,0,0,0.62)" }}
                onMouseLeave={e => { e.currentTarget.style.background = "rgba(0,0,0,0.42)" }}
            >
                <Icon name="Languages" size={20} color="#fff" />
            </button>

            {abierto && (
                <div
                    role="group"
                    aria-label={t("idioma.aria")}
                    style={{
                        position: "absolute",
                        top: 50,
                        right: 0,
                        minWidth: 156,
                        padding: 6,
                        borderRadius: 14,
                        background: "var(--surface-card)",
                        border: "1px solid var(--border-default)",
                        boxShadow: "0 12px 36px rgba(0,0,0,0.3)",
                        display: "flex",
                        flexDirection: "column",
                        gap: 2,
                    }}
                >
                    {idiomas.map(opt => {
                        const activo = opt.codigo === idioma
                        return (
                            <button
                                key={opt.codigo}
                                type="button"
                                aria-pressed={activo}
                                onClick={() => {
                                    setAbierto(false)
                                    if (!activo) cambiarIdioma(opt.codigo)
                                }}
                                style={{
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    gap: 10,
                                    width: "100%",
                                    padding: "9px 12px",
                                    borderRadius: 9,
                                    border: "none",
                                    background: activo
                                        ? "color-mix(in srgb, var(--accent-fill) 12%, transparent)"
                                        : "transparent",
                                    color: "var(--text-primary)",
                                    fontWeight: activo ? 800 : 600,
                                    fontSize: "0.82rem",
                                    textAlign: "left",
                                    cursor: "pointer",
                                }}
                            >
                                <span>{opt.nombre}</span>
                                {activo && <Icon name="Check" size={15} color="var(--text-accent)" />}
                            </button>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
