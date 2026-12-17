"use client"
// ==============================================================================
// src/components/mesas/LoginEmpleado.tsx
// Pantalla de entrada del EMPLEADO (migraciones 091/092/094). La tablet ya está
// autenticada como el negocio; aquí se elige quién atiende:
//   - Un empleado activo de la nómina → teclado numérico de PIN (los PIN
//     nuevos son de 6 dígitos; los legacy de 4–5 siguen validando).
//   - "Entrar como dueño" sin PIN → SOLO si el negocio aún no tiene empleados
//     (configuración inicial). Con empleados, el dueño entra con su PIN.
// La nómina mínima viene de GET /empleados/login (solo JWT, sin sesión aún).
// La cocina nunca ve esta pantalla; el cocinero trabaja del papel impreso.
// ==============================================================================

import { useEffect, useState } from "react"
import Icon from "@/components/ui/Icon"
import { useEmpleado } from "@/contexts/EmpleadoContext"
import { useTenant } from "@/contexts/TenantContext"
import { api } from "@/lib/api"
import type { EmpleadoLogin } from "@/types"

const TECLAS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "⌫"] as const

function iniciales(nombre: string): string {
    return nombre
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(p => p[0]?.toUpperCase() || "")
        .join("") || "?"
}

function nombreRol(e: Pick<EmpleadoLogin, "rol_nombre" | "es_propietario">): string {
    return e.rol_nombre || (e.es_propietario ? "Dueño" : "Empleado")
}

function estiloRolRol(e: Pick<EmpleadoLogin, "es_propietario">) {
    return e.es_propietario
        ? { color: "#6d28d9", background: "#ede9fe", icon: "ShieldCheck" as const }
        : { color: "var(--primary-dark)", background: "var(--primary-soft)", icon: "HandPlatter" as const }
}

