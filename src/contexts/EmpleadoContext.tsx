"use client"
// ==============================================================================
// src/contexts/EmpleadoContext.tsx
// Sesión de EMPLEADO del negocio (migraciones 091/092/094): quién está usando
// la tablet AHORA. La tablet sigue autenticada con el JWT del negocio
// (Supabase); el empleado entra encima con su PIN — modelo device code +
// employee passcode.
//
// Con `tenant.modo_empleados` apagado (default) no hay login ni restricciones:
// los helpers `puede()`/`tieneSeccion()` devuelven true y el POS clásico
// funciona igual que siempre. Encendido, el login emite una sesión opaca en el
// servidor (`sesion_token`, guardado en `pos_empleado_token:{tenant}`), el
// snapshot del rol vive en `pos_empleado:{tenant}` y cada request lleva la
// cabecera `X-Empleado-Sesion`. El backend lee los permisos del rol en cada
// petición y responde 401/403 si la sesión venció o el permiso falta: el
// gating de UI es solo comodidad, la frontera real es el servidor.
//
// En Modo Local (offline) no hay servidor: la sesión vive en el snapshot local
// y no requiere token; ver MODO_RESTAURANTERO.md (limitación documentada).
// ==============================================================================

import { createContext, useCallback, useContext, useEffect, useState } from "react"
import { api } from "@/lib/api"
import { useTenant } from "@/contexts/TenantContext"
import { obtenerModo } from "@/lib/local/modo"
import {
    INTERFAZ_COMPLETA, PERMISOS_COMPLETOS, normalizarPermisos,
    SECCIONES_ROL,
} from "@/lib/roles"
import {
    borrarTokenEmpleado, claveSnapshotEmpleado, guardarTokenEmpleado,
    leerTokenEmpleado, limpiarSesionEmpleadoLocal,
    suscribirSesionEmpleadoPerdida,
} from "@/lib/sesion-empleado"
import type {
    PermisoRol, PermisosRol, SeccionInterfaz, SesionEmpleado,
} from "@/types"

interface EmpleadoContextValue {
    empleado: SesionEmpleado | null
    /** true mientras se espera el tenant o se lee la sesión guardada. */
    cargando: boolean
    /** Interruptor del negocio (tenants.modo_empleados). */
    modoEmpleados: boolean
    /** El gerente/dueño puede gestionar empleados; con modo apagado siempre. */
    puedeGestionar: boolean
    /** ¿El rol de la sesión tiene este permiso? Sin modo empleados: true. */
    puede: (permiso: PermisoRol) => boolean
    /** ¿La interfaz ordenada del rol incluye esta sección? Sin modo: true. */
    tieneSeccion: (seccion: SeccionInterfaz) => boolean
    /**
     * Login del empleado con su PIN. El backend identifica quién es por el
     * PIN (sin elegir nombre) y devuelve ok=false + mensaje si falla.
     */
    entrar: (pin: string) => Promise<{ ok: boolean; mensaje?: string }>
    /**
     * Entra como dueño sin PIN SOLO si el negocio aún no tiene empleados
     * (configuración inicial). Con empleados existentes el dueño usa su PIN.
     */
    entrarComoDueno: () => Promise<{ ok: boolean; mensaje?: string }>
    /**
     * Cierra la sesión del empleado en esta tablet: revoca la sesión opaca en
     * el servidor y limpia token/snapshot (no cierra Supabase).
     */
    salir: () => Promise<void>
}

const EmpleadoContext = createContext<EmpleadoContextValue>({
    empleado: null,
    cargando: true,
    modoEmpleados: false,
    puedeGestionar: false,
    puede: () => true,
    tieneSeccion: () => true,
    entrar: async () => ({ ok: false }),
    entrarComoDueno: async () => ({ ok: false }),
    salir: async () => {},
})

const SECCIONES_VALIDAS = new Set<string>(SECCIONES_ROL.map(s => s.clave))

/** Sesión legacy (091): mesero solo POS+mesas; gerente/dueño acceso completo. */
function migrarSesionLegacy(raw: Record<string, unknown>): SesionEmpleado {
    const esDueno = Boolean(raw.esDueno)
    const esGerente = raw.rol === "gerente" || esDueno
    if (esGerente) {
        return {
            id: typeof raw.id === "string" ? raw.id : null,
            nombre: typeof raw.nombre === "string" ? raw.nombre : "Dueño",
            rol_id: null,
            rol_clave: esDueno ? "dueno" : "gerente",
            rol_nombre: esDueno ? "Dueño" : "Gerente",
            es_propietario: esDueno,
            permisos: { ...PERMISOS_COMPLETOS },
            interfaz: [...INTERFAZ_COMPLETA],
            inicio: "/",
            ...(esDueno ? { esDueno: true } : {}),
        }
    }
    return {
        id: typeof raw.id === "string" ? raw.id : null,
        nombre: typeof raw.nombre === "string" ? raw.nombre : "Empleado",
        rol_id: null,
        rol_clave: "mesero",
        rol_nombre: "Mesero",
        es_propietario: false,
        permisos: normalizarPermisos({ pos: true, mesas: true }),
        interfaz: ["pos"],
        inicio: "/",
    }
}

