"use client"
// ==============================================================================
// src/contexts/EmpleadoContext.tsx
// Sesión del usuario actual del gestor (migración 107):
//
//   - `dueno`: la cuenta admin de Supabase (JWT) — acceso completo. Sigue el
//     flujo clásico; no hay empleado seleccionado.
//   - `empleado`: cookie HttpOnly `nezzura_empleado_sesion` emitida al verificar
//     una passkey. El snapshot (permisos, interfaz, inicio) se consulta en
//     `/auth/empleado/yo`; el backend vuelve a validar el rol en cada request.
//   - `anonimo`: sin sesión; las rutas protegidas las corta el middleware o el
//     backend responde 401.
//
// El teléfono del empleado NUNCA tiene sesión Supabase: por eso se distingue
// por la cookie bandera no sensible `nezzura_empleado=1` en el dominio web.
// ==============================================================================

import { createContext, useCallback, useContext, useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import { authEmpleadoApi } from "@/lib/api/authEmpleado"
import { obtenerModo } from "@/lib/local/modo"
import {
    limpiarBanderaEmpleado, RUTA_EMPLEADO, suscribirSesionEmpleadoPerdida,
    tieneBanderaEmpleado,
} from "@/lib/sesion-empleado"
import type {
    PermisoRol, SesionEmpleado, SeccionInterfaz,
} from "@/types"

export type ModoAuth = "cargando" | "dueno" | "empleado" | "anonimo"

interface EmpleadoContextValue {
    empleado: SesionEmpleado | null
    /** true mientras se resuelve si la sesión es dueño, empleado o anónima. */
    cargando: boolean
    modo: ModoAuth
    /** true solo cuando la sesión activa es de empleado (no dueño admin). */
    modoEmpleados: boolean
    /** El dueño/admin o un rol con permiso `empleados` puede gestionar. */
    puedeGestionar: boolean
    puede: (permiso: PermisoRol) => boolean
    tieneSeccion: (seccion: SeccionInterfaz) => boolean
    /** Cierra la sesión activa (passkey o Supabase) y limpia estado local. */
    salir: () => Promise<void>
}

const EmpleadoContext = createContext<EmpleadoContextValue>({
    empleado: null,
    cargando: true,
    modo: "cargando",
    modoEmpleados: false,
    puedeGestionar: false,
    puede: () => true,
    tieneSeccion: () => true,
    salir: async () => {},
})

function rutaEsPublica(pathname: string): boolean {
    return (
        pathname === "/login" ||
        pathname === RUTA_EMPLEADO ||
        pathname.startsWith("/vincular") ||
        pathname.startsWith("/catalogo") ||
        pathname.startsWith("/oauth") ||
        pathname.startsWith("/demo") ||
        pathname === "/restablecer"
    )
}

export function EmpleadoProvider({ children }: { children: React.ReactNode }) {
    const [empleado, setEmpleado] = useState<SesionEmpleado | null>(null)
    const [modo, setModo] = useState<ModoAuth>("cargando")
    const [cargando, setCargando] = useState(true)

    const irAEmpleadoSiHaceFalta = useCallback(() => {
        if (typeof window === "undefined") return
        const pathname = window.location.pathname
        if (!rutaEsPublica(pathname)) {
            window.location.assign(RUTA_EMPLEADO)
        }
    }, [])

    const resolverSesion = useCallback(async () => {
        // Offline híbrido y demo no tienen sesión cloud (ni Supabase ni cookie
        // de empleado). Se tratan como acceso local completo.
        if (obtenerModo() !== "nube") {
            setEmpleado(null)
            setModo("dueno")
            setCargando(false)
            return
        }

        // 1) Si este navegador tiene bandera de empleado, se prefiere SIEMPRE
        // la sesión de empleado (aunque quedara una sesión Supabase vieja del
        // dueño): el teléfono del empleado nunca debe operar como dueño.
        if (tieneBanderaEmpleado()) {
            try {
                const res = await authEmpleadoApi.yo()
                setEmpleado(res.empleado)
                setModo("empleado")
                setCargando(false)
                return
            } catch {
                // Sesión de empleado vencida o revocada: limpiar bandera.
                limpiarBanderaEmpleado()
            }
        }

        // 2) Sesión Supabase = dueño/admin.
        try {
            const { data } = await supabase.auth.getSession()
            if (data.session?.user) {
                setEmpleado(null)
                setModo("dueno")
                setCargando(false)
                return
            }
        } catch {
            // Sin Supabase disponible: seguimos al estado anónimo.
        }

        setEmpleado(null)
        setModo("anonimo")
        setCargando(false)
        irAEmpleadoSiHaceFalta()
    }, [irAEmpleadoSiHaceFalta])

    useEffect(() => {
        void resolverSesion()

        const { data: listener } = supabase.auth.onAuthStateChange((event) => {
            if (event === "SIGNED_IN") {
                setEmpleado(null)
                setModo("dueno")
                setCargando(false)
            } else if (event === "SIGNED_OUT") {
                setEmpleado(null)
                setModo("anonimo")
                setCargando(false)
            }
        })
        return () => listener.subscription.unsubscribe()
    }, [resolverSesion])

    useEffect(() => suscribirSesionEmpleadoPerdida(() => {
        limpiarBanderaEmpleado()
        setEmpleado(null)
        setModo("anonimo")
        setCargando(false)
        irAEmpleadoSiHaceFalta()
    }), [irAEmpleadoSiHaceFalta])

    const salir = useCallback(async () => {
        if (modo === "empleado" || tieneBanderaEmpleado()) {
            try {
                await authEmpleadoApi.salir()
            } catch {
                // Si no hay red, igual limpiamos el estado local.
            }
            limpiarBanderaEmpleado()
            setEmpleado(null)
            setModo("anonimo")
            return
        }
        await supabase.auth.signOut()
        limpiarBanderaEmpleado()
        setEmpleado(null)
        setModo("anonimo")
    }, [modo])

    const puede = (permiso: PermisoRol): boolean => {
        if (modo === "dueno" || modo === "anonimo" || modo === "cargando") return true
        if (empleado?.es_propietario) return true
        return Boolean(empleado?.permisos?.[permiso])
    }

    const tieneSeccion = (seccion: SeccionInterfaz): boolean => {
        if (modo === "dueno" || modo === "anonimo" || modo === "cargando") return true
        return Boolean(empleado?.interfaz?.includes(seccion))
    }

    const puedeGestionar = modo === "dueno"
        || (modo === "empleado" && Boolean(empleado && (empleado.es_propietario || empleado.permisos?.empleados)))

    return (
        <EmpleadoContext.Provider value={{
            empleado,
            cargando,
            modo,
            modoEmpleados: modo === "empleado",
            puedeGestionar,
            puede,
            tieneSeccion,
            salir,
        }}>
            {children}
        </EmpleadoContext.Provider>
    )
}

export function useEmpleado(): EmpleadoContextValue {
    return useContext(EmpleadoContext)
}