export function LoginEmpleado() {
    const { tenant } = useTenant()
    const { entrar, entrarComoDueno } = useEmpleado()

    const [empleados, setEmpleados] = useState<EmpleadoLogin[]>([])
    const [hayEmpleados, setHayEmpleados] = useState(false)
    const [cargando, setCargando] = useState(true)
    const [seleccionado, setSeleccionado] = useState<EmpleadoLogin | null>(null)
    const [pin, setPin] = useState("")
    const [error, setError] = useState("")
    const [verificando, setVerificando] = useState(false)
    const [entrandoDueno, setEntrandoDueno] = useState(false)

    // Cargar la nómina mínima (solo JWT). No se usa useEmpleados porque ese
    // endpoint exige sesión/permiso `empleados`: justo lo que aún no hay.
    useEffect(() => {
        let vivo = true
        setCargando(true)
        api.getEmpleadosLogin()
            .then(res => {
                if (!vivo) return
                setEmpleados(res.empleados)
                setHayEmpleados(res.hay_empleados)
            })
            .catch(e => {
                if (!vivo) return
                setEmpleados([])
                setHayEmpleados(false)
                setError(e instanceof Error ? e.message : "No se pudo cargar la nómina")
            })
            .finally(() => {
                if (vivo) setCargando(false)
            })
        return () => { vivo = false }
    }, [])

    const activos = empleados
    const logoSrc = tenant?.logo || "/logo.png"
    const empresa = tenant?.empresa || "Nezzura Digital"

    // Si el empleado elegido se desactiva/borra mientras está en el teclado,
    // regresar a la selección (no dejar un PIN apuntando a nadie).
    useEffect(() => {
        if (seleccionado && !activos.some(e => e.id === seleccionado.id)) {
            setSeleccionado(null)
            setPin("")
            setError("")
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [empleados])

    function elegir(e: EmpleadoLogin) {
        setSeleccionado(e)
        setPin("")
        setError("")
    }

    function volver() {
        setSeleccionado(null)
        setPin("")
        setError("")
    }

    async function verificar() {
        if (!seleccionado || verificando) return
        // El backend acepta PIN legacy de 4–5 y exige 6 en los nuevos; en el
        // login se deja teclear de 4 a 6 y el servidor decide.
        if (!/^\d{4,6}$/.test(pin)) {
            setError("El PIN tiene entre 4 y 6 dígitos")
            return
        }
        setVerificando(true)
        setError("")
        const res = await entrar(seleccionado.id, pin)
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

    // Enter confirma el PIN cuando el teclado físico está disponible.
    useEffect(() => {
        if (!seleccionado) return
        function alPresionar(e: KeyboardEvent) {
            if (e.key === "Enter") void verificar()
            if (e.key === "Escape") volver()
        }
        window.addEventListener("keydown", alPresionar)
        return () => window.removeEventListener("keydown", alPresionar)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [seleccionado, pin, verificando])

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
        if (pin.length >= 6) return
        setPin(p => p + tecla)
    }

    const estiloSeleccionado = seleccionado ? estiloRolRol(seleccionado) : null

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
                width: "100%", maxWidth: seleccionado ? 420 : 720,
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
                        {seleccionado ? `Hola, ${seleccionado.nombre}` : "¿Quién está atendiendo?"}
                    </h1>
                    {!seleccionado && (
                        <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-muted)", textAlign: "center" }}>
                            Elige tu nombre e ingresa tu PIN para empezar.
                        </p>
                    )}
                </div>

                {!seleccionado ? (
                    <>
                        {/* ── Selector de empleado ── */}
                        {cargando ? (
                            <p style={{ textAlign: "center", color: "var(--text-muted)", fontSize: "0.85rem", padding: 18 }}>
                                Cargando empleados...
                            </p>
                        ) : activos.length === 0 ? (
                            <div style={{
                                padding: "16px 18px", borderRadius: 14, background: "var(--bg-card2)",
                                border: "1px solid var(--border-light)", marginBottom: 18, textAlign: "center",
                            }}>
                                <p style={{ margin: 0, fontSize: "0.85rem", fontWeight: 700, color: "var(--text-main)" }}>
                                    {hayEmpleados ? "No hay empleados activos" : "Todavía no hay empleados"}
                                </p>
                                <p style={{ margin: "4px 0 0", fontSize: "0.78rem", color: "var(--text-muted)" }}>
                                    {hayEmpleados
                                        ? "Pide al dueño que reactive a alguien en la sección Empleados."
                                        : "Entra como dueño y crea primero al dueño con su PIN de 6 dígitos; después podrás agregar al equipo."}
                                </p>
                            </div>
                        ) : (
                            <div style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
                                gap: 10, marginBottom: 18,
                            }}>
                                {activos.map(e => {
                                    const estilo = estiloRolRol(e)
                                    return (
                                        <button
                                            key={e.id}
                                            onClick={() => elegir(e)}
                                            style={{
                                                display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
                                                padding: "16px 10px", borderRadius: 16,
                                                border: "1px solid var(--border-primary)", background: "var(--bg-card2)",
                                                cursor: "pointer", transition: "all 0.15s",
                                            }}
                                            onMouseEnter={ev => { ev.currentTarget.style.borderColor = "var(--primary-mid)"; ev.currentTarget.style.transform = "translateY(-1px)" }}
                                            onMouseLeave={ev => { ev.currentTarget.style.borderColor = "var(--border-primary)"; ev.currentTarget.style.transform = "none" }}
                                        >
                                            <span style={{
                                                width: 48, height: 48, borderRadius: "50%",
                                                background: "var(--primary-mid)", color: "#fff",
                                                display: "flex", alignItems: "center", justifyContent: "center",
                                                fontWeight: 800, fontSize: "1rem",
                                            }}>
                                                {iniciales(e.nombre)}
                                            </span>
                                            <span style={{ fontWeight: 800, fontSize: "0.88rem", color: "var(--text-main)", textAlign: "center", lineHeight: 1.2 }}>
                                                {e.nombre}
                                            </span>
                                            <span style={{
                                                display: "inline-flex", alignItems: "center", gap: 4,
                                                fontSize: "0.64rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.6,
                                                color: estilo.color, background: estilo.background,
                                                borderRadius: 6, padding: "2px 7px",
                                            }}>
                                                <Icon name={estilo.icon} size={11} />
                                                {nombreRol(e)}
                                            </span>
                                        </button>
                                    )
                                })}
                            </div>
                        )}

                        <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "4px 0 14px" }}>
                            <div style={{ flex: 1, height: 1, background: "var(--border-light)" }} />
                            <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: 0.8 }}>
                                o
                            </span>
                            <div style={{ flex: 1, height: 1, background: "var(--border-light)" }} />
                        </div>

                        {error && (
                            <p style={{ margin: "0 0 12px", textAlign: "center", fontSize: "0.78rem", fontWeight: 700, color: "#b71c1c" }}>
                                {error}
                            </p>
                        )}

                        {!cargando && !hayEmpleados ? (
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
                            </>
                        ) : !cargando ? (
                            <div style={{
                                padding: "12px 14px", borderRadius: 12, background: "var(--bg-card2)",
                                border: "1px solid var(--border-light)", display: "flex", alignItems: "flex-start", gap: 9,
                            }}>
                                <Icon name="KeyRound" size={16} color="var(--primary-mid)" />
                                <p style={{ margin: 0, fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 600, lineHeight: 1.45 }}>
                                    El dueño también entra con su PIN: elige su nombre en la lista.
                                    El acceso directo sin PIN solo existe en la configuración inicial, cuando aún no hay empleados.
                                </p>
                            </div>
                        ) : null}
                    </>
                ) : (
                    <>
                        {/* ── Teclado PIN ── */}
                        <div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "center", marginBottom: 14 }}>
                            <button
                                onClick={volver}
                                title="Elegir otro empleado"
                                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--primary-dark)", fontWeight: 700, fontSize: "0.8rem", display: "flex", alignItems: "center", gap: 4 }}
                            >
                                <Icon name="ArrowLeft" size={16} /> Cambiar
                            </button>
                            {estiloSeleccionado && (
                                <span style={{
                                    display: "inline-flex", alignItems: "center", gap: 4,
                                    fontSize: "0.64rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.6,
                                    color: estiloSeleccionado.color, background: estiloSeleccionado.background,
                                    borderRadius: 6, padding: "3px 8px",
                                }}>
                                    <Icon name={estiloSeleccionado.icon} size={11} />
                                    {nombreRol(seleccionado)}
                                </span>
                            )}
                        </div>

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
                            {error || "Ingresa tu PIN (6 dígitos; los PIN anteriores de 4 a 5 siguen funcionando)"}
                        </p>

                        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginBottom: 14 }}>
                            {TECLAS.map(t => (
                                <button
                                    key={t}
                                    onClick={() => pulsar(t)}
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
