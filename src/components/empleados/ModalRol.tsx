"use client"
// ==============================================================================
// src/components/empleados/ModalRol.tsx
// Alta/edición de un rol del catálogo propio del tenant (migración 092):
// nombre, descripción, permisos funcionales, secciones de interfaz ORDENADAS
// (el orden define el menú) y pantalla de inicio. La clave sólo se define al
// crear; es_propietario/es_sistema los controla el backend y son inmutables.
// ==============================================================================

import { useEffect, useRef, useState } from "react"
import Icon from "@/components/ui/Icon"
import {
    iniciosRolDisponibles, permisosRolDisponibles, seccionesRolDisponibles,
    normalizarPermisos,
} from "@/lib/roles"
import { useModulo } from "@/hooks/useModulo"
import type {
    NuevoRol, PermisosRol, RolTenant, SeccionInterfaz,
} from "@/types"

interface Props {
    rol?: RolTenant | null           // null/undefined = crear
    onGuardar: (data: NuevoRol) => Promise<boolean>
    onCancelar: () => void
}

const CLAVE_RE = /^[a-z0-9][a-z0-9_-]{1,39}$/

export default function ModalRol({ rol, onGuardar, onCancelar }: Props) {
    const esEdicion = Boolean(rol)
    // En giros sin el módulo de servicios, Cobros no se ofrece como permiso,
    // sección de interfaz ni pantalla de inicio.
    const esServicios = useModulo("cobros")
    const seccionesDisponibles = seccionesRolDisponibles(esServicios)
    const permisosDisponibles = permisosRolDisponibles(esServicios)
    const iniciosDisponibles = iniciosRolDisponibles(esServicios)
    const interfazValida = (lista?: string[] | null): SeccionInterfaz[] =>
        (Array.isArray(lista) ? lista : []).filter(
            (s): s is SeccionInterfaz => seccionesDisponibles.some(def => def.clave === s)
        )
    const permisosValidos = (parcial?: Partial<PermisosRol> | null): PermisosRol => {
        const norm = normalizarPermisos(parcial)
        if (!esServicios) norm.cobros = false
        return norm
    }
    const inicioValido = (ruta?: string | null): string => {
        const r = ruta || "/"
        return iniciosDisponibles.some(i => i.ruta === r) ? r : "/"
    }
    const [nombre, setNombre] = useState(rol?.nombre ?? "")
    const [clave, setClave] = useState(rol?.clave ?? "")
    const [descripcion, setDescripcion] = useState(rol?.descripcion ?? "")
    const [permisos, setPermisos] = useState<PermisosRol>(() => permisosValidos(rol?.permisos))
    const [interfaz, setInterfaz] = useState<SeccionInterfaz[]>(() => interfazValida(rol?.interfaz))
    const [inicio, setInicio] = useState(() => inicioValido(rol?.inicio))
    const [guardando, setGuardando] = useState(false)
    const [error, setError] = useState("")
    const refNombre = useRef<HTMLInputElement>(null)

    // Si cambia el rol en edición, recargar el formulario (por si se reutiliza).
    useEffect(() => {
        if (!rol) return
        setNombre(rol.nombre ?? "")
        setClave(rol.clave ?? "")
        setDescripcion(rol.descripcion ?? "")
        setPermisos(permisosValidos(rol.permisos))
        setInterfaz(interfazValida(rol.interfaz))
        setInicio(inicioValido(rol.inicio))
        setError("")
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rol])

    useEffect(() => {
        refNombre.current?.focus()
        function manejarEscape(e: KeyboardEvent) {
            if (e.key === "Escape") onCancelar()
        }
        document.addEventListener("keydown", manejarEscape)
        return () => document.removeEventListener("keydown", manejarEscape)
    }, [onCancelar])

    function togglePermiso(p: keyof PermisosRol) {
        setPermisos(prev => ({ ...prev, [p]: !prev[p] }))
    }

    function agregarSeccion(seccion: SeccionInterfaz) {
        setInterfaz(prev => (prev.includes(seccion) ? prev : [...prev, seccion]))
    }

    function quitarSeccion(seccion: SeccionInterfaz) {
        setInterfaz(prev => prev.filter(s => s !== seccion))
    }

    function moverSeccion(index: number, delta: -1 | 1) {
        setInterfaz(prev => {
            const destino = index + delta
            if (destino < 0 || destino >= prev.length) return prev
            const copia = [...prev]
            const [item] = copia.splice(index, 1)
            copia.splice(destino, 0, item)
            return copia
        })
    }

    async function guardar() {
        if (guardando) return
        const nombreLimpio = nombre.trim()
        if (!nombreLimpio) {
            setError("El nombre del rol es obligatorio")
            return
        }
        if (nombreLimpio.length > 60) {
            setError("El nombre del rol no puede pasar de 60 caracteres")
            return
        }
        if (descripcion.trim().length > 240) {
            setError("La descripción no puede pasar de 240 caracteres")
            return
        }
        const claveLimpia = clave.trim().toLowerCase()
        if (!esEdicion && claveLimpia && !CLAVE_RE.test(claveLimpia)) {
            setError("La clave debe tener 2-40 caracteres (minúsculas, números, - o _)")
            return
        }
        setError("")
        setGuardando(true)
        const payload: NuevoRol = {
            nombre: nombreLimpio,
            descripcion: descripcion.trim(),
            permisos: { ...permisos, ...(esServicios ? {} : { cobros: false }) },
            interfaz: interfazValida(interfaz),
            inicio: inicioValido(inicio),
        }
        // La clave sólo viaja al crear y si el usuario la escribió; en edición
        // es inmutable y el PATCH ni la acepta.
        if (!esEdicion && claveLimpia) payload.clave = claveLimpia
        const ok = await onGuardar(payload)
        setGuardando(false)
        if (!ok) setError("No se pudo guardar el rol. Revisa el mensaje de arriba.")
    }

    const noElegidas = seccionesDisponibles.filter(s => !interfaz.includes(s.clave))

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
                maxWidth: 640,
                width: "100%",
                maxHeight: "calc(100vh - 40px)",
                overflowY: "auto",
                boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
                border: "1px solid var(--border-default)",
            }}>
                <h3 style={{ margin: "0 0 4px", fontSize: "1.1rem", fontWeight: 800, color: "var(--text-primary)" }}>
                    {esEdicion ? "Editar rol" : "Nuevo rol"}
                </h3>
                <p style={{ margin: "0 0 16px", fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                    Define qué puede hacer este rol, qué secciones ve en el menú (en orden) y dónde aterriza al entrar.
                </p>

                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <div style={{ flex: "1 1 220px", minWidth: 0 }}>
                            <label style={{ fontSize: "0.62rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.6, display: "block", marginBottom: 4 }}>
                                Nombre del rol *
                            </label>
                            <input
                                ref={refNombre}
                                type="text"
                                value={nombre}
                                onChange={e => setNombre(e.target.value)}
                                onKeyDown={e => e.key === "Enter" && void guardar()}
                                placeholder="Ej. Cajero, Cocina, Supervisor…"
                                className="input-primary"
                                style={{ width: "100%", fontSize: "0.9rem" }}
                                maxLength={60}
                            />
                        </div>
                        <div style={{ flex: "0 1 180px", minWidth: 140 }}>
                            <label style={{ fontSize: "0.62rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.6, display: "block", marginBottom: 4 }}>
                                Clave {esEdicion ? "(fija)" : "(opcional)"}
                            </label>
                            <input
                                type="text"
                                value={clave}
                                onChange={e => setClave(e.target.value.toLowerCase())}
                                disabled={esEdicion}
                                placeholder="se deriva del nombre"
                                className="input-primary"
                                style={{ width: "100%", fontSize: "0.82rem", opacity: esEdicion ? 0.65 : 1 }}
                                maxLength={40}
                            />
                        </div>
                    </div>

                    <div>
                        <label style={{ fontSize: "0.62rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.6, display: "block", marginBottom: 4 }}>
                            Descripción
                        </label>
                        <textarea
                            value={descripcion}
                            onChange={e => setDescripcion(e.target.value)}
                            placeholder="Resumen corto de la responsabilidad del rol"
                            className="input-primary"
                            rows={2}
                            maxLength={240}
                            style={{ width: "100%", fontSize: "0.82rem", resize: "vertical" }}
                        />
                    </div>

                    {rol?.es_propietario && (
                        <div style={{
                            padding: "9px 12px", borderRadius: 10,
                            background: "#f3e8ff", border: "1px solid #d8b4fe",
                            display: "flex", alignItems: "flex-start", gap: 8,
                        }}>
                            <Icon name="ShieldCheck" size={16} color="#6d28d9" />
                            <p style={{ margin: 0, fontSize: "0.74rem", color: "#4c1d95", fontWeight: 600, lineHeight: 1.45 }}>
                                Rol propietario: no se puede eliminar y siempre debe quedar al menos un empleado activo con él.
                                Puedes ajustar su nombre, permisos e interfaz, pero procura que conserve acceso a Empleados y Ajustes.
                            </p>
                        </div>
                    )}

                    {/* ── Permisos funcionales ── */}
                    <div>
                        <span style={{ fontSize: "0.62rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.6, display: "block", marginBottom: 6 }}>
                            Permisos del rol
                        </span>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 8 }}>
                            {permisosDisponibles.map(p => {
                                const activo = Boolean(permisos[p.clave])
                                return (
                                    <label key={p.clave} style={{
                                        display: "flex", alignItems: "flex-start", gap: 8,
                                        padding: "9px 10px", borderRadius: 10, cursor: "pointer",
                                        border: `1px solid ${activo ? "var(--border-accent)" : "var(--border-default)"}`,
                                        background: activo ? "var(--primary-soft)" : "var(--surface-sunken)",
                                    }}>
                                        <input
                                            type="checkbox"
                                            checked={activo}
                                            onChange={() => togglePermiso(p.clave)}
                                            style={{ marginTop: 2, cursor: "pointer" }}
                                        />
                                        <span style={{ minWidth: 0 }}>
                                            <span style={{ display: "block", fontSize: "0.78rem", fontWeight: 800, color: "var(--text-primary)" }}>
                                                {p.nombre}
                                            </span>
                                            <span style={{ display: "block", fontSize: "0.68rem", color: "var(--text-secondary)", lineHeight: 1.35 }}>
                                                {p.descripcion}
                                            </span>
                                        </span>
                                    </label>
                                )
                            })}
                        </div>
                    </div>

                    {/* ── Interfaz ordenada ── */}
                    <div>
                        <span style={{ fontSize: "0.62rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.6, display: "block", marginBottom: 4 }}>
                            Secciones visibles en el menú (en orden)
                        </span>
                        <p style={{ margin: "0 0 8px", fontSize: "0.72rem", color: "var(--text-secondary)" }}>
                            Usa las flechas para cambiar el orden; este es el orden exacto del menú lateral y móvil.
                        </p>
                        {interfaz.length === 0 ? (
                            <p style={{
                                margin: "0 0 8px", padding: "10px 12px", borderRadius: 10,
                                background: "var(--surface-sunken)", border: "1px dashed var(--border-default)",
                                fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 600,
                            }}>
                                Sin secciones: el rol no verá ninguna opción de menú.
                            </p>
                        ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 8 }}>
                                {interfaz.map((claveSeccion, index) => {
                                    const def = seccionesDisponibles.find(s => s.clave === claveSeccion)
                                    if (!def) return null
                                    return (
                                        <div key={claveSeccion} style={{
                                            display: "flex", alignItems: "center", gap: 8,
                                            padding: "8px 10px", borderRadius: 10,
                                            background: "var(--surface-sunken)", border: "1px solid var(--border-default)",
                                        }}>
                                            <span style={{
                                                width: 22, height: 22, borderRadius: 6, flexShrink: 0,
                                                display: "flex", alignItems: "center", justifyContent: "center",
                                                background: "var(--primary-soft)", color: "var(--text-brand)",
                                                fontSize: "0.66rem", fontWeight: 800,
                                            }}>{index + 1}</span>
                                            <Icon name={def.icono as any} size={16} color="var(--text-accent)" />
                                            <span style={{ flex: 1, minWidth: 0, fontSize: "0.8rem", fontWeight: 700, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                {def.nombre}
                                            </span>
                                            <button
                                                type="button"
                                                title="Subir"
                                                disabled={index === 0}
                                                onClick={() => moverSeccion(index, -1)}
                                                style={{
                                                    border: "1px solid var(--border-default)", background: "var(--surface-card)",
                                                    borderRadius: 7, padding: "4px 6px", cursor: index === 0 ? "not-allowed" : "pointer",
                                                    opacity: index === 0 ? 0.35 : 1, display: "flex",
                                                }}
                                            >
                                                <Icon name="ArrowUp" size={13} />
                                            </button>
                                            <button
                                                type="button"
                                                title="Bajar"
                                                disabled={index === interfaz.length - 1}
                                                onClick={() => moverSeccion(index, 1)}
                                                style={{
                                                    border: "1px solid var(--border-default)", background: "var(--surface-card)",
                                                    borderRadius: 7, padding: "4px 6px", cursor: index === interfaz.length - 1 ? "not-allowed" : "pointer",
                                                    opacity: index === interfaz.length - 1 ? 0.35 : 1, display: "flex",
                                                }}
                                            >
                                                <Icon name="ArrowDown" size={13} />
                                            </button>
                                            <button
                                                type="button"
                                                title="Quitar sección"
                                                onClick={() => quitarSeccion(claveSeccion)}
                                                style={{
                                                    border: "1px solid #f2b8b5", background: "#fdecea", color: "#b71c1c",
                                                    borderRadius: 7, padding: "4px 6px", cursor: "pointer", display: "flex",
                                                }}
                                            >
                                                <Icon name="X" size={13} />
                                            </button>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                        {noElegidas.length > 0 && (
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                {noElegidas.map(s => (
                                    <button
                                        key={s.clave}
                                        type="button"
                                        onClick={() => agregarSeccion(s.clave)}
                                        style={{
                                            display: "inline-flex", alignItems: "center", gap: 5,
                                            padding: "5px 10px", borderRadius: 999, cursor: "pointer",
                                            border: "1px dashed var(--border-default)", background: "var(--surface-sunken)",
                                            color: "var(--text-secondary)", fontSize: "0.72rem", fontWeight: 700,
                                        }}
                                    >
                                        <Icon name="Plus" size={12} /> {s.nombre}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* ── Pantalla de inicio ── */}
                    <div>
                        <label style={{ fontSize: "0.62rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.6, display: "block", marginBottom: 4 }}>
                            Pantalla de inicio
                        </label>
                        <select
                            value={inicio}
                            onChange={e => setInicio(e.target.value)}
                            className="input-primary"
                            style={{ width: "100%", fontSize: "0.85rem" }}
                        >
                            {iniciosDisponibles.map(i => (
                                <option key={i.ruta} value={i.ruta}>{i.nombre}</option>
                            ))}
                        </select>
                        <p style={{ margin: "4px 0 0", fontSize: "0.7rem", color: "var(--text-secondary)" }}>
                            Al entrar con este rol se abrirá esta pantalla. Si esa sección no está visible en la interfaz, se usará la primera permitida.
                        </p>
                    </div>

                    {error && (
                        <p style={{ margin: 0, fontSize: "0.78rem", fontWeight: 700, color: "#b71c1c" }}>{error}</p>
                    )}

                    <button
                        className="btn-primary"
                        onClick={() => void guardar()}
                        disabled={guardando}
                        style={{ width: "100%", marginTop: 4, opacity: guardando ? 0.6 : 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
                    >
                        <Icon name="Save" size={16} color="#fff" />
                        {guardando ? "Guardando…" : esEdicion ? "Guardar cambios" : "Crear rol"}
                    </button>
                    <button className="btn-ghost" onClick={onCancelar} style={{ width: "100%" }}>
                        Cancelar
                    </button>
                </div>
            </div>
        </div>
    )
}
