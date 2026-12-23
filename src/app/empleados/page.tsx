"use client"
// ==============================================================================
// src/app/empleados/page.tsx
// Gestión de empleados y roles configurables por tenant (migraciones 091/092).
// Dos pestañas:
//   - Empleados: nómina con PIN; el primer empleado debe ser el dueño.
//   - Roles: catálogo propio del negocio (nombre, permisos, interfaz ordenada
//     y pantalla de inicio). El rol propietario no se elimina y un rol con
//     empleados asignados tampoco.
// El acceso a la página se decide por el permiso `empleados` del rol activo.
// ==============================================================================

import { useMemo, useState } from "react"
import PageHeader from "@/components/ui/PageHeader"
import Icon from "@/components/ui/Icon"
import { CargandoBloque } from "@/components/ui/Loader"
import { ToastBanner, useToast } from "@/components/ui/Toast"
import ModalConfirmacion from "@/components/ui/ModalConfirmacion"
import Switch from "@/components/ui/Switch"
import ModalEmpleado from "@/components/empleados/ModalEmpleado"
import ModalRol from "@/components/empleados/ModalRol"
import { useEmpleados } from "@/hooks/useEmpleados"
import { useRoles } from "@/hooks/useRoles"
import { useModulo } from "@/hooks/useModulo"
import { useEmpleado } from "@/contexts/EmpleadoContext"
import {
    INICIOS_ROL, permisosRolDisponibles, seccionesRolDisponibles,
} from "@/lib/roles"
import type { Empleado, NuevoRol, RolTenant } from "@/types"

type Tab = "empleados" | "roles"

function iniciales(nombre: string): string {
    return nombre
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(p => p[0]?.toUpperCase() || "")
        .join("") || "?"
}

function nombreRol(e: Empleado): string {
    return e.rol_nombre || e.rol_clave || (e.es_propietario ? "Dueño" : "Empleado")
}

function nombreInicio(ruta: string): string {
    return INICIOS_ROL.find(i => i.ruta === ruta)?.nombre ?? ruta
}

