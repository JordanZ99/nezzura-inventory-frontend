"use client"
// ==============================================================================
// src/contexts/TenantContext.tsx
// Contexto global con la configuración del negocio (empresa, logo, plan, giro,
// módulos, contacto y ajustes del POS). Todo llega del backend FastAPI vía
// GET/PATCH /inventario/me: desde la migración 095 PostgREST dejó de exponer
// las tablas de negocio (tenants incluida) a anon/authenticated, así que el
// frontend ya no hace lecturas ni escrituras directas a Supabase.
//
// OFFLINE HÍBRIDO: si el modo offline está activo, el perfil se lee del
// IndexedDB del aparato — SIN red. La configuración se guarda local
// (repos/inventario.perfil) y todo lo demás funciona igual.
// ==============================================================================

import { createContext, useContext, useEffect, useState, useCallback } from "react"
import { supabase } from "@/lib/supabase"
import { api } from "@/lib/api"
import { obtenerModo, ponerModo, DEMO_TENANT_ID } from "@/lib/local/modo"
import { asegurarDemo } from "@/lib/local/demo"
import {
    obtenerTenantIdHibrido, obtenerEmpresaHibrida, obtenerPlanHibrido,
} from "@/lib/local/hibrido"
import { abrirDB, type PerfilLocal } from "@/lib/local/db"
import { sincronizarProgramados } from "@/lib/local/repos/gastos"
import type { ClienteCampos, ModoPuntos } from "@/types"

interface TenantInfo {
    tenant_id: string
    empresa: string
    logo: string
    plan: string  // "basico" | "plus" (el plan solo limita uso, no funciones)
    zona_horaria: string  // IANA (ej. "America/Cancun") — día contable del negocio
    metodo_pago_default: string  // método con el que el POS preselecciona el cobro
    gasto_comision_automatico: boolean  // registra comisiones de terminal como gasto al cobrar
    dias_cerrados: string[]  // días de la semana en que el negocio NO abre (migración 051)
    giro: string  // 'tienda' | 'restaurante' | 'servicios' — preset de módulos del negocio (migs 035/061)
    modulos: Record<string, boolean> | null  // override de módulos; null = preset del giro
    /** Modo empleados (migración 092): exige empleado/PIN al abrir la tablet. */
    modo_empleados: boolean
    /** Duración de la sesión de empleado en servidor (migración 094): 1–24 h. */
    empleado_sesion_horas: number
    // ── Cartera de clientes (migración 038) ──
    clientes_activos: boolean
    cliente_campos: ClienteCampos
    // ── Sistema de puntos (migración 039) ──
    puntos_activos: boolean
    puntos_valor_punto: number  // $ que vale 1 punto al canjear (1 = "1 pt = $1")
    puntos_modo: ModoPuntos  // 'por_gasto' | 'fijo'
    puntos_gasto_monto: number  // Y en "X puntos por cada $Y"
    puntos_gasto_pts: number    // X en "X puntos por cada $Y"
    puntos_fijos: number | null // puntos fijos por venta (modo 'fijo')
    // ── Datos de contacto (migración 043, opcionales) ──
    telefono: string
    correo: string
    instagram: string
    facebook: string
    tiktok: string
    sitio_web: string
    maps: string  // Plus Code o link de Google Maps
}

interface TenantContextValue {
    tenant: TenantInfo | null
    cargando: boolean
    actualizar: (data: Partial<ActualizarTenant>) => Promise<void>
}

/** Campos que se pueden actualizar; todos viajan por PATCH /inventario/me. */
export interface ActualizarTenant {
    empresa?: string
    logo?: string
    zona_horaria?: string
    metodo_pago_default?: string
    gasto_comision_automatico?: boolean
    dias_cerrados?: string[]
    clientes_activos?: boolean
    cliente_campos?: ClienteCampos
    puntos_activos?: boolean
    puntos_valor_punto?: number
    puntos_modo?: ModoPuntos
    puntos_gasto_monto?: number
    puntos_gasto_pts?: number
    puntos_fijos?: number | null
    // Modo empleados (migración 092) y duración de su sesión (094)
    modo_empleados?: boolean
    empleado_sesion_horas?: number
    // Datos de contacto (migración 043)
    telefono?: string
    correo?: string
    instagram?: string
    facebook?: string
    tiktok?: string
    sitio_web?: string
    maps?: string
}

/** Columnas de contacto opcionales de tenants (migración 043). */
export const CLAVES_CONTACTO: (keyof ActualizarTenant)[] = [
    "telefono", "correo", "instagram", "facebook", "tiktok", "sitio_web", "maps",
]

// Claves de TenantInfo que persiste el backend por PATCH /inventario/me
// (incluye identidad y contacto: ya no se escribe directo a Supabase).
const CLAVES_API: (keyof ActualizarTenant)[] = [
    "empresa", "logo",
    "zona_horaria", "gasto_comision_automatico", "dias_cerrados",
    "clientes_activos", "cliente_campos",
    "puntos_activos", "puntos_valor_punto", "puntos_modo",
    "puntos_gasto_monto", "puntos_gasto_pts", "puntos_fijos",
    "modo_empleados", "empleado_sesion_horas",
    ...CLAVES_CONTACTO,
]