/**
 * Normaliza la sesión guardada. Las sesiones viejas (091) se migran a un
 * snapshot completo para que la UI de permisos siga funcionando tras recargar.
 */
function normalizarSesion(raw: unknown): SesionEmpleado | null {
    if (!raw || typeof raw !== "object") return null
    const obj = raw as Record<string, unknown>
    if (typeof obj.nombre !== "string") return null
    if (!obj.permisos || typeof obj.permisos !== "object" || !Array.isArray(obj.interfaz)) {
        return migrarSesionLegacy(obj)
    }
    const interfaz: SeccionInterfaz[] = []
    for (const item of obj.interfaz) {
        if (typeof item === "string" && SECCIONES_VALIDAS.has(item) && !interfaz.includes(item as SeccionInterfaz)) {
            interfaz.push(item as SeccionInterfaz)
        }
    }
    const esPropietario = Boolean(obj.es_propietario)
    let permisos = normalizarPermisos(obj.permisos as Partial<PermisosRol>)
    if (esPropietario) {
        // El backend trata al propietario como acceso total (_exigir_permisos
        // hace return si es_propietario). La UI debe reflejar lo mismo aunque
        // el snapshot guardado sea viejo o haya quedado con permisos parciales.
        permisos = { ...PERMISOS_COMPLETOS }
    } else if (!Object.prototype.hasOwnProperty.call(obj.permisos, "turnos")) {
        // Compatibilidad con snapshots guardados antes de la migración 096: no
        // traen `turnos`. Se infiere con el mismo criterio del backfill (roles de
        // gestión) para que Gerente no pierda el botón hasta reingresar su PIN;
        // el servidor ya valida con el rol actual en cada request.
        permisos.turnos = Boolean(permisos.mesas_gestionar || permisos.empleados || permisos.ajustes)
    }
    return {
        id: typeof obj.id === "string" ? obj.id : null,
        nombre: obj.nombre,
        rol_id: typeof obj.rol_id === "string" ? obj.rol_id : null,
        rol_clave: typeof obj.rol_clave === "string" ? obj.rol_clave : null,
        rol_nombre: typeof obj.rol_nombre === "string" ? obj.rol_nombre : null,
        es_propietario: esPropietario,
        permisos,
        interfaz,
        inicio: typeof obj.inicio === "string" && obj.inicio.startsWith("/") ? obj.inicio : "/",
        ...(typeof obj.expira_en === "string" ? { expira_en: obj.expira_en } : {}),
        ...(obj.esDueno ? { esDueno: true } : {}),
    }
}

