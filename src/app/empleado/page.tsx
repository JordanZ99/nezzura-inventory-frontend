"use client"
// ==============================================================================
// src/app/empleado/page.tsx
// Acceso de empleados con passkey (migración 107). Es una ruta pública: el
// teléfono del empleado no inicia sesión con la cuenta del dueño ni usa PIN.
// Un toque + Face ID/huella llama a WebAuthn y el backend emite la cookie
// HttpOnly de sesión (30 días deslizantes).
// ==============================================================================

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Icon from "@/components/ui/Icon"
import { useEmpleado } from "@/contexts/EmpleadoContext"
import { supabase } from "@/lib/supabase"
import { authEmpleadoApi } from "@/lib/api/authEmpleado"
import { copiarTexto, esWebViewIntegrado } from "@/lib/navegador"
import {
    marcarEmpleadoActivo, RUTA_VINCULAR,
} from "@/lib/sesion-empleado"
import {
    mensajeErrorPasskey, obtenerPasskey, soportaPasskeys,
} from "@/lib/webauthn"

export default function AccesoEmpleadoPage() {
    const router = useRouter()
    const { modo, cargando } = useEmpleado()
    const [verificando, setVerificando] = useState(false)
    const [error, setError] = useState("")
    const [esWebView, setEsWebView] = useState(false)
    const [copiado, setCopiado] = useState(false)

    useEffect(() => { setEsWebView(esWebViewIntegrado()) }, [])

    // Si este teléfono ya tiene sesión de empleado, no pedirla otra vez.
    useEffect(() => {
        if (!cargando && modo === "empleado") router.replace("/")
    }, [cargando, modo, router])

    async function copiarEnlace() {
        const ok = await copiarTexto(window.location.href)
        if (ok) {
            setCopiado(true)
            setTimeout(() => setCopiado(false), 2500)
        } else {
            setError("No se pudo copiar el enlace. Copia la dirección desde el menú del navegador.")
        }
    }

    async function entrarConPasskey() {
        if (verificando) return
        if (!soportaPasskeys()) {
            setError("Este navegador no permite passkeys. Entra desde https://productos.nezzura.digital con Chrome o Safari actualizado.")
            return
        }
        setVerificando(true)
        setError("")
        try {
            // Un teléfono de empleado nunca debe conservar la sesión Supabase
            // del dueño (p. ej. si antes se usó el login clásico en este navegador).
            try { await supabase.auth.signOut({ scope: "local" }) } catch { /* sin sesión local */ }
            const opciones = await authEmpleadoApi.opcionesLogin()
            const credential = await obtenerPasskey(opciones.opciones)
            const res = await authEmpleadoApi.verificarLogin({
                desafio_id: opciones.desafio_id,
                credential,
            })
            marcarEmpleadoActivo()
            const inicio = res.empleado?.inicio
            // Recarga completa para que EmpleadoProvider/TenantProvider
            // resuelvan la nueva sesión desde la cookie HttpOnly.
            window.location.assign(inicio && inicio.startsWith("/") ? inicio : "/")
        } catch (e: unknown) {
            setError(mensajeErrorPasskey(e))
        } finally {
            setVerificando(false)
        }
    }

    return (
        <div style={{
            minHeight: "100vh",
            background: "var(--gradient-1)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px 16px",
        }}>
            <div className="fade-up" style={{
                width: "100%", maxWidth: 420,
                background: "var(--surface-card)",
                borderRadius: 24,
                padding: "30px 26px 26px",
                boxShadow: "0 20px 60px rgba(0,0,0,0.28)",
                border: "1px solid var(--border-default)",
            }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, marginBottom: 22 }}>
                    <img
                        src="/logo.png"
                        alt="Nezzura Digital"
                        style={{ width: 72, height: 72, borderRadius: "50%", objectFit: "cover", border: "3px solid var(--primary-soft)", background: "#fff" }}
                    />
                    <p style={{ margin: 0, fontSize: "0.72rem", fontWeight: 800, letterSpacing: 1.2, textTransform: "uppercase", color: "var(--text-secondary)" }}>
                        Nezzura Digital
                    </p>
                    <h1 style={{ margin: 0, fontSize: "1.35rem", fontWeight: 800, color: "var(--text-primary)", textAlign: "center" }}>
                        Soy empleado
                    </h1>
                    <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-secondary)", textAlign: "center", lineHeight: 1.45 }}>
                        Entra con la passkey de este teléfono: Face ID, huella o el desbloqueo del dispositivo.
                    </p>
                </div>

                {esWebView ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                        <div style={{
                            padding: "12px 14px", borderRadius: 12,
                            background: "#fff8e1", border: "1px solid #f3d27a",
                            display: "flex", alignItems: "flex-start", gap: 8,
                        }}>
                            <Icon name="ExternalLink" size={17} color="#8a5a00" />
                            <div>
                                <p style={{ margin: 0, fontSize: "0.8rem", fontWeight: 800, color: "#6b4a00", lineHeight: 1.4 }}>
                                    Estás dentro de una app (WhatsApp, Instagram u otra)
                                </p>
                                <p style={{ margin: "4px 0 0", fontSize: "0.76rem", color: "#6b4a00", lineHeight: 1.45, fontWeight: 500 }}>
                                    Las passkeys no funcionan en el navegador integrado. Toca el menú <strong>⋮</strong> o <strong>•••</strong> y elige
                                    <strong> Abrir en Chrome</strong> o <strong>Abrir en Safari</strong>; después toca “Entrar con Face ID / huella”.
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => void copiarEnlace()}
                            className="btn-ghost"
                            style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 7 }}
                        >
                            <Icon name="Copy" size={15} />
                            {copiado ? "Enlace copiado" : "Copiar enlace"}
                        </button>
                        {error && (
                            <p style={{ margin: 0, textAlign: "center", fontSize: "0.76rem", fontWeight: 700, color: "#b71c1c" }}>
                                {error}
                            </p>
                        )}
                    </div>
                ) : (
                    <>
                        <button
                            type="button"
                            onClick={() => void entrarConPasskey()}
                            disabled={verificando}
                            className="btn-primary"
                            style={{
                                width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                                opacity: verificando ? 0.6 : 1, padding: "13px 16px", fontSize: "0.92rem",
                            }}
                        >
                            <Icon name="ScanFace" size={19} color="#fff" />
                            {verificando ? "Verificando…" : "Entrar con Face ID / huella"}
                        </button>

                        {error && (
                            <p style={{ margin: "12px 0 0", textAlign: "center", fontSize: "0.78rem", fontWeight: 700, color: "#b71c1c", lineHeight: 1.4 }}>
                                {error}
                            </p>
                        )}

                        <div style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid var(--border-subtle)" }}>
                            <p style={{ margin: 0, fontSize: "0.76rem", fontWeight: 700, color: "var(--text-primary)", textAlign: "center" }}>
                                ¿Primera vez en este teléfono?
                            </p>
                            <p style={{ margin: "5px 0 0", fontSize: "0.74rem", color: "var(--text-secondary)", textAlign: "center", lineHeight: 1.45 }}>
                                Pide a tu dueño o gerente un <strong>código QR</strong> de vinculación y ábrelo con la cámara de este teléfono.
                            </p>
                            <a
                                href={RUTA_VINCULAR}
                                style={{
                                    marginTop: 10, display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                                    fontSize: "0.76rem", fontWeight: 700, color: "var(--text-brand)", textDecoration: "none",
                                }}
                            >
                                <Icon name="QrCode" size={15} color="var(--text-brand)" />
                                Ya tengo un enlace de vinculación
                            </a>
                        </div>
                    </>
                )}

                <p style={{ margin: "18px 0 0", textAlign: "center", fontSize: "0.7rem", color: "var(--text-secondary)" }}>
                    <a href="/login" style={{ color: "inherit", fontWeight: 600 }}>
                        Soy dueño o administrador
                    </a>
                </p>
            </div>
        </div>
    )
}
