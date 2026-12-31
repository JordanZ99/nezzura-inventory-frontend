"use client"
// ==============================================================================
// src/components/empleados/GestionEmpleados.tsx
// Gestión de empleados, roles configurables, vinculación de teléfonos por QR
// y dispositivos/passkeys (migración 107).
// Dos pestañas:
//   - Empleados: alta/edición sin PIN, vincular teléfono con QR de un solo uso
//     y revocar dispositivos.
//   - Roles: catálogo propio del negocio (permisos, interfaz, inicio).
// El acceso se decide por el permiso `empleados` del rol activo (dueño siempre).
// ==============================================================================

import { useMemo, useState } from "react"
import { QRCodeSVG } from "qrcode.react"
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
import { urlActualDesarrollo } from "@/lib/config"
import {
    INICIOS_ROL, permisosRolDisponibles, seccionesRolDisponibles,
} from "@/lib/roles"
import type {
    DispositivoEmpleado, Empleado, InvitacionEmpleado, NuevoRol, RolTenant,
} from "@/types"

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

export function GestionEmpleados() {
    const { puedeGestionar } = useEmpleado()
    const { mostrarMsg } = useToast()
    const esServicios = useModulo("cobros")
    const permisosVisibles = permisosRolDisponibles(esServicios)
    const seccionesVisibles = seccionesRolDisponibles(esServicios)
    // Sin permiso `empleados` no se disparan GET /empleados/ ni GET /roles/
    // (el servidor los rechaza con 403); la página muestra el aviso de acceso.
    const {
        empleados, cargando: cargandoEmpleados,
        crear: crearEmpleado, actualizar: actualizarEmpleado, eliminar: eliminarEmpleado,
        crearInvitacion, getDispositivos, revocarDispositivo,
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
    const [invitacion, setInvitacion] = useState<{ empleado: Empleado; invitacion: InvitacionEmpleado; url: string } | null>(null)
    const [creandoInvitacion, setCreandoInvitacion] = useState<string | null>(null)
    const [dispositivosModal, setDispositivosModal] = useState<{
        empleado: Empleado; lista: DispositivoEmpleado[]; cargando: boolean
    } | null>(null)
    const [revocarTarget, setRevocarTarget] = useState<{ empleadoId: string; dispositivo: DispositivoEmpleado } | null>(null)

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
        rol_id: string
        activo: boolean
    }): Promise<boolean> {
        if (modalEmpleado.empleado) {
            const ok = await actualizarEmpleado(modalEmpleado.empleado.id, {
                nombre: data.nombre,
                rol_id: data.rol_id,
                activo: data.activo,
            })
            if (ok) setModalEmpleado({ visible: false, empleado: null })
            return ok
        }
        const ok = await crearEmpleado({
            nombre: data.nombre,
            rol_id: data.rol_id,
        })
        if (ok) setModalEmpleado({ visible: false, empleado: null })
        return ok
    }

    async function abrirInvitacion(e: Empleado) {
        if (creandoInvitacion) return
        setCreandoInvitacion(e.id)
        try {
            const inv = await crearInvitacion(e.id)
            if (inv?.token) {
                const url = urlActualDesarrollo(`/vincular#t=${encodeURIComponent(inv.token)}`)
                setInvitacion({ empleado: e, invitacion: inv, url })
            }
        } finally {
            setCreandoInvitacion(null)
        }
    }

    async function abrirDispositivos(e: Empleado) {
        setDispositivosModal({ empleado: e, lista: [], cargando: true })
        const lista = await getDispositivos(e.id)
        setDispositivosModal(prev => prev && prev.empleado.id === e.id ? { ...prev, lista, cargando: false } : prev)
    }

    async function confirmarRevocarDispositivo() {
        if (!revocarTarget) return
        const { empleadoId, dispositivo } = revocarTarget
        setRevocarTarget(null)
        await revocarDispositivo(empleadoId, dispositivo.id)
        const actual = dispositivosModal
        if (actual && actual.empleado.id === empleadoId) {
            const lista = await getDispositivos(empleadoId)
            setDispositivosModal(prev => prev ? { ...prev, lista } : prev)
        }
    }

    function copiarEnlaceInvitacion() {
        if (!invitacion) return
        navigator.clipboard?.writeText(invitacion.url)
            .then(() => mostrarMsg(true, "Enlace copiado"))
            .catch(() => mostrarMsg(false, "No se pudo copiar el enlace"))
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
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <ToastBanner />

            {!puedeGestionar ? (
                    <div className="card" style={{ padding: 24, textAlign: "center" }}>
                        <Icon name="ShieldCheck" size={30} color="var(--text-secondary)" />
                        <p style={{ margin: "8px 0 0", fontWeight: 800, color: "var(--text-primary)" }}>
                            Tu rol no tiene permiso para gestionar empleados
                        </p>
                        <p style={{ margin: "4px 0 0", fontSize: "0.82rem", color: "var(--text-secondary)" }}>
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
                                    background: tab === "empleados" ? "var(--accent-fill)" : "var(--surface-card)",
                                    color: tab === "empleados" ? "var(--text-on-brand)" : "var(--text-secondary)",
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
                                    background: tab === "roles" ? "var(--accent-fill)" : "var(--surface-card)",
                                    color: tab === "roles" ? "var(--text-on-brand)" : "var(--text-secondary)",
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
                                        <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800, color: "var(--text-primary)" }}>
                                            Tu equipo
                                        </h2>
                                        <p style={{ margin: "2px 0 0", fontSize: "0.78rem", color: "var(--text-secondary)" }}>
                                            Cada empleado entra desde su teléfono con una passkey (Face ID/huella) y solo ve lo permitido por su rol.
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
                                        <Icon name="Users" size={34} color="var(--text-secondary)" />
                                        <p style={{ margin: "10px 0 0", fontWeight: 800, color: "var(--text-primary)" }}>
                                            Aún no hay empleados
                                        </p>
                                        <p style={{ margin: "4px 0 0", fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                                            Crea a tu primer empleado con su nombre y rol. Después genera un código QR desde su tarjeta para vincular su teléfono con Face ID o huella.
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
                                            const colorTexto = esPropietario ? "#6d28d9" : "var(--text-brand)"
                                            const colorFondo = esPropietario ? "#ede9fe" : "var(--primary-soft)"
                                            return (
                                                <div key={e.id} className="card fade-up" style={{
                                                    padding: 16, display: "flex", flexDirection: "column", gap: 12,
                                                    opacity: e.activo ? 1 : 0.68,
                                                    borderTop: `4px solid ${esPropietario ? "#6d28d9" : "var(--border-accent)"}`,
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
                                                            <p style={{ margin: 0, fontWeight: 800, fontSize: "0.95rem", color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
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
                                                        <span style={{ fontSize: "0.74rem", fontWeight: 700, color: e.activo ? "#2e7d32" : "var(--text-secondary)" }}>
                                                            {e.activo ? "Activo" : "Inactivo"}
                                                        </span>
                                                        <Switch checked={e.activo} onChange={() => void actualizarEmpleado(e.id, { activo: !e.activo })} />
                                                    </div>

                                                    <button
                                                        type="button"
                                                        onClick={() => void abrirInvitacion(e)}
                                                        disabled={!e.activo || creandoInvitacion === e.id}
                                                        title={e.activo ? "Generar QR de un solo uso para vincular el teléfono" : "Activa al empleado para vincular su teléfono"}
                                                        style={{
                                                            width: "100%", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6,
                                                            padding: "9px 10px", borderRadius: 10, border: "none",
                                                            background: "var(--accent-fill)", color: "var(--text-on-brand)",
                                                            fontWeight: 800, fontSize: "0.78rem",
                                                            cursor: !e.activo || creandoInvitacion === e.id ? "not-allowed" : "pointer",
                                                            opacity: !e.activo || creandoInvitacion === e.id ? 0.5 : 1,
                                                        }}
                                                    >
                                                        <Icon name="QrCode" size={15} color="var(--text-on-brand)" />
                                                        {creandoInvitacion === e.id ? "Generando…" : "Vincular teléfono (QR)"}
                                                    </button>

                                                    <div style={{ display: "flex", gap: 8 }}>
                                                        <button
                                                            type="button"
                                                            onClick={() => void abrirDispositivos(e)}
                                                            title="Ver teléfonos vinculados y revocarlos"
                                                            style={{
                                                                flex: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6,
                                                                padding: "8px 10px", borderRadius: 10,
                                                                border: "1px solid var(--border-default)", background: "var(--surface-sunken)",
                                                                color: "var(--text-primary)", fontWeight: 700, fontSize: "0.78rem", cursor: "pointer",
                                                            }}
                                                        >
                                                            <Icon name="Smartphone" size={14} /> Dispositivos
                                                        </button>
                                                        <button
                                                            onClick={() => setModalEmpleado({ visible: true, empleado: e })}
                                                            style={{
                                                                flex: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6,
                                                                padding: "8px 10px", borderRadius: 10,
                                                                border: "1px solid var(--border-default)", background: "var(--surface-sunken)",
                                                                color: "var(--text-primary)", fontWeight: 700, fontSize: "0.78rem", cursor: "pointer",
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
                                    <Icon name="ScanFace" size={18} color="var(--text-accent)" />
                                    <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                                        Cada empleado vincula su propio teléfono una sola vez escaneando el QR de su tarjeta. Después entra con Face ID o huella.
                                        La cuenta del dueño nunca se comparte. Si pierde o cambia el teléfono, revoca su dispositivo aquí mismo.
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
                                        <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800, color: "var(--text-primary)" }}>
                                            Roles del negocio
                                        </h2>
                                        <p style={{ margin: "2px 0 0", fontSize: "0.78rem", color: "var(--text-secondary)" }}>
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
                                        <Icon name="ShieldCheck" size={34} color="var(--text-secondary)" />
                                        <p style={{ margin: "10px 0 0", fontWeight: 800, color: "var(--text-primary)" }}>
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
                                                    borderTop: `4px solid ${esPropietario ? "#6d28d9" : "var(--border-accent)"}`,
                                                }}>
                                                    <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                                                        <span style={{
                                                            width: 38, height: 38, borderRadius: 12, flexShrink: 0,
                                                            display: "flex", alignItems: "center", justifyContent: "center",
                                                            background: esPropietario ? "#ede9fe" : "var(--primary-soft)",
                                                            color: esPropietario ? "#6d28d9" : "var(--text-brand)",
                                                        }}>
                                                            <Icon name={esPropietario ? "ShieldCheck" : "UserRound"} size={19} />
                                                        </span>
                                                        <div style={{ minWidth: 0, flex: 1 }}>
                                                            <p style={{ margin: 0, fontWeight: 800, fontSize: "0.95rem", color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                                {r.nombre}
                                                            </p>
                                                            <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 3 }}>
                                                                <span style={{
                                                                    fontSize: "0.6rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.5,
                                                                    color: "var(--text-secondary)", background: "var(--surface-sunken)",
                                                                    border: "1px solid var(--border-subtle)", borderRadius: 5, padding: "1px 5px",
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
                                                                    color: asignados > 0 ? "#1b5e20" : "var(--text-secondary)",
                                                                    background: asignados > 0 ? "#e8f5e9" : "var(--surface-sunken)",
                                                                    borderRadius: 5, padding: "1px 5px",
                                                                }}>
                                                                    {asignados} asignado(s)
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {r.descripcion && (
                                                        <p style={{ margin: 0, fontSize: "0.76rem", color: "var(--text-secondary)", lineHeight: 1.4 }}>
                                                            {r.descripcion}
                                                        </p>
                                                    )}

                                                    <div>
                                                        <p style={{ margin: "0 0 4px", fontSize: "0.62rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.5 }}>
                                                            Permisos
                                                        </p>
                                                        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                                                            {permisosActivos.length === 0 ? (
                                                                <span style={{ fontSize: "0.72rem", color: "var(--text-secondary)" }}>Sin permisos activos</span>
                                                            ) : permisosActivos.map(p => (
                                                                <span key={p.clave} style={{
                                                                    fontSize: "0.66rem", fontWeight: 700, color: "var(--text-brand)",
                                                                    background: "var(--primary-soft)", borderRadius: 6, padding: "2px 6px",
                                                                }}>
                                                                    {p.nombre}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <p style={{ margin: "0 0 3px", fontSize: "0.62rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.5 }}>
                                                            Menú e inicio
                                                        </p>
                                                        <p style={{ margin: 0, fontSize: "0.72rem", color: "var(--text-primary)", fontWeight: 600, lineHeight: 1.4 }}>
                                                            {secciones.length ? secciones.join(" → ") : "Sin secciones visibles"}
                                                        </p>
                                                        <p style={{ margin: "2px 0 0", fontSize: "0.68rem", color: "var(--text-secondary)" }}>
                                                            Inicia en: {nombreInicio(r.inicio)}
                                                        </p>
                                                    </div>

                                                    <div style={{ display: "flex", gap: 8, marginTop: "auto" }}>
                                                        <button
                                                            onClick={() => setModalRol({ visible: true, rol: r })}
                                                            style={{
                                                                flex: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6,
                                                                padding: "8px 10px", borderRadius: 10,
                                                                border: "1px solid var(--border-default)", background: "var(--surface-sunken)",
                                                                color: "var(--text-primary)", fontWeight: 700, fontSize: "0.78rem", cursor: "pointer",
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
                                                        <p style={{ margin: 0, fontSize: "0.68rem", color: "var(--text-secondary)", fontWeight: 600 }}>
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

            {/* ── Modal alta/edición de empleado ── */}
            {modalEmpleado.visible && (
                <ModalEmpleado
                    empleado={modalEmpleado.empleado}
                    roles={roles}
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

            {/* ── QR de vinculación (un solo uso, 10 minutos) ── */}
            {invitacion && (
                <div
                    onClick={e => { if (e.target === e.currentTarget) setInvitacion(null) }}
                    style={{
                        position: "fixed", inset: 0, zIndex: 9999,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        background: "var(--overlay-bg)", backdropFilter: "blur(4px)",
                        WebkitBackdropFilter: "blur(4px)", padding: 20,
                    }}
                >
                    <div
                        role="dialog" aria-modal="true" aria-label="Vincular teléfono"
                        className="fade-up"
                        style={{
                            background: "var(--surface-card)", borderRadius: 20,
                            padding: "26px 24px 22px", maxWidth: 430, width: "100%",
                            boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
                            border: "1px solid var(--border-default)", textAlign: "center",
                        }}
                    >
                        <h3 style={{ margin: "0 0 4px", fontSize: "1.1rem", fontWeight: 800, color: "var(--text-primary)" }}>
                            Vincular teléfono
                        </h3>
                        <p style={{ margin: "0 0 14px", fontSize: "0.84rem", fontWeight: 700, color: "var(--text-brand)" }}>
                            {invitacion.empleado.nombre}
                        </p>
                        <div style={{ display: "inline-block", background: "#fff", padding: 14, borderRadius: 16, border: "1px solid var(--border-subtle)" }}>
                            <QRCodeSVG value={invitacion.url} size={220} marginSize={2} />
                        </div>
                        <p style={{ margin: "14px 0 0", fontSize: "0.78rem", color: "var(--text-secondary)", lineHeight: 1.45 }}>
                            Pide al empleado que escanee este QR con la cámara de su teléfono y pulse
                            <strong> “Activar Face ID / huella”</strong>.
                        </p>
                        <p style={{ margin: "8px 0 0", fontSize: "0.72rem", color: "#b45309", fontWeight: 700 }}>
                            Vence en {invitacion.invitacion.minutos} minutos y solo sirve una vez.
                        </p>
                        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
                            <button type="button" className="btn-primary" onClick={copiarEnlaceInvitacion} style={{ flex: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                                <Icon name="Copy" size={15} color="#fff" /> Copiar enlace
                            </button>
                            <button type="button" className="btn-ghost" onClick={() => setInvitacion(null)} style={{ flex: 1 }}>
                                Cerrar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Dispositivos vinculados del empleado ── */}
            {dispositivosModal && (
                <div
                    onClick={e => { if (e.target === e.currentTarget) setDispositivosModal(null) }}
                    style={{
                        position: "fixed", inset: 0, zIndex: 9999,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        background: "var(--overlay-bg)", backdropFilter: "blur(4px)",
                        WebkitBackdropFilter: "blur(4px)", padding: 20,
                    }}
                >
                    <div
                        role="dialog" aria-modal="true" aria-label="Dispositivos vinculados"
                        className="fade-up"
                        style={{
                            background: "var(--surface-card)", borderRadius: 20,
                            padding: "26px 24px 22px", maxWidth: 480, width: "100%",
                            maxHeight: "calc(100vh - 40px)", overflowY: "auto",
                            boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
                            border: "1px solid var(--border-default)",
                        }}
                    >
                        <h3 style={{ margin: "0 0 4px", fontSize: "1.08rem", fontWeight: 800, color: "var(--text-primary)" }}>
                            Dispositivos de {dispositivosModal.empleado.nombre}
                        </h3>
                        <p style={{ margin: "0 0 14px", fontSize: "0.78rem", color: "var(--text-secondary)", lineHeight: 1.45 }}>
                            Cada passkey corresponde a un teléfono vinculado. Si se pierde o se cambia, revócala:
                            sus sesiones abiertas dejan de valer de inmediato.
                        </p>
                        {dispositivosModal.cargando ? (
                            <CargandoBloque mensaje="Cargando dispositivos…" tamano="sm" compacto />
                        ) : dispositivosModal.lista.length === 0 ? (
                            <p style={{ margin: "6px 0 14px", fontSize: "0.82rem", color: "var(--text-secondary)", textAlign: "center" }}>
                                Este empleado aún no tiene teléfonos vinculados.
                            </p>
                        ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 14 }}>
                                {dispositivosModal.lista.map(d => (
                                    <div key={d.id} style={{
                                        display: "flex", alignItems: "center", gap: 10,
                                        padding: "10px 12px", borderRadius: 12,
                                        border: "1px solid var(--border-subtle)", background: "var(--surface-sunken)",
                                    }}>
                                        <Icon name="Smartphone" size={18} color="var(--text-accent)" />
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <p style={{ margin: 0, fontSize: "0.84rem", fontWeight: 800, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                {d.nombre}
                                            </p>
                                            <p style={{ margin: "2px 0 0", fontSize: "0.68rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                                                {d.ultimo_uso_en
                                                    ? `Último uso: ${new Date(d.ultimo_uso_en).toLocaleString("es-MX")}`
                                                    : `Vinculado: ${d.creado_en ? new Date(d.creado_en).toLocaleDateString("es-MX") : "—"}`}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setRevocarTarget({ empleadoId: dispositivosModal.empleado.id, dispositivo: d })}
                                            style={{
                                                padding: "7px 10px", borderRadius: 9, border: "1px solid #f2b8b5",
                                                background: "#fdecea", color: "#b71c1c", fontWeight: 800,
                                                fontSize: "0.72rem", cursor: "pointer",
                                            }}
                                        >
                                            Revocar
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                        <button type="button" className="btn-ghost" onClick={() => setDispositivosModal(null)} style={{ width: "100%" }}>
                            Cerrar
                        </button>
                    </div>
                </div>
            )}

            {/* ── Confirmación de revocar dispositivo ── */}
            {revocarTarget && (
                <ModalConfirmacion
                    icon="Smartphone"
                    iconBg="#fdecea"
                    iconColor="#b71c1c"
                    titulo="Revocar dispositivo"
                    mensaje={`Se cerrará la sesión de "${revocarTarget.dispositivo.nombre}" y esa passkey ya no podrá entrar. El empleado tendrá que vincular un teléfono de nuevo con un QR.`}
                    btnConfirmar="Sí, revocar"
                    btnColor="#b71c1c"
                    onCancelar={() => setRevocarTarget(null)}
                    onConfirmar={() => void confirmarRevocarDispositivo()}
                />
            )}
        </div>
    )
}
