"use client"
// ==============================================================================
// src/components/empleados/ModalEmpleado.tsx
// Alta/edición de un empleado (migraciones 091/092/094): nombre, rol del
// catálogo propio del tenant, PIN de exactamente 6 dígitos y, al editar,
// activo/inactivo.
// El PRIMER empleado del negocio queda forzado al rol propietario (dueño):
// así siempre existe alguien que pueda recuperar el acceso.
// En edición el PIN vacío conserva el actual (no se puede "leer" el viejo:
// solo se reemplaza). Los PIN legacy de 4–5 dígitos siguen validando hasta
// que se cambian por uno nuevo de 6.
// ==============================================================================

import { useEffect, useRef, useState } from "react"
import Icon from "@/components/ui/Icon"
import Switch from "@/components/ui/Switch"
import type { Empleado, RolTenant } from "@/types"

interface Props {
    empleado?: Empleado | null          // null/undefined = crear
    roles: RolTenant[]
    /** true cuando aún no hay ningún empleado en el negocio (alta inicial). */
    esPrimerEmpleado?: boolean
    cargandoRoles?: boolean
    /** Devuelve true si guardó: la página cierra el modal al recibirlo. */
    onGuardar: (data: { nombre: string; pin: string; rol_id: string; activo: boolean }) => Promise<boolean>
    onCancelar: () => void
}

export default function ModalEmpleado({
    empleado,
    roles,
    esPrimerEmpleado = false,
    cargandoRoles = false,
    onGuardar,
    onCancelar,
}: Props) {
    const esEdicion = Boolean(empleado)
    const forzarPropietario = esPrimerEmpleado && !esEdicion
    const [nombre, setNombre] = useState(empleado?.nombre ?? "")
    const [rolId, setRolId] = useState(empleado?.rol_id ?? "")
    const [pin, setPin] = useState("")
    const [activo, setActivo] = useState(empleado?.activo ?? true)
    const [guardando, setGuardando] = useState(false)
    const [error, setError] = useState("")
    const refNombre = useRef<HTMLInputElement>(null)

    const rolPropietario = roles.find(r => r.es_propietario) ?? null
    const rolForzado = forzarPropietario ? rolPropietario : null
    const rolElegido = rolForzado ?? roles.find(r => r.id === rolId) ?? null

    // Mantener una selección válida cuando el catálogo carga o cambia.
    useEffect(() => {
        if (!roles.length) return
        if (forzarPropietario) {
            if (rolPropietario && rolId !== rolPropietario.id) setRolId(rolPropietario.id)
            return
        }
        if (!roles.some(r => r.id === rolId)) {
            const defecto = roles.find(r => !r.es_propietario) ?? roles[0]
            if (defecto) setRolId(defecto.id)
        }
    }, [roles, rolId, forzarPropietario, rolPropietario])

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
            setError("Define un PIN de 6 dígitos para entrar en la tablet")
            return
        }
        if (pinLimpio && !/^\d{6}$/.test(pinLimpio)) {
            setError("El PIN debe tener exactamente 6 dígitos (solo números)")
            return
        }
        if (!rolElegido) {
            setError("Selecciona un rol para el empleado")
            return
        }
        setError("")
        setGuardando(true)
        const ok = await onGuardar({ nombre: nombreLimpio, pin: pinLimpio, rol_id: rolElegido.id, activo })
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
                maxWidth: 500,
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
                        ? "Actualiza el nombre, rol, PIN o si puede entrar en la tablet. Cambiar PIN o rol cierra sus sesiones abiertas."
                        : "Con su PIN de 6 dígitos entra en la tablet del negocio y solo puede hacer lo que su rol permite."}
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
                            Rol del empleado *
                        </label>
                        {forzarPropietario && (
                            <div style={{
                                marginBottom: 8, padding: "8px 10px", borderRadius: 10,
                                background: "#fff8e1", border: "1px solid #f3d27a",
                                display: "flex", alignItems: "flex-start", gap: 7,
                            }}>
                                <Icon name="ShieldCheck" size={15} color="#8a5a00" />
                                <p style={{ margin: 0, fontSize: "0.72rem", color: "#6b4a00", fontWeight: 600, lineHeight: 1.4 }}>
                                    El primer empleado debe ser el dueño: así siempre queda alguien que pueda recuperar el acceso.
                                </p>
                            </div>
                        )}
                        {cargandoRoles ? (
                            <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--text-muted)" }}>
                                Cargando roles…
                            </p>
                        ) : roles.length === 0 ? (
                            <p style={{ margin: 0, fontSize: "0.78rem", color: "#b71c1c", fontWeight: 600 }}>
                                No hay roles configurados en este negocio.
                            </p>
                        ) : (
                            <>
                                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 8 }}>
                                    {roles.map(r => {
                                        const activa = rolElegido?.id === r.id
                                        const deshabilitada = forzarPropietario && !r.es_propietario
                                        return (
                                            <button
                                                key={r.id}
                                                type="button"
                                                disabled={deshabilitada}
                                                onClick={() => setRolId(r.id)}
                                                style={{
                                                    padding: "10px 8px", borderRadius: 12,
                                                    cursor: deshabilitada ? "not-allowed" : "pointer",
                                                    opacity: deshabilitada ? 0.42 : 1,
                                                    border: activa ? "2px solid var(--primary-mid)" : "1px solid var(--border-primary)",
                                                    background: activa ? "var(--primary-soft)" : "var(--bg-card2)",
                                                    color: "var(--text-main)",
                                                    display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
                                                }}
                                            >
                                                <Icon
                                                    name={r.es_propietario ? "ShieldCheck" : "UserRound"}
                                                    size={19}
                                                    color={activa ? "var(--primary-dark)" : "var(--text-muted)"}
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
                                <p style={{ margin: "8px 0 0", fontSize: "0.72rem", color: "var(--text-muted)", lineHeight: 1.45 }}>
                                    {rolElegido?.descripcion || "Describe los permisos de este rol en Empleados → Roles."}
                                </p>
                            </>
                        )}
                    </div>

                    <div>
                        <label style={{ fontSize: "0.62rem", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: 0.6, display: "block", marginBottom: 4 }}>
                            {esEdicion ? "Nuevo PIN (opcional)" : "PIN (6 dígitos) *"}
                        </label>
                        <input
                            type="password"
                            inputMode="numeric"
                            value={pin}
                            onChange={e => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                            onKeyDown={e => e.key === "Enter" && void guardar()}
                            placeholder={esEdicion ? "Dejar vacío para conservar el PIN actual" : "Ej. 123456"}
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
