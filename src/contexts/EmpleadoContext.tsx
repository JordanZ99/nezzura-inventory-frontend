"use client"
// ==============================================================================
// src/contexts/EmpleadoContext.tsx
// Sesión de EMPLEADO del modo restaurante (migración 091): quién está usando
// la tablet AHORA. La tablet sigue autenticada con el JWT del negocio
// (Supabase); el empleado entra encima con su PIN — mismo modelo que Square
// (device code + employee passcode).
//
// ── Por qué es solo gating de cliente ──
// Es una comodidad operativa del POS (el mesero no ve Cocina/Ajustes/Empleados
// y no puede cancelar órdenes), NO una frontera de seguridad del servidor: el
// JWT del negocio sigue teniendo todos los permisos. Se documenta así en
// MODO_RESTAURANTERO.md para no prometer una garantía que no existe.
//
// La sesión persiste en localStorage por tenant (`pos_empleado:{tenant_id}`);
// al cambiar de negocio en el mismo navegador nunca se arrastra la anterior.
// ==============================================================================

import { createContext, useCallback, useContext, useEffect, useState } from "react"
import { api } from "@/lib/api"
import { useTenant } from "@/contexts/TenantContext"
import type { SesionEmpleado } from "@/types"

interface EmpleadoContextValue {
    empleado: SesionEmpleado | null
    /** true mientras se espera el tenant o se lee la sesión guardada. */
    cargando: boolean
    /** El gerente/dueño puede gestionar empleados, cancelar órdenes, ver Cocina. */
    puedeGestionar: boolean
    /** Login del empleado con su PIN. Devuelve ok=false + mensaje si falla. */
    entrar: (empleadoId: string, pin: string) => Promise<{ ok: boolean; mensaje?: string }>
    /** Entra como dueño sin PIN (la tablet ya es del negocio). */
    entrarComoDueno: () => void
    /** Cierra la sesión del empleado en esta tablet (no cierra Supabase). */
    salir: () => void
}

const EmpleadoContext = createContext<EmpleadoContextValue>({
    empleado: null,
    cargando: true,
    puedeGestionar: false,
    entrar: async () => ({ ok: false }),
    entrarComoDueno: () => {},
    salir: () => {},
})

export function EmpleadoProvider({ children }: { children: React.ReactNode }) {
    const { tenant, cargando: cargandoTenant } = useTenant()
    const tenantId = tenant?.tenant_id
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
            setEmpleado(raw ? JSON.parse(raw) as SesionEmpleado : null)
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
            persistir({
                id: res.empleado.id,
                nombre: res.empleado.nombre,
                rol: res.empleado.rol,
            })
            return { ok: true }
        } catch (e: unknown) {
            return { ok: false, mensaje: e instanceof Error ? e.message : "Error al verificar el PIN" }
        }
    }, [persistir])

    const entrarComoDueno = useCallback(() => {
        persistir({ id: null, nombre: "Dueño", rol: "gerente", esDueno: true })
    }, [persistir])

    const salir = useCallback(() => {
        persistir(null)
    }, [persistir])

    return (
        <EmpleadoContext.Provider value={{
            empleado,
            cargando,
            puedeGestionar: empleado?.rol === "gerente",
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
