"use client"
// ==============================================================================
// src/components/ui/GuardSoloNube.tsx
// Guard de rutas que solo existen cuando hay backend (Cobros, Órdenes,
// Almacenamiento, consentimiento OAuth/MCP). En Modo Local y en la demo no se
// montan sus hooks ni se disparan requests: se muestra un aviso claro.
// ==============================================================================

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import Icon from "@/components/ui/Icon"
import { CargandoPantalla } from "@/components/ui/Loader"
import { obtenerModo } from "@/lib/local/modo"

interface Props {
    titulo: string
    children: ReactNode
}

export function GuardSoloNube({ titulo, children }: Props) {
    // El modo vive en localStorage/cookie: se lee tras montar para no romper
    // la hidratación (en el servidor siempre es "nube").
    const [estado, setEstado] = useState<"verificando" | "nube" | "bloqueado">("verificando")

    useEffect(() => {
        setEstado(obtenerModo() === "nube" ? "nube" : "bloqueado")
    }, [])

    if (estado === "verificando") {
        return <CargandoPantalla mensaje="Cargando…" />
    }

    if (estado === "bloqueado") {
        return (
            <div style={{
                minHeight: "100vh",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 24,
                background: "var(--surface-page)",
            }}>
                <div className="card fade-up" style={{ maxWidth: 460, padding: "28px 26px", textAlign: "center" }}>
                    <Icon name="Lock" size={30} color="var(--text-secondary)" />
                    <h1 style={{ margin: "10px 0 6px", fontSize: "1.05rem", fontWeight: 800, color: "var(--text-primary)" }}>
                        {titulo} solo está disponible en la nube
                    </h1>
                    <p style={{ margin: "0 0 16px", fontSize: "0.82rem", color: "var(--text-secondary)", lineHeight: 1.5 }}>
                        En Modo Local y en la cuenta demo los datos viven solo en este
                        dispositivo y no hay servidor al que consultar. Esta sección se
                        activa cuando la cuenta está conectada a la nube.
                    </p>
                    <Link
                        href="/"
                        className="btn-primary"
                        style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "9px 16px", fontSize: "0.8rem", textDecoration: "none" }}
                    >
                        <Icon name="ArrowLeft" size={15} />
                        Volver al inicio
                    </Link>
                </div>
            </div>
        )
    }

    return <>{children}</>
}
