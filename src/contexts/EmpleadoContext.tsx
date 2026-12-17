"use client"
// ==============================================================================
// src/contexts/EmpleadoContext.tsx
// Sesión de EMPLEADO del negocio (migraciones 091/092): quién está usando la
// tablet AHORA. La tablet sigue autenticada con el JWT del negocio (Supabase);
// el empleado entra encima con su PIN — modelo device code + employee passcode.
//
// Con `tenant.modo_empleados` apagado (default) no hay login ni restricciones:
// los helpers `puede()`/`tieneSeccion()` devuelven true y el POS clásico
// funciona igual que siempre. Encendido, se guarda en localStorage por tenant
// el snapshot del rol que devolvió /empleados/verificar (permisos, interfaz
// ordenada e inicio) para aplicar la UI sin otra petición.
//
// ── Por qué es solo gating de cliente ──
// Hasta la fase 4 es una comodidad operativa del POS (el mesero no ve Cocina/
// Ajustes/Empleados y no puede cancelar órdenes), NO una frontera de seguridad
// del servidor: el JWT del negocio sigue teniendo todos los permisos. Se
// documenta así en MODO_RESTAURANTERO.md para no prometer una garantía que no
// existe.
// ==============================================================================

import { createContext, useCallback, useContext, useEffect, useState } from "react"
import { api } from "@/lib/api"
import { useTenant } from "@/contexts/TenantContext"
import {
    INTERFAZ_COMPLETA, PERMISOS_COMPLETOS, normalizarPermisos,
    SECCIONES_ROL,
} from "@/lib/roles"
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
    /** Login del empleado con su PIN. Devuelve ok=false + mensaje si falla. */
    entrar: (empleadoId: string, pin: string) => Promise<{ ok: boolean; mensaje?: string }>
    /**
     * Entra como dueño sin PIN SOLO si el negocio aún no tiene empleados
     * (configuración inicial). Con empleados existentes el dueño usa su PIN.
     */
    entrarComoDueno: () => Promise<{ ok: boolean; mensaje?: string }>
    /** Cierra la sesión del empleado en esta tablet (no cierra Supabase). */
    salir: () => void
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
    salir: () => {},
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
    return {
        id: typeof obj.id === "string" ? obj.id : null,
        nombre: obj.nombre,
        rol_id: typeof obj.rol_id === "string" ? obj.rol_id : null,
        rol_clave: typeof obj.rol_clave === "string" ? obj.rol_clave : null,
        rol_nombre: typeof obj.rol_nombre === "string" ? obj.rol_nombre : null,
        es_propietario: Boolean(obj.es_propietario),
        permisos: normalizarPermisos(obj.permisos as Partial<PermisosRol>),
        interfaz,
        inicio: typeof obj.inicio === "string" && obj.inicio.startsWith("/") ? obj.inicio : "/",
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
    useEffect(() => {
        if (cargandoTenant) return
        if (!tenantId) {
            setEmpleado(null)
            setCargando(false)
            return
        }
        try {
            const raw = localStorage.getItem(`pos_empleado:${tenantId}`)
            if (!raw) {
                setEmpleado(null)
            } else {
                const normalizada = normalizarSesion(JSON.parse(raw))
                setEmpleado(normalizada)
                // Reescribir la versión migrada (quita campos legacy y deja snapshot).
                if (normalizada) localStorage.setItem(`pos_empleado:${tenantId}`, JSON.stringify(normalizada))
            }
        } catch {
            setEmpleado(null)
        }
        setCargando(false)
    }, [tenantId, cargandoTenant])

    const persistir = useCallback((sesion: SesionEmpleado | null) => {
        if (!tenantId) {
            setEmpleado(sesion)
            return
        }
        try {
            if (sesion) localStorage.setItem(`pos_empleado:${tenantId}`, JSON.stringify(sesion))
            else localStorage.removeItem(`pos_empleado:${tenantId}`)
        } catch { /* storage lleno/deshabilitado: la sesión vive solo en memoria */ }
        setEmpleado(sesion)
    }, [tenantId])

    const entrar = useCallback(async (empleadoId: string, pin: string) => {
        try {
            const res = await api.verificarEmpleado({ empleado_id: empleadoId, pin })
            if (!res.ok || !res.empleado) {
                return { ok: false, mensaje: res.mensaje || "No se pudo iniciar sesión" }
            }
            const e = res.empleado
            persistir({
                id: e.id,
                nombre: e.nombre,
                rol_id: e.rol_id ?? null,
                rol_clave: e.rol_clave ?? null,
                rol_nombre: e.rol_nombre ?? null,
                es_propietario: Boolean(e.es_propietario),
                permisos: normalizarPermisos(e.permisos),
                interfaz: Array.isArray(e.interfaz) ? e.interfaz : [],
                inicio: e.inicio || "/",
            })
            return { ok: true }
        } catch (e: unknown) {
            return { ok: false, mensaje: e instanceof Error ? e.message : "Error al verificar el PIN" }
        }
    }, [persistir])

    const entrarComoDueno = useCallback(async () => {
        // El acceso sin PIN es SOLO para la configuración inicial: en cuanto
        // existe al menos un empleado, el dueño debe entrar con su PIN.
        try {
            const empleados = await api.getEmpleados()
            if (empleados.length > 0) {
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
        persistir({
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
    }, [persistir])

    const salir = useCallback(() => {
        persistir(null)
    }, [persistir])

    const puede = (permiso: PermisoRol): boolean => {
        if (!modoEmpleados) return true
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
