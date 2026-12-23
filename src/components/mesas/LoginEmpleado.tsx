"use client"
// ==============================================================================
// src/components/mesas/LoginEmpleado.tsx
// Pantalla de entrada del EMPLEADO (migraciones 091/092/094). La tablet ya está
// autenticada como el negocio; aquí solo se pide el PIN:
//   - El PIN identifica por sí solo al empleado activo (el backend devuelve su
//     nombre, rol, permisos e interfaz). No se muestra la nómina ni se elige
//     nombre, para no exponer al personal en la tablet.
//   - "Entrar como dueño" sin PIN → SOLO si el negocio aún no tiene empleados
//     (configuración inicial). Con empleados, el dueño entra con su PIN.
// La cocina nunca ve esta pantalla; el cocinero trabaja del papel impreso.
// ==============================================================================

import { useCallback, useEffect, useState } from "react"
import Icon from "@/components/ui/Icon"
import { CargandoBloque } from "@/components/ui/Loader"
import { useEmpleado } from "@/contexts/EmpleadoContext"
import { useTenant } from "@/contexts/TenantContext"
import { api } from "@/lib/api"

const TECLAS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "⌫"] as const

export function LoginEmpleado() {
    const { tenant } = useTenant()
    const { entrar, entrarComoDueno } = useEmpleado()

    // null = todavía no se sabe si hay empleados (o falló la lectura).
    const [hayEmpleados, setHayEmpleados] = useState<boolean | null>(null)
    const [cargando, setCargando] = useState(true)
    const [pin, setPin] = useState("")
    const [error, setError] = useState("")
    const [verificando, setVerificando] = useState(false)
    const [entrandoDueno, setEntrandoDueno] = useState(false)

    // La nómina NO se muestra: solo se consulta si el negocio ya tiene
    // empleados para habilitar (o cerrar) el acceso inicial del dueño.
    const cargarNomina = useCallback(async () => {
        setCargando(true)
        setError("")
        try {
            const res = await api.getEmpleadosLogin()
            setHayEmpleados(res.hay_empleados)
        } catch (e) {
            setHayEmpleados(null)
            setError(e instanceof Error ? e.message : "No se pudo verificar la nómina")
        } finally {
            setCargando(false)
        }
    }, [])

    useEffect(() => {
        void cargarNomina()
    }, [cargarNomina])

    const logoSrc = tenant?.logo || "/logo.png"
    const empresa = tenant?.empresa || "Nezzura Digital"

    async function verificar() {
        if (verificando || !hayEmpleados) return
        // El backend acepta PIN legacy de 4–5 y exige 6 en los nuevos; en el
        // login se deja teclear de 4 a 6 y el servidor decide quién es.
        if (!/^\d{4,6}$/.test(pin)) {
            setError("El PIN tiene entre 4 y 6 dígitos")
            return
        }
        setVerificando(true)
        setError("")
        const res = await entrar(pin)
        setVerificando(false)
        if (!res.ok) {
            setError(res.mensaje || "PIN incorrecto")
            setPin("")
        }
    }

    async function handleEntrarComoDueno() {
        if (entrandoDueno) return
        setEntrandoDueno(true)
        setError("")
        const res = await entrarComoDueno()
        setEntrandoDueno(false)
        if (!res.ok) setError(res.mensaje || "No se pudo entrar como dueño")
    }

    // Teclado físico en desktop: dígitos para capturar el PIN, Retroceso para
    // borrar uno, Supr/Esc para limpiar y Enter para confirmar. Se ignora si
    // hay modificadores (Ctrl/Alt/Cmd) para no secuestrar atajos del navegador.
    useEffect(() => {
        function alPresionar(e: KeyboardEvent) {
            if (e.ctrlKey || e.metaKey || e.altKey) return
            if (hayEmpleados !== true) return
            if (e.key >= "0" && e.key <= "9" && e.key.length === 1) {
                e.preventDefault()
                pulsar(e.key)
                return
            }
            if (e.key === "Backspace") {
                e.preventDefault()
                setError("")
                setPin(p => p.slice(0, -1))
                return
            }
            if (e.key === "Delete" || e.key === "Escape") {
                e.preventDefault()
                setError("")
                setPin("")
                return
            }
            if (e.key === "Enter") {
                e.preventDefault()
                void verificar()
            }
        }
        window.addEventListener("keydown", alPresionar)
        return () => window.removeEventListener("keydown", alPresionar)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pin, verificando, hayEmpleados])

    function pulsar(tecla: string) {
        setError("")
        if (tecla === "C") {
            setPin("")
            return
        }
        if (tecla === "⌫") {
            setPin(p => p.slice(0, -1))
            return
        }
        setPin(p => (p.length >= 6 ? p : p + tecla))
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
                {/* ── Encabezado del negocio ── */}
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, marginBottom: 22 }}>
                    <img
                        src={logoSrc}
                        alt={empresa}
                        style={{ width: 72, height: 72, borderRadius: "50%", objectFit: "cover", border: "3px solid var(--primary-soft)", background: "#fff" }}
                    />
                    <p style={{ margin: 0, fontSize: "0.72rem", fontWeight: 800, letterSpacing: 1.2, textTransform: "uppercase", color: "var(--text-muted)" }}>
                        {empresa}
                    </p>
                    <h1 style={{ margin: 0, fontSize: "1.35rem", fontWeight: 800, color: "var(--text-main)", textAlign: "center" }}>
                        Ingresa tu PIN
                    </h1>
                    <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-muted)", textAlign: "center" }}>
                        Escribe tu PIN para entrar.
                    </p>
                </div>

                {cargando ? (
                    <CargandoBloque mensaje="Preparando acceso…" compacto />
                ) : hayEmpleados === null ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                        {error && (
                            <p style={{ margin: 0, textAlign: "center", fontSize: "0.78rem", fontWeight: 700, color: "#b71c1c" }}>
                                {error}
                            </p>
                        )}
                        <button
                            type="button"
                            onClick={() => void cargarNomina()}
                            className="btn-primary"
                            style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
                        >
                            <Icon name="RefreshCw" size={17} color="#fff" /> Reintentar
                        </button>
                    </div>
                ) : !hayEmpleados ? (
                    <>
                        <button
                            onClick={() => void handleEntrarComoDueno()}
                            disabled={entrandoDueno}
                            className="btn-primary"
                            style={{
                                width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                                opacity: entrandoDueno ? 0.6 : 1,
                            }}
                        >
                            <Icon name="KeyRound" size={17} color="#fff" />
                            {entrandoDueno ? "Entrando…" : "Entrar como dueño"}
                        </button>
                        <p style={{ margin: "10px 0 0", fontSize: "0.7rem", color: "var(--text-muted)", textAlign: "center", fontWeight: 600 }}>
                            Acceso inicial sin PIN: solo está disponible mientras el negocio aún no tiene empleados.
                            Al crear al dueño con su PIN, este acceso se cierra.
                        </p>
                        {error && (
                            <p style={{ margin: "12px 0 0", textAlign: "center", fontSize: "0.78rem", fontWeight: 700, color: "#b71c1c" }}>
                                {error}
                            </p>
                        )}
                    </>
                ) : (
                    <>
                        {/* Indicador de dígitos (no muestra el PIN) */}
                        <div style={{ display: "flex", justifyContent: "center", gap: 10, marginBottom: 8, minHeight: 32 }}>
                            {Array.from({ length: 6 }).map((_, i) => (
                                <span key={i} style={{
                                    width: 14, height: 14, borderRadius: "50%",
                                    background: i < pin.length ? "var(--primary-mid)" : "var(--border-primary)",
                                    transition: "background 0.12s",
                                }} />
                            ))}
                        </div>
                        <p style={{ margin: "0 0 12px", textAlign: "center", fontSize: "0.75rem", fontWeight: 700, color: error ? "#b71c1c" : "var(--text-muted)", minHeight: 18 }}>
                            {error || "PIN de 6 dígitos (los PIN anteriores de 4 a 5 siguen funcionando)"}
                        </p>

                        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginBottom: 14 }}>
                            {TECLAS.map(t => (
                                <button
                                    key={t}
                                    type="button"
                                    onClick={() => pulsar(t)}
                                    aria-label={t === "C" ? "Borrar PIN" : t === "⌫" ? "Regresar un dígito" : `Dígito ${t}`}
                                    style={{
                                        padding: "14px 0", borderRadius: 12,
                                        border: "1px solid var(--border-primary)",
                                        background: t === "C" || t === "⌫" ? "var(--bg-card2)" : "var(--bg-card)",
                                        color: "var(--text-main)",
                                        fontSize: t === "C" || t === "⌫" ? "0.9rem" : "1.15rem",
                                        fontWeight: 800, cursor: "pointer",
                                        transition: "all 0.1s",
                                    }}
                                    onMouseDown={ev => { ev.currentTarget.style.transform = "scale(0.96)" }}
                                    onMouseUp={ev => { ev.currentTarget.style.transform = "none" }}
                                    onMouseLeave={ev => { ev.currentTarget.style.transform = "none" }}
                                >
                                    {t}
                                </button>
                            ))}
                        </div>

                        <button
                            type="button"
                            onClick={() => void verificar()}
                            disabled={verificando || pin.length < 4}
                            className="btn-primary"
                            style={{
                                width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                                opacity: verificando || pin.length < 4 ? 0.55 : 1,
                                cursor: verificando || pin.length < 4 ? "not-allowed" : "pointer",
                            }}
                        >
                            <Icon name="LogIn" size={17} color="#fff" />
                            {verificando ? "Verificando…" : "Entrar"}
                        </button>
                    </>
                )}
            </div>
        </div>
    )
}
