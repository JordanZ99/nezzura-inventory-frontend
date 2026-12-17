"use client"
// ==============================================================================
// src/components/empleados/ModalEmpleado.tsx
// Alta/edición de un empleado del restaurante (migración 091): nombre, rol
// (mesero / gerente), PIN de 4-6 dígitos y, al editar, activo/inactivo.
// En edición el PIN vacío conserva el actual (no se puede "leer" el viejo:
// solo se reemplaza).
// ==============================================================================

import { useEffect, useRef, useState } from "react"
import Icon from "@/components/ui/Icon"
import Switch from "@/components/ui/Switch"
import type { Empleado, RolEmpleado } from "@/types"

interface Props {
    empleado?: Empleado | null          // null/undefined = crear
    /** Devuelve true si guardó: la página cierra el modal al recibirlo. */
    onGuardar: (data: { nombre: string; pin: string; rol: RolEmpleado; activo: boolean }) => Promise<boolean>
    onCancelar: () => void
}

const ROLES: { valor: RolEmpleado; titulo: string; icono: "HandPlatter" | "ShieldCheck"; descripcion: string }[] = [
    {
        valor: "mesero",
        titulo: "Mesero",
        icono: "HandPlatter",
        descripcion: "Toma pedidos, envía comandas, imprime la cuenta y cobra. No ve Cocina ni Empleados y no puede cancelar órdenes.",
    },
    {
        valor: "gerente",
        titulo: "Gerente",
        icono: "ShieldCheck",
        descripcion: "Todo lo del mesero + vista de Cocina, cancelar órdenes y gestionar empleados.",
    },
]

