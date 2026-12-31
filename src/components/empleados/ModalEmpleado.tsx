"use client"
// ==============================================================================
// src/components/empleados/ModalEmpleado.tsx
// Alta/edición de un empleado (migración 107): solo nombre, rol del catálogo
// propio y (al editar) activo/inactivo. Sin PIN ni contraseña: el acceso se
// vincula aparte con un QR y passkey desde la tarjeta del empleado.
// ==============================================================================

import { useEffect, useRef, useState } from "react"
import Icon from "@/components/ui/Icon"
import { CargandoBloque } from "@/components/ui/Loader"
import Switch from "@/components/ui/Switch"
import type { Empleado, RolTenant } from "@/types"

interface Props {
    empleado?: Empleado | null          // null/undefined = crear
    roles: RolTenant[]
    cargandoRoles?: boolean
    /** Devuelve true si guardó: la página cierra el modal al recibirlo. */
    onGuardar: (data: { nombre: string; rol_id: string; activo: boolean }) => Promise<boolean>
    onCancelar: () => void
}

export default function ModalEmpleado({
    empleado,
    roles,
    cargandoRoles = false,
    onGuardar,
    onCancelar,
}: Props) {
    const esEdicion = Boolean(empleado)
    const [nombre, setNombre] = useState(empleado?.nombre ?? "")
    const [rolId, setRolId] = useState(empleado?.rol_id ?? "")
    const [activo, setActivo] = useState(empleado?.activo ?? true)
    const [guardando, setGuardando] = useState(false)
    const [error, setError] = useState("")
    const refNombre = useRef<HTMLInputElement>(null)

    const rolElegido = roles.find(r => r.id === rolId) ?? null

    // Mantener una selección válida cuando el catálogo carga o cambia.
    useEffect(() => {
        if (!roles.length) return
        if (!roles.some(r => r.id === rolId)) {
            const defecto = roles.find(r => !r.es_propietario) ?? roles[0]
            if (defecto) setRolId(defecto.id)
        }
    }, [roles, rolId])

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
        if (!rolElegido) {
            setError("Selecciona un rol para el empleado")
            return
        }
        setError("")
        setGuardando(true)
        const ok = await onGuardar({ nombre: nombreLimpio, rol_id: rolElegido.id, activo })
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
                background: "var(--surface-card)",
                borderRadius: 20,
                padding: "28px 24px 24px",
                maxWidth: 500,
                width: "100%",
                maxHeight: "calc(100vh - 40px)",
                overflowY: "auto",
                boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
                border: "1px solid var(--border-default)",
            }}>
                <h3 style={{ margin: "0 0 4px", fontSize: "1.1rem", fontWeight: 800, color: "var(--text-primary)" }}>
                    {esEdicion ? "Editar empleado" : "Nuevo empleado"}
                </h3>
                <p style={{ margin: "0 0 16px", fontSize: "0.82rem", color: "var(--text-secondary)", lineHeight: 1.45 }}>
                    {esEdicion
                        ? "Actualiza el nombre, rol o si puede entrar. Los permisos de su rol aplican al instante en su siguiente petición."
                        : "Después de crearlo, genera un QR desde su tarjeta para vincular su teléfono con Face ID o huella."}
                </p>

                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <div>
                        <label style={{ fontSize: "0.62rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.6, display: "block", marginBottom: 4 }}>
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
                        <label style={{ fontSize: "0.62rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.6, display: "block", marginBottom: 6 }}>
                            Rol del empleado *
                        </label>
                        {cargandoRoles ? (
                            <CargandoBloque mensaje="Cargando roles…" tamano="sm" compacto style={{ padding: "8px 0" }} />
                        ) : roles.length === 0 ? (
                            <p style={{ margin: 0, fontSize: "0.78rem", color: "#b71c1c", fontWeight: 600 }}>
                                No hay roles configurados en este negocio.
                            </p>
                        ) : (
                            <>
                                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 8 }}>
                                    {roles.map(r => {
                                        const activa = rolElegido?.id === r.id
                                        return (
                                            <button
                                                key={r.id}
                                                type="button"
                                                onClick={() => setRolId(r.id)}
                                                style={{
                                                    padding: "10px 8px", borderRadius: 12, cursor: "pointer",
                                                    border: activa ? "2px solid var(--border-accent)" : "1px solid var(--border-default)",
                                                    background: activa ? "var(--primary-soft)" : "var(--surface-sunken)",
                                                    color: "var(--text-primary)",
                                                    display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
                                                }}
                                            >
                                                <Icon
                                                    name={r.es_propietario ? "ShieldCheck" : "UserRound"}
                                                    size={19}
                                                    color={activa ? "var(--text-brand)" : "var(--text-secondary)"}
                                                />
                                                <span style={{ fontWeight: 800, fontSize: "0.78rem", lineHeight: 1.2 }}>
                                                    {r.nombre}
                                                </span>
                                                {r.es_propietario && (
                                                    <span style={{ fontSize: "0.58rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.5, color: "#6d28d9" }}>
                                                        Propietario
                                                    </span>
                                                )}
                                            </button>
                                        )
                                    })}
                                </div>
                                <p style={{ margin: "8px 0 0", fontSize: "0.72rem", color: "var(--text-secondary)", lineHeight: 1.45 }}>
                                    {rolElegido?.descripcion || "Describe los permisos de este rol en Empleados → Roles."}
                                </p>
                            </>
                        )}
                    </div>

                    {esEdicion && (
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "10px 12px", borderRadius: 12, background: "var(--surface-sunken)", border: "1px solid var(--border-subtle)" }}>
                            <div>
                                <p style={{ margin: 0, fontSize: "0.82rem", fontWeight: 700, color: "var(--text-primary)" }}>Activo</p>
                                <p style={{ margin: 0, fontSize: "0.7rem", color: "var(--text-secondary)" }}>
                                    {activo ? "Puede iniciar sesión con su passkey en los teléfonos vinculados." : "No podrá iniciar sesión; sus sesiones abiertas se revocan."}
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
                        disabled={guardando || cargandoRoles || !rolElegido}
                        style={{ width: "100%", marginTop: 4, opacity: guardando || cargandoRoles || !rolElegido ? 0.6 : 1 }}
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