export default function EmpleadosPage() {
    const { puedeGestionar, empleado, salir } = useEmpleado()
    const { mostrarMsg } = useToast()
    const esServicios = useModulo("cobros")
    const permisosVisibles = permisosRolDisponibles(esServicios)
    const seccionesVisibles = seccionesRolDisponibles(esServicios)
    // Sin permiso `empleados` no se disparan GET /empleados/ ni GET /roles/
    // (el servidor los rechaza con 403); la página muestra el aviso de acceso.
    const {
        empleados, cargando: cargandoEmpleados,
        crear: crearEmpleado, actualizar: actualizarEmpleado, eliminar: eliminarEmpleado,
    } = useEmpleados({ enabled: puedeGestionar })
    const {
        roles, cargando: cargandoRoles,
        crear: crearRol, actualizar: actualizarRol, eliminar: eliminarRol,
    } = useRoles({ enabled: puedeGestionar })

    const [tab, setTab] = useState<Tab>("empleados")
    const [modalEmpleado, setModalEmpleado] = useState<{ visible: boolean; empleado: Empleado | null }>({ visible: false, empleado: null })
    const [modalRol, setModalRol] = useState<{ visible: boolean; rol: RolTenant | null }>({ visible: false, rol: null })
    const [eliminarTarget, setEliminarTarget] = useState<Empleado | null>(null)
    const [eliminarRolTarget, setEliminarRolTarget] = useState<RolTenant | null>(null)

    const activos = empleados.filter(e => e.activo).length

    const conteoPorRol = useMemo(() => {
        const mapa = new Map<string, number>()
        for (const e of empleados) {
            if (e.rol_id) mapa.set(e.rol_id, (mapa.get(e.rol_id) ?? 0) + 1)
        }
        return mapa
    }, [empleados])

    // ── Empleados ──

    async function guardarEmpleado(data: {
        nombre: string
        pin: string
        rol_id: string
        activo: boolean
    }): Promise<boolean> {
        if (modalEmpleado.empleado) {
            const ok = await actualizarEmpleado(modalEmpleado.empleado.id, {
                nombre: data.nombre,
                rol_id: data.rol_id,
                activo: data.activo,
                // PIN vacío = conservar el actual (el backend ignora vacío).
                ...(data.pin ? { pin: data.pin } : {}),
            })
            if (ok) setModalEmpleado({ visible: false, empleado: null })
            return ok
        }
        const ok = await crearEmpleado({
            nombre: data.nombre,
            pin: data.pin,
            rol_id: data.rol_id,
        })
        if (ok) setModalEmpleado({ visible: false, empleado: null })
        // Bootstrap (acceso sin PIN con 0 empleados): al crear el primer
        // empleado, la sesión en memoria se cierra para que la tablet pida
        // el PIN recién creado en las siguientes acciones protegidas.
        if (ok && empleado?.esDueno && empleado.id === null) {
            await salir()
            mostrarMsg(true, "Primer empleado creado. Entra ahora con su nombre y PIN.")
        }
        return ok
    }

    async function confirmarEliminarEmpleado() {
        if (!eliminarTarget) return
        const id = eliminarTarget.id
        setEliminarTarget(null)
        await eliminarEmpleado(id)
    }

    // ── Roles ──

    async function guardarRol(data: NuevoRol): Promise<boolean> {
        const editando = modalRol.rol
        const ok = editando
            ? await actualizarRol(editando.id, {
                nombre: data.nombre,
                descripcion: data.descripcion,
                permisos: data.permisos,
                interfaz: data.interfaz,
                inicio: data.inicio,
            })
            : await crearRol(data)
        if (ok) setModalRol({ visible: false, rol: null })
        return ok
    }

    async function confirmarEliminarRol() {
        if (!eliminarRolTarget) return
        const id = eliminarRolTarget.id
        setEliminarRolTarget(null)
        await eliminarRol(id)
    }

    return (
        <div style={{ minHeight: "100vh", background: "var(--bg-app)" }}>
            <PageHeader
                gradiente="var(--gradient-1)"
                agColor="var(--ag-color-1)"
                paddingBottom="80px"
                subtitulo="EQUIPO Y ROLES DEL NEGOCIO"
                subtituloClase="hidden md:block"
                subtituloStyle={{ color: "rgba(255,255,255,0.7)", fontSize: "0.75rem", fontWeight: 700, letterSpacing: 1.2, marginBottom: 4 }}
                titulo="Empleados"
                icono="Users"
                iconoColor="#fff"
                tituloClase="hidden md:flex"
                tituloStyle={{ color: "#fff", fontSize: "1.7rem", fontWeight: 800, margin: "0 0 6px", alignItems: "center", gap: 10 }}
                extra={(
                    <p style={{ color: "rgba(255,255,255,0.75)", fontSize: "0.875rem", margin: 0 }}>
                        {activos} empleado(s) activo(s) de {empleados.length} · cada uno entra con su PIN y su rol decide qué ve
                    </p>
                )}
            />

            <div style={{ padding: "0 16px", marginTop: -16, position: "relative", zIndex: 2 }}>
                <ToastBanner />

                {!puedeGestionar ? (
                    <div className="card" style={{ padding: 24, textAlign: "center" }}>
                        <Icon name="ShieldCheck" size={30} color="var(--text-muted)" />
                        <p style={{ margin: "8px 0 0", fontWeight: 800, color: "var(--text-main)" }}>
                            Tu rol no tiene permiso para gestionar empleados
                        </p>
                        <p style={{ margin: "4px 0 0", fontSize: "0.82rem", color: "var(--text-muted)" }}>
                            Pide al dueño que active el permiso “Empleados” en tu rol o que te asigne uno con acceso.
                        </p>
                    </div>
                ) : (
                    <>
                        {/* ── Pestañas Empleados | Roles ── */}
                        <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
                            <button
                                onClick={() => setTab("empleados")}
                                style={{
                                    display: "inline-flex", alignItems: "center", gap: 7,
                                    padding: "10px 18px", borderRadius: 12, border: "none", cursor: "pointer",
                                    fontWeight: 800, fontSize: "0.84rem",
                                    background: tab === "empleados" ? "var(--primary-mid)" : "var(--bg-card)",
                                    color: tab === "empleados" ? "#fff" : "var(--text-muted)",
                                    boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
                                }}
                            >
                                <Icon name="Users" size={16} /> Empleados ({empleados.length})
                            </button>
                            <button
                                onClick={() => setTab("roles")}
                                style={{
                                    display: "inline-flex", alignItems: "center", gap: 7,
                                    padding: "10px 18px", borderRadius: 12, border: "none", cursor: "pointer",
                                    fontWeight: 800, fontSize: "0.84rem",
                                    background: tab === "roles" ? "var(--primary-mid)" : "var(--bg-card)",
                                    color: tab === "roles" ? "#fff" : "var(--text-muted)",
                                    boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
                                }}
                            >
                                <Icon name="ShieldCheck" size={16} /> Roles ({roles.length})
                            </button>
                        </div>

                        {tab === "empleados" ? (
                            /* ════════ PESTAÑA EMPLEADOS ════════ */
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
                                            Cada empleado entra con su PIN y sólo ve las secciones y acciones permitidas por su rol.
                                        </p>
                                    </div>
                                    <button
                                        className="btn-primary"
                                        onClick={() => setModalEmpleado({ visible: true, empleado: null })}
                                        disabled={cargandoRoles || roles.length === 0}
                                        style={{ display: "inline-flex", alignItems: "center", gap: 7, opacity: cargandoRoles || roles.length === 0 ? 0.6 : 1 }}
                                    >
                                        <Icon name="Plus" size={17} color="#fff" /> Nuevo empleado
                                    </button>
                                </div>

                                {cargandoEmpleados ? (
                                    <CargandoBloque mensaje="Cargando empleados…" tamano="lg" style={{ padding: 40 }} />
                                ) : empleados.length === 0 ? (
                                    <div className="card" style={{ padding: 30, textAlign: "center" }}>
                                        <Icon name="Users" size={34} color="var(--text-muted)" />
                                        <p style={{ margin: "10px 0 0", fontWeight: 800, color: "var(--text-main)" }}>
                                            Aún no hay empleados
                                        </p>
                                        <p style={{ margin: "4px 0 0", fontSize: "0.82rem", color: "var(--text-muted)" }}>
                                            El primer empleado debe ser el dueño: así siempre queda alguien que pueda recuperar el acceso.
                                            Después podrás agregar al resto del equipo con roles como Mesero, Gerente o los que crees.
                                        </p>
                                    </div>
                                ) : (
                                    <div style={{
                                        display: "grid",
                                        gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))",
                                        gap: 12,
                                    }}>
                                        {empleados.map(e => {
                                            const esPropietario = Boolean(e.es_propietario)
                                            const colorTexto = esPropietario ? "#6d28d9" : "var(--primary-dark)"
                                            const colorFondo = esPropietario ? "#ede9fe" : "var(--primary-soft)"
                                            return (
                                                <div key={e.id} className="card fade-up" style={{
                                                    padding: 16, display: "flex", flexDirection: "column", gap: 12,
                                                    opacity: e.activo ? 1 : 0.68,
                                                    borderTop: `4px solid ${esPropietario ? "#6d28d9" : "var(--primary-mid)"}`,
                                                }}>
                                                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                                        <span style={{
                                                            width: 42, height: 42, borderRadius: "50%", flexShrink: 0,
                                                            background: colorFondo, color: colorTexto,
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
                                                                color: colorTexto, background: colorFondo,
                                                                borderRadius: 6, padding: "2px 7px",
                                                            }}>
                                                                <Icon name={esPropietario ? "ShieldCheck" : "UserRound"} size={11} />
                                                                {nombreRol(e)}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                                                        <span style={{ fontSize: "0.74rem", fontWeight: 700, color: e.activo ? "#2e7d32" : "var(--text-muted)" }}>
                                                            {e.activo ? "Activo" : "Inactivo"}
                                                        </span>
                                                        <Switch checked={e.activo} onChange={() => void actualizarEmpleado(e.id, { activo: !e.activo })} />
                                                    </div>

                                                    <div style={{ display: "flex", gap: 8 }}>
                                                        <button
                                                            onClick={() => setModalEmpleado({ visible: true, empleado: e })}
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
                                            )
                                        })}
                                    </div>
                                )}

                                <div className="card" style={{ marginTop: 14, padding: "12px 16px", display: "flex", alignItems: "center", gap: 10 }}>
                                    <Icon name="KeyRound" size={18} color="var(--primary-mid)" />
                                    <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 600 }}>
                                        El dueño también entra con su PIN eligiendo su nombre en la pantalla de empleado.
                                        El acceso directo sin PIN sólo existe en la configuración inicial, cuando aún no hay empleados.
                                    </p>
                                </div>
                            </>
                        ) : (
                            /* ════════ PESTAÑA ROLES ════════ */
                            <>
                                <div style={{
                                    display: "flex", alignItems: "center", justifyContent: "space-between",
                                    gap: 12, flexWrap: "wrap", marginBottom: 14,
                                }}>
                                    <div>
                                        <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800, color: "var(--text-main)" }}>
                                            Roles del negocio
                                        </h2>
                                        <p style={{ margin: "2px 0 0", fontSize: "0.78rem", color: "var(--text-muted)" }}>
                                            Crea roles propios, ajusta sus permisos, ordena su menú y elige su pantalla de inicio.
                                        </p>
                                    </div>
                                    <button
                                        className="btn-primary"
                                        onClick={() => setModalRol({ visible: true, rol: null })}
                                        style={{ display: "inline-flex", alignItems: "center", gap: 7 }}
                                    >
                                        <Icon name="Plus" size={17} color="#fff" /> Nuevo rol
                                    </button>
                                </div>

                                {cargandoRoles ? (
                                    <CargandoBloque mensaje="Cargando roles…" tamano="lg" style={{ padding: 40 }} />
                                ) : roles.length === 0 ? (
                                    <div className="card" style={{ padding: 30, textAlign: "center" }}>
                                        <Icon name="ShieldCheck" size={34} color="var(--text-muted)" />
                                        <p style={{ margin: "10px 0 0", fontWeight: 800, color: "var(--text-main)" }}>
                                            Aún no hay roles configurados
                                        </p>
                                    </div>
                                ) : (
                                    <div style={{
                                        display: "grid",
                                        gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))",
                                        gap: 12,
                                    }}>
                                        {roles.map(r => {
                                            const asignados = conteoPorRol.get(r.id) ?? 0
                                            const permisosActivos = permisosVisibles.filter(p => r.permisos?.[p.clave])
                                            const secciones = r.interfaz
                                                .map(s => seccionesVisibles.find(def => def.clave === s)?.nombre ?? s)
                                            const esPropietario = r.es_propietario
                                            const puedeEliminar = !esPropietario && asignados === 0
                                            return (
                                                <div key={r.id} className="card fade-up" style={{
                                                    padding: 16, display: "flex", flexDirection: "column", gap: 10,
                                                    borderTop: `4px solid ${esPropietario ? "#6d28d9" : "var(--primary-mid)"}`,
                                                }}>
                                                    <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                                                        <span style={{
                                                            width: 38, height: 38, borderRadius: 12, flexShrink: 0,
                                                            display: "flex", alignItems: "center", justifyContent: "center",
                                                            background: esPropietario ? "#ede9fe" : "var(--primary-soft)",
                                                            color: esPropietario ? "#6d28d9" : "var(--primary-dark)",
                                                        }}>
                                                            <Icon name={esPropietario ? "ShieldCheck" : "UserRound"} size={19} />
                                                        </span>
                                                        <div style={{ minWidth: 0, flex: 1 }}>
                                                            <p style={{ margin: 0, fontWeight: 800, fontSize: "0.95rem", color: "var(--text-main)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                                {r.nombre}
                                                            </p>
                                                            <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 3 }}>
                                                                <span style={{
                                                                    fontSize: "0.6rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.5,
                                                                    color: "var(--text-muted)", background: "var(--bg-card2)",
                                                                    border: "1px solid var(--border-light)", borderRadius: 5, padding: "1px 5px",
                                                                }}>
                                                                    clave: {r.clave}
                                                                </span>
                                                                {esPropietario && (
                                                                    <span style={{
                                                                        fontSize: "0.6rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.5,
                                                                        color: "#6d28d9", background: "#ede9fe", borderRadius: 5, padding: "1px 5px",
                                                                    }}>
                                                                        Propietario · protegido
                                                                    </span>
                                                                )}
                                                                <span style={{
                                                                    fontSize: "0.6rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.5,
                                                                    color: asignados > 0 ? "#1b5e20" : "var(--text-muted)",
                                                                    background: asignados > 0 ? "#e8f5e9" : "var(--bg-card2)",
                                                                    borderRadius: 5, padding: "1px 5px",
                                                                }}>
                                                                    {asignados} asignado(s)
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {r.descripcion && (
                                                        <p style={{ margin: 0, fontSize: "0.76rem", color: "var(--text-muted)", lineHeight: 1.4 }}>
                                                            {r.descripcion}
                                                        </p>
                                                    )}

                                                    <div>
                                                        <p style={{ margin: "0 0 4px", fontSize: "0.62rem", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: 0.5 }}>
                                                            Permisos
                                                        </p>
                                                        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                                                            {permisosActivos.length === 0 ? (
                                                                <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>Sin permisos activos</span>
                                                            ) : permisosActivos.map(p => (
                                                                <span key={p.clave} style={{
                                                                    fontSize: "0.66rem", fontWeight: 700, color: "var(--primary-dark)",
                                                                    background: "var(--primary-soft)", borderRadius: 6, padding: "2px 6px",
                                                                }}>
                                                                    {p.nombre}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <p style={{ margin: "0 0 3px", fontSize: "0.62rem", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: 0.5 }}>
                                                            Menú e inicio
                                                        </p>
                                                        <p style={{ margin: 0, fontSize: "0.72rem", color: "var(--text-main)", fontWeight: 600, lineHeight: 1.4 }}>
                                                            {secciones.length ? secciones.join(" → ") : "Sin secciones visibles"}
                                                        </p>
                                                        <p style={{ margin: "2px 0 0", fontSize: "0.68rem", color: "var(--text-muted)" }}>
                                                            Inicia en: {nombreInicio(r.inicio)}
                                                        </p>
                                                    </div>

                                                    <div style={{ display: "flex", gap: 8, marginTop: "auto" }}>
                                                        <button
                                                            onClick={() => setModalRol({ visible: true, rol: r })}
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
                                                            onClick={() => puedeEliminar && setEliminarRolTarget(r)}
                                                            disabled={!puedeEliminar}
                                                            title={
                                                                esPropietario
                                                                    ? "El rol propietario no se puede eliminar"
                                                                    : asignados > 0
                                                                        ? `No se puede eliminar: tiene ${asignados} empleado(s) asignado(s)`
                                                                        : "Eliminar rol"
                                                            }
                                                            style={{
                                                                display: "inline-flex", alignItems: "center", justifyContent: "center",
                                                                padding: "8px 12px", borderRadius: 10,
                                                                border: "1px solid #f2b8b5", background: "#fdecea",
                                                                color: "#b71c1c", fontWeight: 700, fontSize: "0.78rem",
                                                                cursor: puedeEliminar ? "pointer" : "not-allowed",
                                                                opacity: puedeEliminar ? 1 : 0.4,
                                                            }}
                                                        >
                                                            <Icon name={esPropietario ? "Lock" : "Trash2"} size={14} />
                                                        </button>
                                                    </div>
                                                    {!puedeEliminar && !esPropietario && (
                                                        <p style={{ margin: 0, fontSize: "0.68rem", color: "var(--text-muted)", fontWeight: 600 }}>
                                                            Reasigna primero a sus empleados para poder eliminar este rol.
                                                        </p>
                                                    )}
                                                </div>
                                            )
                                        })}
                                    </div>
                                )}
                            </>
                        )}
                    </>
                )}
            </div>

            {/* ── Modal alta/edición de empleado ── */}
            {modalEmpleado.visible && (
                <ModalEmpleado
                    empleado={modalEmpleado.empleado}
                    roles={roles}
                    esPrimerEmpleado={empleados.length === 0 && !modalEmpleado.empleado}
                    cargandoRoles={cargandoRoles}
                    onGuardar={guardarEmpleado}
                    onCancelar={() => setModalEmpleado({ visible: false, empleado: null })}
                />
            )}

            {/* ── Modal alta/edición de rol ── */}
            {modalRol.visible && (
                <ModalRol
                    rol={modalRol.rol}
                    onGuardar={guardarRol}
                    onCancelar={() => setModalRol({ visible: false, rol: null })}
                />
            )}

            {/* ── Confirmación de eliminación de empleado ── */}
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
                    onConfirmar={() => void confirmarEliminarEmpleado()}
                />
            )}

            {/* ── Confirmación de eliminación de rol ── */}
            {eliminarRolTarget && (
                <ModalConfirmacion
                    icon="Trash2"
                    iconBg="#fdecea"
                    iconColor="#b71c1c"
                    titulo="Eliminar rol"
                    mensaje={`Se eliminará el rol "${eliminarRolTarget.nombre}" del catálogo del negocio. No tiene empleados asignados.`}
                    btnConfirmar="Sí, eliminar rol"
                    btnColor="#b71c1c"
                    onCancelar={() => setEliminarRolTarget(null)}
                    onConfirmar={() => void confirmarEliminarRol()}
                />
            )}
        </div>
    )
}