export default function ModalEmpleado({ empleado, onGuardar, onCancelar }: Props) {
    const esEdicion = Boolean(empleado)
    const [nombre, setNombre] = useState(empleado?.nombre ?? "")
    const [rol, setRol] = useState<RolEmpleado>(empleado?.rol ?? "mesero")
    const [pin, setPin] = useState("")
    const [activo, setActivo] = useState(empleado?.activo ?? true)
    const [guardando, setGuardando] = useState(false)
    const [error, setError] = useState("")
    const refNombre = useRef<HTMLInputElement>(null)

    useEffect(() => {
        refNombre.current?.focus()
        function manejarEscape(e: KeyboardEvent) {
            if (e.key === "Escape") onCancelar()
        }
        document.addEventListener("keydown", manejarEscape)
        return () => document.removeEventListener("keydown", manejarEscape)
    }, [onCancelar])

    async function guardar() {
        if (guardando) return
        const nombreLimpio = nombre.trim()
        if (!nombreLimpio) {
            setError("El nombre del empleado es obligatorio")
            return
        }
        const pinLimpio = pin.trim()
        if (!esEdicion && !pinLimpio) {
            setError("Define un PIN de 4 a 6 dígitos para entrar en la tablet")
            return
        }
        if (pinLimpio && !/^\d{4,6}$/.test(pinLimpio)) {
            setError("El PIN debe tener entre 4 y 6 dígitos (solo números)")
            return
        }
        setError("")
        setGuardando(true)
        const ok = await onGuardar({ nombre: nombreLimpio, pin: pinLimpio, rol, activo })
        setGuardando(false)
        if (!ok) setError("No se pudo guardar el empleado. Revisa el mensaje de arriba.")
    }

    return (
        <div style={{
            position: "fixed", inset: 0, zIndex: 9999,
            display: "flex", alignItems: "center", justifyContent: "center",
            background: "var(--overlay-bg)",
            backdropFilter: "blur(4px)",
            WebkitBackdropFilter: "blur(4px)",
            padding: 20,
        }}>
            <div className="fade-up" style={{
                background: "var(--bg-card)",
                borderRadius: 20,
                padding: "28px 24px 24px",
                maxWidth: 440,
                width: "100%",
                maxHeight: "calc(100vh - 40px)",
                overflowY: "auto",
                boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
                border: "1px solid var(--border-primary)",
            }}>
                <h3 style={{ margin: "0 0 4px", fontSize: "1.1rem", fontWeight: 800, color: "var(--text-main)" }}>
                    {esEdicion ? "Editar empleado" : "Nuevo empleado"}
                </h3>
                <p style={{ margin: "0 0 16px", fontSize: "0.82rem", color: "var(--text-muted)" }}>
                    {esEdicion
                        ? "Actualiza el nombre, rol, PIN o si puede entrar en la tablet."
                        : "Con su PIN entra en la tablet del negocio y solo ve lo que su rol permite."}
                </p>

                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <div>
                        <label style={{ fontSize: "0.62rem", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: 0.6, display: "block", marginBottom: 4 }}>
                            Nombre *
                        </label>
                        <input
                            ref={refNombre}
                            type="text"
                            value={nombre}
                            onChange={e => setNombre(e.target.value)}
                            onKeyDown={e => e.key === "Enter" && void guardar()}
                            placeholder="Ej. Ana, Luis, Doña Mary…"
                            className="input-primary"
                            style={{ width: "100%", fontSize: "0.9rem" }}
                            maxLength={60}
                        />
                    </div>

                    <div>
                        <label style={{ fontSize: "0.62rem", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: 0.6, display: "block", marginBottom: 6 }}>
                            Pantalla de PIN
                        </label>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                            {ROLES.map(r => (
                                <button
                                    key={r.valor}
                                    type="button"
                                    onClick={() => setRol(r.valor)}
                                    style={{
                                        padding: "12px 10px", borderRadius: 12, cursor: "pointer",
                                        border: rol === r.valor ? "2px solid var(--primary-mid)" : "1px solid var(--border-primary)",
                                        background: rol === r.valor ? "var(--primary-soft)" : "var(--bg-card2)",
                                        color: "var(--text-main)", display: "flex", flexDirection: "column", alignItems: "center", gap: 5,
                                    }}
                                >
                                    <Icon name={r.icono} size={22} color={rol === r.valor ? "var(--primary-dark)" : "var(--text-muted)"} />
                                    <span style={{ fontWeight: 800, fontSize: "0.82rem" }}>{r.titulo}</span>
                                </button>
                            ))}
                        </div>
                        <p style={{ margin: "6px 0 0", fontSize: "0.72rem", color: "var(--text-muted)", lineHeight: 1.4 }}>
                            {ROLES.find(r => r.valor === rol)?.descripcion}
                        </p>
                    </div>

                    <div>
                        <label style={{ fontSize: "0.62rem", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: 0.6, display: "block", marginBottom: 4 }}>
                            {esEdicion ? "Nuevo PIN (opcional)" : "PIN (4 a 6 dígitos) *"}
                        </label>
                        <input
                            type="password"
                            inputMode="numeric"
                            value={pin}
                            onChange={e => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                            onKeyDown={e => e.key === "Enter" && void guardar()}
                            placeholder={esEdicion ? "Dejar vacío para conservar el PIN actual" : "Ej. 1234"}
                            className="input-primary"
                            style={{ width: "100%", fontSize: "0.95rem", letterSpacing: 3 }}
                            maxLength={6}
                            autoComplete="new-password"
                        />
                        {esEdicion && (
                            <p style={{ margin: "4px 0 0", fontSize: "0.7rem", color: "var(--text-muted)" }}>
                                Por seguridad el PIN no se puede consultar; si lo olvidó, escribe uno nuevo aquí.
                            </p>
                        )}
                    </div>

                    {esEdicion && (
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "10px 12px", borderRadius: 12, background: "var(--bg-card2)", border: "1px solid var(--border-light)" }}>
                            <div>
                                <p style={{ margin: 0, fontSize: "0.82rem", fontWeight: 700, color: "var(--text-main)" }}>Activo</p>
                                <p style={{ margin: 0, fontSize: "0.7rem", color: "var(--text-muted)" }}>
                                    {activo ? "Puede entrar en la tablet con su PIN." : "No aparece en el login de la tablet; su historial se conserva."}
                                </p>
                            </div>
                            <Switch checked={activo} onChange={() => setActivo(v => !v)} />
                        </div>
                    )}

                    {error && (
                        <p style={{ margin: 0, fontSize: "0.78rem", fontWeight: 700, color: "#b71c1c" }}>{error}</p>
                    )}

                    <button
                        className="btn-primary"
                        onClick={() => void guardar()}
                        disabled={guardando}
                        style={{ width: "100%", marginTop: 4, opacity: guardando ? 0.6 : 1 }}
                    >
                        {guardando ? "Guardando…" : esEdicion ? "Guardar cambios" : "Crear empleado"}
                    </button>
                    <button className="btn-ghost" onClick={onCancelar} style={{ width: "100%" }}>
                        Cancelar
                    </button>
                </div>
            </div>
        </div>
    )
}
