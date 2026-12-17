"use client"
// ==============================================================================
// src/app/empleados/page.tsx
// Gestión de empleados del modo restaurante (migración 091): el dueño/gerente
// crea a sus meseros y gerentes con PIN, cambia su rol, los activa/desactiva
// o los elimina. El mesero nunca llega aquí (AppShell lo regresa al POS).
// ==============================================================================

import { useState } from "react"
import PageHeader from "@/components/ui/PageHeader"
import Icon from "@/components/ui/Icon"
import { ToastBanner } from "@/components/ui/Toast"
import ModalConfirmacion from "@/components/ui/ModalConfirmacion"
import Switch from "@/components/ui/Switch"
import ModalEmpleado from "@/components/empleados/ModalEmpleado"
import { useEmpleados } from "@/hooks/useEmpleados"
import { useEmpleado } from "@/contexts/EmpleadoContext"
import type { Empleado, RolEmpleado } from "@/types"

function iniciales(nombre: string): string {
    return nombre
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(p => p[0]?.toUpperCase() || "")
        .join("") || "?"
}

export default function EmpleadosPage() {
    const { empleados, cargando, crear, actualizar, eliminar } = useEmpleados()
    const { puedeGestionar } = useEmpleado()

    const [modal, setModal] = useState<{ visible: boolean; empleado: Empleado | null }>({ visible: false, empleado: null })
    const [eliminarTarget, setEliminarTarget] = useState<Empleado | null>(null)

    const activos = empleados.filter(e => e.activo).length

    async function guardarEmpleado(data: {
        nombre: string
        pin: string
        rol: RolEmpleado
        activo: boolean
    }): Promise<boolean> {
        if (modal.empleado) {
            const ok = await actualizar(modal.empleado.id, {
                nombre: data.nombre,
                rol: data.rol,
                activo: data.activo,
                // PIN vacío = conservar el actual (el backend ignora vacío).
                ...(data.pin ? { pin: data.pin } : {}),
            })
            if (ok) setModal({ visible: false, empleado: null })
            return ok
        }
        const ok = await crear({ nombre: data.nombre, pin: data.pin, rol: data.rol })
        if (ok) setModal({ visible: false, empleado: null })
        return ok
    }

    async function confirmarEliminar() {
        if (!eliminarTarget) return
        const id = eliminarTarget.id
        setEliminarTarget(null)
        await eliminar(id)
    }

    return (
        <div style={{ minHeight: "100vh", background: "var(--bg-app)" }}>
            <PageHeader
                gradiente="var(--gradient-1)"
                agColor="var(--ag-color-1)"
                paddingBottom="80px"
                subtitulo="EQUIPO DEL RESTAURANTE"
                subtituloClase="hidden md:block"
                subtituloStyle={{ color: "rgba(255,255,255,0.7)", fontSize: "0.75rem", fontWeight: 700, letterSpacing: 1.2, marginBottom: 4 }}
                titulo="Empleados"
                icono="Users"
                iconoColor="#fff"
                tituloClase="hidden md:flex"
                tituloStyle={{ color: "#fff", fontSize: "1.7rem", fontWeight: 800, margin: "0 0 6px", alignItems: "center", gap: 10 }}
                extra={(
                    <p style={{ color: "rgba(255,255,255,0.75)", fontSize: "0.875rem", margin: 0 }}>
                        {activos} empleado(s) activo(s) de {empleados.length} · cada uno entra en la tablet con su PIN
                    </p>
                )}
            />

            <div style={{ padding: "0 16px", marginTop: -16, position: "relative", zIndex: 2 }}>
                <ToastBanner />

                {!puedeGestionar ? (
                    <div className="card" style={{ padding: 24, textAlign: "center" }}>
                        <Icon name="ShieldCheck" size={30} color="var(--text-muted)" />
                        <p style={{ margin: "8px 0 0", fontWeight: 800, color: "var(--text-main)" }}>
                            Solo el dueño o un gerente pueden gestionar empleados
                        </p>
                        <p style={{ margin: "4px 0 0", fontSize: "0.82rem", color: "var(--text-muted)" }}>
                            Cambia a la sesión de dueño o pide a un gerente que te dé de alta.
                        </p>
                    </div>
                ) : (
                    <>
                        <div style={{
                            display: "flex", alignItems: "center", justifyContent: "space-between",
                            gap: 12, flexWrap: "wrap", marginBottom: 14,
                        }}>
                            <div>
                                <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800, color: "var(--text-main)" }}>
                                    Tu equipo
                                </h2>
                                <p style={{ margin: "2px 0 0", fontSize: "0.78rem", color: "var(--text-muted)" }}>
                                    Los meseros solo comandan, imprimen la cuenta y cobran. La cocina nunca toca el sistema: recibe el papel.
                                </p>
                            </div>
                            <button
                                className="btn-primary"
                                onClick={() => setModal({ visible: true, empleado: null })}
                                style={{ display: "inline-flex", alignItems: "center", gap: 7 }}
                            >
                                <Icon name="Plus" size={17} color="#fff" /> Nuevo empleado
                            </button>
                        </div>

                        {cargando ? (
                            <div style={{ textAlign: "center", padding: 40, color: "var(--text-muted)" }}>
                                Cargando empleados...
                            </div>
                        ) : empleados.length === 0 ? (
                            <div className="card" style={{ padding: 30, textAlign: "center" }}>
                                <Icon name="Users" size={34} color="var(--text-muted)" />
                                <p style={{ margin: "10px 0 0", fontWeight: 800, color: "var(--text-main)" }}>
                                    Aún no hay empleados
                                </p>
                                <p style={{ margin: "4px 0 0", fontSize: "0.82rem", color: "var(--text-muted)" }}>
                                    Crea a tus meseros y gerentes con su PIN. El dueño siempre puede entrar con “Entrar como dueño”.
                                </p>
                            </div>
                        ) : (
                            <div style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))",
                                gap: 12,
                            }}>
                                {empleados.map(e => (
                                    <div key={e.id} className="card fade-up" style={{
                                        padding: 16, display: "flex", flexDirection: "column", gap: 12,
                                        opacity: e.activo ? 1 : 0.68,
                                        borderTop: `4px solid ${e.rol === "gerente" ? "#6d28d9" : "var(--primary-mid)"}`,
                                    }}>
                                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                            <span style={{
                                                width: 42, height: 42, borderRadius: "50%", flexShrink: 0,
                                                background: e.rol === "gerente" ? "#ede9fe" : "var(--primary-soft)",
                                                color: e.rol === "gerente" ? "#6d28d9" : "var(--primary-dark)",
                                                display: "flex", alignItems: "center", justifyContent: "center",
                                                fontWeight: 800, fontSize: "0.9rem",
                                            }}>
                                                {iniciales(e.nombre)}
                                            </span>
                                            <div style={{ minWidth: 0, flex: 1 }}>
                                                <p style={{ margin: 0, fontWeight: 800, fontSize: "0.95rem", color: "var(--text-main)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                    {e.nombre}
                                                </p>
                                                <span style={{
                                                    display: "inline-flex", alignItems: "center", gap: 4, marginTop: 3,
                                                    fontSize: "0.62rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.6,
                                                    color: e.rol === "gerente" ? "#6d28d9" : "var(--primary-dark)",
                                                    background: e.rol === "gerente" ? "#ede9fe" : "var(--primary-soft)",
                                                    borderRadius: 6, padding: "2px 7px",
                                                }}>
                                                    <Icon name={e.rol === "gerente" ? "ShieldCheck" : "HandPlatter"} size={11} />
                                                    {e.rol === "gerente" ? "Gerente" : "Mesero"}
                                                </span>
                                            </div>
                                        </div>

                                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                                            <span style={{ fontSize: "0.74rem", fontWeight: 700, color: e.activo ? "#2e7d32" : "var(--text-muted)" }}>
                                                {e.activo ? "Activo" : "Inactivo"}
                                            </span>
                                            <Switch checked={e.activo} onChange={() => void actualizar(e.id, { activo: !e.activo })} />
                                        </div>

                                        <div style={{ display: "flex", gap: 8 }}>
                                            <button
                                                onClick={() => setModal({ visible: true, empleado: e })}
                                                style={{
                                                    flex: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6,
                                                    padding: "8px 10px", borderRadius: 10,
                                                    border: "1px solid var(--border-primary)", background: "var(--bg-card2)",
                                                    color: "var(--text-main)", fontWeight: 700, fontSize: "0.78rem", cursor: "pointer",
                                                }}
                                            >
                                                <Icon name="Pencil" size={14} /> Editar
                                            </button>
                                            <button
                                                onClick={() => setEliminarTarget(e)}
                                                title="Eliminar empleado"
                                                style={{
                                                    display: "inline-flex", alignItems: "center", justifyContent: "center",
                                                    padding: "8px 12px", borderRadius: 10,
                                                    border: "1px solid #f2b8b5", background: "#fdecea",
                                                    color: "#b71c1c", fontWeight: 700, fontSize: "0.78rem", cursor: "pointer",
                                                }}
                                            >
                                                <Icon name="Trash2" size={14} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="card" style={{ marginTop: 14, padding: "12px 16px", display: "flex", alignItems: "center", gap: 10 }}>
                            <Icon name="KeyRound" size={18} color="var(--primary-mid)" />
                            <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 600 }}>
                                El dueño no necesita empleado: en la pantalla de PIN elige <strong>“Entrar como dueño”</strong> y entra como gerente con acceso completo.
                            </p>
                        </div>
                    </>
                )}
            </div>

            {/* ── Modal alta/edición ── */}
            {modal.visible && (
                <ModalEmpleado
                    empleado={modal.empleado}
                    onGuardar={guardarEmpleado}
                    onCancelar={() => setModal({ visible: false, empleado: null })}
                />
            )}

            {/* ── Confirmación de eliminación ── */}
            {eliminarTarget && (
                <ModalConfirmacion
                    icon="Trash2"
                    iconBg="#fdecea"
                    iconColor="#b71c1c"
                    titulo="Eliminar empleado"
                    mensaje={`Se eliminará a "${eliminarTarget.nombre}" de la nómina. Si solo quieres que no entre por ahora, desactívalo en su lugar.`}
                    btnConfirmar="Sí, eliminar"
                    btnColor="#b71c1c"
                    onCancelar={() => setEliminarTarget(null)}
                    onConfirmar={() => void confirmarEliminar()}
                />
            )}
        </div>
    )
}
