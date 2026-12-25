"use client"
// ==============================================================================
// src/app/vincular/page.tsx
// Vinculación de un teléfono de empleado mediante el QR que genera el dueño o
// gerente (migración 107). El token viaja en el fragmento (#t=...) para que no
// llegue a logs del servidor; se lee una vez y se borra de la barra de
// direcciones. Un solo uso, 10 minutos, ligado al empleado y tenant.
// ==============================================================================

import { useEffect, useState } from "react"
import Icon from "@/components/ui/Icon"
import { CargandoBloque } from "@/components/ui/Loader"
import { authEmpleadoApi } from "@/lib/api/authEmpleado"
import { supabase } from "@/lib/supabase"
import { marcarEmpleadoActivo } from "@/lib/sesion-empleado"
import { crearPasskey, mensajeErrorPasskey, soportaPasskeys } from "@/lib/webauthn"
import type { OpcionesVinculacion } from "@/types"

// El efecto de StrictMode en desarrollo se ejecuta dos veces; tras borrar el
// hash de la URL el segundo montaje debe seguir teniendo el token en memoria.
let tokenPendienteEnMemoria = ""

function leerTokenDeUrl(): string {
    try {
        const hash = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : ""
        const desdeHash = new URLSearchParams(hash).get("t") || ""
        if (desdeHash) return desdeHash.trim()
        return (new URLSearchParams(window.location.search).get("t")
            || new URLSearchParams(window.location.search).get("token")
            || "").trim()
    } catch {
        return ""
    }
}

export default function VincularTelefonoPage() {
    const [token, setToken] = useState("")
    const [cargando, setCargando] = useState(true)
    const [vinculacion, setVinculacion] = useState<OpcionesVinculacion | null>(null)
    const [error, setError] = useState("")
    const [activando, setActivando] = useState(false)

    useEffect(() => {
        const leido = leerTokenDeUrl()
        const t = leido || tokenPendienteEnMemoria
        if (leido) {
            tokenPendienteEnMemoria = leido
            // El token ya está en memoria; fuera del historial y de la barra.
            if (typeof window !== "undefined") {
                window.history.replaceState(null, "", window.location.pathname)
            }
        }
        setToken(t)
        if (!t) {
            setCargando(false)
            setError("Abre este enlace escaneando el código QR que te compartió tu dueño o gerente.")
            return
        }
        void (async () => {
            try {
                // El teléfono del empleado no debe heredar una sesión Supabase
                // del dueño que hubiera quedado abierta en este navegador.
                try { await supabase.auth.signOut({ scope: "local" }) } catch { /* sin sesión */ }
                const res = await authEmpleadoApi.opcionesVinculacion(t)
                setVinculacion(res)
            } catch (e: unknown) {
                setError(mensajeErrorPasskey(e))
            } finally {
                setCargando(false)
            }
        })()
    }, [])

    async function activarPasskey() {
        if (!vinculacion || !token || activando) return
        if (!soportaPasskeys()) {
            setError("Este navegador no permite passkeys. Abre este enlace en Chrome o Safari actualizado.")
            return
        }
        setActivando(true)
        setError("")
        try {
            const credential = await crearPasskey(vinculacion.opciones)
            await authEmpleadoApi.verificarVinculacion({
                token,
                desafio_id: vinculacion.desafio_id,
                credential,
            })
            tokenPendienteEnMemoria = ""
            marcarEmpleadoActivo()
            // Recarga completa para que los providers resuelvan la cookie.
            window.location.assign("/")
        } catch (e: unknown) {
            setError(mensajeErrorPasskey(e))
        } finally {
            setActivando(false)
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
                background: "var(--bg-card)",
                borderRadius: 24,
                padding: "30px 26px 26px",
                boxShadow: "0 20px 60px rgba(0,0,0,0.28)",
                border: "1px solid var(--border-primary)",
            }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, marginBottom: 22 }}>
                    <img
                        src="/logo.png"
                        alt="Nezzura Digital"
                        style={{ width: 72, height: 72, borderRadius: "50%", objectFit: "cover", border: "3px solid var(--primary-soft)", background: "#fff" }}
                    />
                    <p style={{ margin: 0, fontSize: "0.72rem", fontWeight: 800, letterSpacing: 1.2, textTransform: "uppercase", color: "var(--text-muted)" }}>
                        Vincular este teléfono
                    </p>
                    {vinculacion ? (
                        <>
                            <h1 style={{ margin: 0, fontSize: "1.3rem", fontWeight: 800, color: "var(--text-main)", textAlign: "center" }}>
                                {vinculacion.empleado.nombre}
                            </h1>
                            {vinculacion.empleado.empresa && (
                                <p style={{ margin: 0, fontSize: "0.82rem", fontWeight: 600, color: "var(--text-muted)", textAlign: "center" }}>
                                    {vinculacion.empleado.empresa}
                                </p>
                            )}
                        </>
                    ) : (
                        <h1 style={{ margin: 0, fontSize: "1.3rem", fontWeight: 800, color: "var(--text-main)", textAlign: "center" }}>
                            Acceso de empleados
                        </h1>
                    )}
                </div>

                {cargando ? (
                    <CargandoBloque mensaje="Validando enlace…" compacto />
                ) : vinculacion ? (
                    <>
                        <p style={{ margin: "0 0 16px", fontSize: "0.82rem", color: "var(--text-muted)", textAlign: "center", lineHeight: 1.45 }}>
                            Al continuar se creará una <strong>passkey</strong> en este teléfono.
                            La próxima vez entrarás con Face ID o huella, sin PIN ni contraseña.
                        </p>
                        <button
                            type="button"
                            onClick={() => void activarPasskey()}
                            disabled={activando}
                            className="btn-primary"
                            style={{
                                width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                                opacity: activando ? 0.6 : 1, padding: "13px 16px", fontSize: "0.92rem",
                            }}
                        >
                            <Icon name="ScanFace" size={19} color="#fff" />
                            {activando ? "Vinculando…" : "Activar Face ID / huella"}
                        </button>
                        {error && (
                            <p style={{ margin: "12px 0 0", textAlign: "center", fontSize: "0.78rem", fontWeight: 700, color: "#b71c1c", lineHeight: 1.4 }}>
                                {error}
                            </p>
                        )}
                        <p style={{ margin: "14px 0 0", fontSize: "0.7rem", color: "var(--text-muted)", textAlign: "center", lineHeight: 1.45 }}>
                            El enlace vence en unos minutos y solo funciona una vez. Si falla, pide uno nuevo.
                        </p>
                    </>
                ) : (
                    <>
                        {error && (
                            <p style={{ margin: 0, textAlign: "center", fontSize: "0.82rem", fontWeight: 700, color: "#b71c1c", lineHeight: 1.45 }}>
                                {error}
                            </p>
                        )}
                        <a
                            href="/empleado"
                            style={{
                                marginTop: 16, display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                                fontSize: "0.78rem", fontWeight: 700, color: "var(--primary-dark)", textDecoration: "none",
                            }}
                        >
                            <Icon name="ArrowLeft" size={15} color="var(--primary-dark)" />
                            Ir a “Soy empleado”
                        </a>
                    </>
                )}
            </div>
        </div>
    )
}