export function EmpleadoProvider({ children }: { children: React.ReactNode }) {
    const { tenant, cargando: cargandoTenant } = useTenant()
    const tenantId = tenant?.tenant_id
    const modoEmpleados = Boolean(tenant?.modo_empleados)
    const [empleado, setEmpleado] = useState<SesionEmpleado | null>(null)
    const [cargando, setCargando] = useState(true)

    // Leer la sesión guardada cuando ya se sabe de qué tenant es la tablet.
    // En modo nube una sesión persistida SIN token no sirve (el servidor la
    // rechaza): se descarta y se pide PIN. La sesión de bootstrap no se
    // persiste: vive solo en memoria mientras el negocio no tiene empleados.
    useEffect(() => {
        if (cargandoTenant) return
        if (!tenantId) {
            setEmpleado(null)
            setCargando(false)
            return
        }
        try {
            const modoLocal = obtenerModo() !== "nube"
            const clave = claveSnapshotEmpleado(tenantId)
            const raw = localStorage.getItem(clave)
            const token = leerTokenEmpleado(tenantId)
            if (!raw) {
                if (token) borrarTokenEmpleado(tenantId)
                setEmpleado(null)
            } else {
                const normalizada = normalizarSesion(JSON.parse(raw))
                if (!normalizada) {
                    limpiarSesionEmpleadoLocal(tenantId)
                    setEmpleado(null)
                } else if (!modoLocal && !token) {
                    limpiarSesionEmpleadoLocal(tenantId)
                    setEmpleado(null)
                } else {
                    setEmpleado(normalizada)
                    // Reescribir la versión migrada (quita campos legacy y deja snapshot).
                    localStorage.setItem(clave, JSON.stringify(normalizada))
                }
            }
        } catch {
            try { limpiarSesionEmpleadoLocal(tenantId) } catch { /* noop */ }
            setEmpleado(null)
        }
        setCargando(false)
    }, [tenantId, cargandoTenant])

    // El servidor rechazó la sesión de empleado (401). client.ts ya limpió
    // token/snapshot; aquí solo volvemos a pedir PIN.
    useEffect(() => suscribirSesionEmpleadoPerdida(() => {
        setEmpleado(null)
    }), [])

    const persistir = useCallback((sesion: SesionEmpleado | null, token?: string | null) => {
        if (!tenantId) {
            setEmpleado(sesion)
            return
        }
        try {
            const clave = claveSnapshotEmpleado(tenantId)
            if (sesion) {
                localStorage.setItem(clave, JSON.stringify(sesion))
                if (token) guardarTokenEmpleado(tenantId, token)
                else borrarTokenEmpleado(tenantId)
            } else {
                localStorage.removeItem(clave)
                borrarTokenEmpleado(tenantId)
            }
        } catch { /* storage lleno/deshabilitado: la sesión vive solo en memoria */ }
        setEmpleado(sesion)
    }, [tenantId])

    const entrar = useCallback(async (pin: string) => {
        try {
            const res = await api.verificarEmpleado({ pin })
            if (!res.ok || !res.empleado) {
                return { ok: false, mensaje: res.mensaje || "No se pudo iniciar sesión" }
            }
            const token = typeof res.sesion_token === "string" && res.sesion_token
                ? res.sesion_token
                : null
            // En la nube el servidor SIEMPRE emite token; si faltara, la sesión
            // no podría autorizar ninguna petición.
            if (obtenerModo() === "nube" && !token) {
                return { ok: false, mensaje: "El servidor no emitió una sesión válida. Intenta de nuevo." }
            }
            const e = res.empleado
            const esPropietario = Boolean(e.es_propietario)
            persistir({
                id: e.id,
                nombre: e.nombre,
                rol_id: e.rol_id ?? null,
                rol_clave: e.rol_clave ?? null,
                rol_nombre: e.rol_nombre ?? null,
                es_propietario: esPropietario,
                // El propietario siempre tiene acceso total, igual que en backend.
                permisos: esPropietario
                    ? { ...PERMISOS_COMPLETOS }
                    : normalizarPermisos(e.permisos),
                interfaz: Array.isArray(e.interfaz) ? e.interfaz : [],
                inicio: e.inicio || "/",
                expira_en: res.expira_en ?? null,
            }, token)
            return { ok: true }
        } catch (e: unknown) {
            return { ok: false, mensaje: e instanceof Error ? e.message : "Error al verificar el PIN" }
        }
    }, [persistir])

    const entrarComoDueno = useCallback(async () => {
        // El acceso sin PIN es SOLO para la configuración inicial: en cuanto
        // existe al menos un empleado, el dueño debe entrar con su PIN.
        try {
            const nomina = await api.getEmpleadosLogin()
            if (nomina.hay_empleados || nomina.empleados.length > 0) {
                return {
                    ok: false,
                    mensaje: "Ya hay empleados registrados: entra con el PIN del dueño o de un gerente.",
                }
            }
        } catch (e: unknown) {
            return {
                ok: false,
                mensaje: e instanceof Error ? e.message : "No se pudo verificar la nómina del negocio",
            }
        }
        // Bootstrap en memoria (sin token ni snapshot persistido): el backend
        // permite el JWT sin sesión solo mientras hay 0 empleados y solo para
        // empleados/roles/PATCH /inventario/me. Al recargar se vuelve a pedir.
        if (tenantId) {
            try {
                localStorage.removeItem(claveSnapshotEmpleado(tenantId))
                borrarTokenEmpleado(tenantId)
            } catch { /* noop */ }
        }
        setEmpleado({
            id: null,
            nombre: "Dueño",
            rol_id: null,
            rol_clave: "dueno",
            rol_nombre: "Dueño",
            es_propietario: true,
            permisos: { ...PERMISOS_COMPLETOS },
            interfaz: [...INTERFAZ_COMPLETA],
            inicio: "/",
            esDueno: true,
        })
        return { ok: true }
    }, [tenantId])

    const salir = useCallback(async () => {
        // Revocar en servidor ANTES de borrar el token local (el request
        // necesita la cabecera). Si falla la red, igual cerramos en la tablet.
        try {
            await api.salirEmpleado()
        } catch { /* logout local siempre procede */ }
        persistir(null)
    }, [persistir])

    const puede = (permiso: PermisoRol): boolean => {
        if (!modoEmpleados) return true
        // Mismo bypass que dependencies.py::_exigir_permisos: el propietario
        // siempre tiene acceso total y no depende de un snapshot de permisos.
        if (empleado?.es_propietario) return true
        return Boolean(empleado?.permisos?.[permiso])
    }

    const tieneSeccion = (seccion: SeccionInterfaz): boolean => {
        if (!modoEmpleados) return true
        return Boolean(empleado?.interfaz?.includes(seccion))
    }

    const puedeGestionar = !modoEmpleados || Boolean(
        empleado && (empleado.es_propietario || empleado.permisos?.empleados)
    )

    return (
        <EmpleadoContext.Provider value={{
            empleado,
            cargando,
            modoEmpleados,
            puedeGestionar,
            puede,
            tieneSeccion,
            entrar,
            entrarComoDueno,
            salir,
        }}>
            {children}
        </EmpleadoContext.Provider>
    )
}

export function useEmpleado(): EmpleadoContextValue {
    return useContext(EmpleadoContext)
}