const ZONA_DEFAULT = "America/Cancun"
const HORAS_SESION_DEFAULT = 12

const CAMPOS_DEFAULT: ClienteCampos = {
    email: { activo: true, requerido: true },
    telefono: { activo: true, requerido: true },
    pin: { activo: false, requerido: false },
}
/** Defaults del formulario de cliente (se exportan para el POS y otras UI). */
export const CAMPOS_CLIENTE_DEFAULT = CAMPOS_DEFAULT

const TenantContext = createContext<TenantContextValue>({
    tenant: null,
    cargando: true,
    actualizar: async () => {},
})

export function TenantProvider({ children }: { children: React.ReactNode }) {
    const [tenant, setTenant] = useState<TenantInfo | null>(null)
    const [cargando, setCargando] = useState(true)

    // ── Carga del perfil en modo OFFLINE HÍBRIDO (sin red, desde IndexedDB) ──
    async function cargarLocal() {
        const tenantHibrido = obtenerTenantIdHibrido()
        if (!tenantHibrido) {
            // Flag de modo sin tenant híbrido (caché corrupta): volver a nube.
            ponerModo("nube")
            setCargando(false)
            return
        }
        try {
            await cargarHibrido(tenantHibrido)
        } catch (e) {
            console.error("Error cargando perfil local:", e)
        } finally {
            setCargando(false)
        }

        // Mantenimiento del negocio local al arrancar:
        //  * gastos programados vencidos → gasto 'Pendiente' + avanza la fecha
        try {
            await sincronizarProgramados()
        } catch (e) {
            console.error("Error sincronizando gastos programados:", e)
        }
    }

    // ── Carga de la cuenta DEMO (100 % local, sin Supabase) ──
    async function cargarDemo() {
        try {
            // Siembra en la primera visita o desplaza las fechas al día actual.
            await asegurarDemo()
            await cargarHibrido(DEMO_TENANT_ID)
        } catch (e) {
            console.error("Error cargando la demo:", e)
            setCargando(false)
        }
        // Mantenimiento local (programados vencidos): en la demo no hay vencidos
        // al sembrar, pero si el visitante avanza el reloj se comporta igual.
        try {
            await sincronizarProgramados()
        } catch { /* noop */ }
    }

    async function cargarHibrido(tenantId: string) {
        const d = abrirDB()
        let p = (await d.perfil.get(1)) as PerfilLocal | undefined
        if (!p) {
            p = {
                id: 1,
                empresa: obtenerEmpresaHibrida(),
                logo: "",
                zona_horaria: "America/Cancun",
                metodo_pago_default: "efectivo",
                gasto_comision_automatico: false,
                dias_cerrados: [],
                clientes_activos: false,
                giro: "tienda",
                modulos: null,
                modo_empleados: false,
                empleado_sesion_horas: HORAS_SESION_DEFAULT,
                telefono: "", correo: "", instagram: "", facebook: "",
                tiktok: "", sitio_web: "", maps: "",
            }
            await d.perfil.put(p)
        }
        setTenant({
            tenant_id: tenantId,
            empresa: p.empresa || obtenerEmpresaHibrida(),
            logo: p.logo || "",
            plan: obtenerPlanHibrido(),
            zona_horaria: p.zona_horaria || "America/Cancun",
            metodo_pago_default: p.metodo_pago_default || "efectivo",
            gasto_comision_automatico: p.gasto_comision_automatico ?? false,
            dias_cerrados: p.dias_cerrados || [],
            giro: p.giro || "tienda",
            modulos: p.modulos ?? null,
            // La demo no tiene backend de empleados/PIN: el modo empleados no
            // aplica y sería una trampa activarlo (dejaría el home sin forma
            // de volver a apagarlo desde la UI).
            modo_empleados: tenantId === DEMO_TENANT_ID ? false : (p.modo_empleados ?? false),
            empleado_sesion_horas: p.empleado_sesion_horas ?? HORAS_SESION_DEFAULT,
            clientes_activos: p.clientes_activos ?? false,
            cliente_campos: p.cliente_campos ?? CAMPOS_DEFAULT,
            puntos_activos: p.puntos_activos ?? false,
            puntos_valor_punto: p.puntos_valor_punto ?? 1,
            puntos_modo: p.puntos_modo ?? "por_gasto",
            puntos_gasto_monto: p.puntos_gasto_monto ?? 10,
            puntos_gasto_pts: p.puntos_gasto_pts ?? 1,
            puntos_fijos: p.puntos_fijos ?? null,
            telefono: p.telefono || "",
            correo: p.correo || "",
            instagram: p.instagram || "",
            facebook: p.facebook || "",
            tiktok: p.tiktok || "",
            sitio_web: p.sitio_web || "",
            maps: p.maps || "",
        })
        setCargando(false)
    }

    async function cargar() {
        try {
            const { data: sessionData } = await supabase.auth.getSession()
            if (!sessionData.session?.user) { setCargando(false); return }

            // El backend resuelve el tenant desde el JWT y devuelve perfil,
            // identidad (empresa/logo/plan/giro/módulos) y contacto en una
            // sola lectura (sin PostgREST: migración 095).
            const perfil = await api.getPerfil()
            if (!perfil?.tenant_id) { setCargando(false); return }

            const horas = Number(perfil.empleado_sesion_horas)
            setTenant({
                tenant_id: perfil.tenant_id,
                empresa: perfil.empresa || "",
                logo: perfil.logo || "",
                plan: perfil.plan || "basico",
                zona_horaria: perfil.zona_horaria || ZONA_DEFAULT,
                metodo_pago_default: perfil.metodo_pago_default || "efectivo",
                gasto_comision_automatico: perfil.gasto_comision_automatico ?? false,
                dias_cerrados: Array.isArray(perfil.dias_cerrados) ? perfil.dias_cerrados : [],
                // Giro del negocio (migración 035): si la fila aún no tiene la
                // columna poblada, 'tienda' = comportamiento actual.
                giro: perfil.giro || "tienda",
                modulos: (perfil.modulos as Record<string, boolean> | null) ?? null,
                modo_empleados: perfil.modo_empleados ?? false,
                empleado_sesion_horas: Number.isInteger(horas) && horas >= 1 && horas <= 24
                    ? horas
                    : HORAS_SESION_DEFAULT,
                // Cartera de clientes + puntos (migraciones 038/039) — config del backend
                clientes_activos: perfil.clientes_activos ?? false,
                cliente_campos: perfil.cliente_campos ?? CAMPOS_DEFAULT,
                puntos_activos: perfil.puntos_activos ?? false,
                puntos_valor_punto: perfil.puntos_valor_punto ?? 1,
                puntos_modo: (perfil.puntos_modo as ModoPuntos) || "por_gasto",
                puntos_gasto_monto: perfil.puntos_gasto_monto ?? 10,
                puntos_gasto_pts: perfil.puntos_gasto_pts ?? 1,
                puntos_fijos: perfil.puntos_fijos ?? null,
                // Datos de contacto (migración 043) — opcionales, default vacío
                telefono: perfil.telefono || "",
                correo: perfil.correo || "",
                instagram: perfil.instagram || "",
                facebook: perfil.facebook || "",
                tiktok: perfil.tiktok || "",
                sitio_web: perfil.sitio_web || "",
                maps: perfil.maps || "",
            })
        } catch (e) {
            console.error("Error cargando tenant:", e)
        } finally {
            setCargando(false)
        }
    }

    useEffect(() => {
        // Demo → perfil ficticio en IndexedDB; local → perfil del negocio en
        // IndexedDB; nube → backend con el JWT de Supabase.
        const modo = obtenerModo()
        if (modo === "demo") {
            void cargarDemo()
            return
        }
        if (modo === "local") {
            void cargarLocal()
            return
        }
        cargar()

        const { data: listener } = supabase.auth.onAuthStateChange((event) => {
            if (event === "SIGNED_IN") cargar()
            if (event === "SIGNED_OUT") { setTenant(null); setCargando(false) }
        })

        return () => listener.subscription.unsubscribe()
    }, [])

    const actualizar = useCallback(async (data: Partial<ActualizarTenant>) => {
        if (!tenant?.tenant_id) throw new Error("No hay tenant activo")
        data = { ...data }

        // ── MODO LOCAL / DEMO: escribir perfil en IndexedDB ──
        if (obtenerModo() !== "nube") {
            // Defensa extra aunque la UI oculte el interruptor en demo: nunca
            // dejar activar el modo empleados sin backend que valide PIN/roles.
            if (obtenerModo() === "demo") data = { ...data, modo_empleados: false }
            const d = abrirDB()
            await d.perfil.update(1, data as Partial<PerfilLocal>)
            setTenant(prev => prev ? { ...prev, ...data } as TenantInfo : null)
            return
        }

        // La config del negocio viaja por el backend (afecta cómo se registran
        // ventas/gastos/cobros con puntos y cómo autoriza el servidor); incluye
        // identidad y contacto: PostgREST ya no da acceso directo a tenants.
        const datosApi: Record<string, unknown> = {}
        for (const clave of CLAVES_API) {
            if ((data as Record<string, unknown>)[clave] !== undefined) {
                datosApi[clave] = (data as Record<string, unknown>)[clave]
            }
        }
        if (Object.keys(datosApi).length > 0) {
            const r = await api.actualizarPerfilNegocio(datosApi)
            // Adoptar los valores canonizados por el backend (validaciones/normalización)
            for (const clave of CLAVES_API) {
                if (r[clave] !== undefined) (data as Record<string, unknown>)[clave] = r[clave]
            }
        }

        // Actualizar el estado local inmediatamente (optimistic update)
        setTenant(prev => prev ? { ...prev, ...data } as TenantInfo : null)
    }, [tenant?.tenant_id])

    return (
        <TenantContext.Provider value={{ tenant, cargando, actualizar }}>
            {children}
        </TenantContext.Provider>
    )
}

export function useTenant() {
    return useContext(TenantContext)
}
