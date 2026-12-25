// ==============================================================================
// src/lib/roles.ts
// Catálogo de permisos, secciones de interfaz y rutas de inicio del editor de
// roles (migración 092). Los valores deben coincidir con backend/database/roles.py.
// ==============================================================================

import type { PermisoRol, PermisosRol, SeccionInterfaz } from "@/types"

export interface DefinicionPermiso {
    clave: PermisoRol
    nombre: string
    descripcion: string
}

export interface DefinicionSeccion {
    clave: SeccionInterfaz
    nombre: string
    ruta: string
    icono: string
}

export const PERMISOS_ROL: DefinicionPermiso[] = [
    { clave: "pos", nombre: "Punto de venta", descripcion: "Cobrar y registrar ventas." },
    { clave: "mesas", nombre: "Mesas", descripcion: "Ver la parrilla y atender órdenes de mesa." },
    { clave: "turnos", nombre: "Turnos de caja", descripcion: "Abrir, cerrar y corregir turnos de caja (arqueo)." },
    { clave: "cocina", nombre: "Cocina", descripcion: "Ver los pedidos abiertos que espera la cocina." },
    { clave: "cancelar_ordenes", nombre: "Cancelar órdenes", descripcion: "Cancelar una orden completa de una mesa." },
    { clave: "mesas_gestionar", nombre: "Gestionar mesas", descripcion: "Crear, editar, eliminar y reordenar mesas." },
    { clave: "inventario", nombre: "Inventario", descripcion: "Productos, lotes, variaciones y existencias." },
    { clave: "estadisticas", nombre: "Estadísticas", descripcion: "Ventas, ganancias y reportes del negocio." },
    { clave: "gastos", nombre: "Gastos", descripcion: "Registrar y consultar gastos (pestaña dentro de Estadísticas)." },
    { clave: "clientes", nombre: "Clientes", descripcion: "Cartera de clientes, puntos y CRM." },
    { clave: "cobros", nombre: "Cobros", descripcion: "Cuotas, cobros y abonos del giro de servicios." },
    { clave: "ordenes", nombre: "Órdenes", descripcion: "Trabajos y órdenes de servicio." },
    { clave: "empleados", nombre: "Empleados", descripcion: "Gestionar la nómina, roles y permisos." },
    { clave: "ajustes", nombre: "Ajustes", descripcion: "Personalización y configuración del negocio." },
]

export const SECCIONES_ROL: DefinicionSeccion[] = [
    { clave: "pos", nombre: "Punto de Venta", ruta: "/", icono: "ShoppingCart" },
    { clave: "inventario", nombre: "Inventario", ruta: "/inventario", icono: "Package" },
    { clave: "estadisticas", nombre: "Estadísticas", ruta: "/estadisticas", icono: "ChartPie" },
    // "gastos" se conserva como alias de interfaz por compatibilidad con roles
    // guardados; su pantalla real es la pestaña Gastos dentro de Estadísticas.
    { clave: "gastos", nombre: "Gastos", ruta: "/estadisticas?tab=gastos", icono: "DollarSign" },
    { clave: "cobros", nombre: "Cobros", ruta: "/cobros", icono: "Wallet" },
    { clave: "ordenes", nombre: "Órdenes", ruta: "/ordenes", icono: "Wrench" },
    { clave: "empleados", nombre: "Empleados", ruta: "/empleados", icono: "Users" },
    { clave: "ajustes", nombre: "Ajustes", ruta: "/personalizacion", icono: "UserRoundPen" },
]

export const INICIOS_ROL: { ruta: string; nombre: string }[] = [
    { ruta: "/", nombre: "Punto de Venta / Inicio" },
    { ruta: "/inventario", nombre: "Inventario" },
    { ruta: "/estadisticas", nombre: "Estadísticas" },
    { ruta: "/gastos", nombre: "Gastos (pestaña de Estadísticas)" },
    { ruta: "/cobros", nombre: "Cobros" },
    { ruta: "/ordenes", nombre: "Órdenes" },
    { ruta: "/empleados", nombre: "Empleados" },
    { ruta: "/personalizacion", nombre: "Ajustes / Personalización" },
]

// El módulo de Cobros es exclusivo del giro servicios (`useModulo("cobros")`).
// En otros giros no se ofrece como sección, permiso ni pantalla de inicio.
// Empleados ya no es sección de menú: se administra dentro de Ajustes → Negocio
// (permiso `empleados`), así que tampoco se ofrece como sección ni inicio.
export function seccionesRolDisponibles(esServicios: boolean): DefinicionSeccion[] {
    return SECCIONES_ROL.filter(s =>
        s.clave !== "empleados" && (esServicios || s.clave !== "cobros"))
}

export function permisosRolDisponibles(esServicios: boolean): DefinicionPermiso[] {
    return esServicios ? PERMISOS_ROL : PERMISOS_ROL.filter(p => p.clave !== "cobros")
}

export function iniciosRolDisponibles(esServicios: boolean): { ruta: string; nombre: string }[] {
    return INICIOS_ROL.filter(i =>
        i.ruta !== "/empleados" && (esServicios || i.ruta !== "/cobros"))
}

export const PERMISOS_VACIOS: PermisosRol = Object.fromEntries(
    PERMISOS_ROL.map(p => [p.clave, false]),
) as PermisosRol

export const PERMISOS_COMPLETOS: PermisosRol = Object.fromEntries(
    PERMISOS_ROL.map(p => [p.clave, true]),
) as PermisosRol

export const INTERFAZ_COMPLETA: SeccionInterfaz[] = SECCIONES_ROL.map(s => s.clave)

/** Completa un mapa de permisos parcial con false en las claves ausentes. */
export function normalizarPermisos(parcial?: Partial<PermisosRol> | null): PermisosRol {
    return Object.fromEntries(
        PERMISOS_ROL.map(p => [p.clave, Boolean(parcial?.[p.clave])]),
    ) as PermisosRol
}

/** Ruta de navegación para una sección del rol (fallback "/"). */
export function rutaDeSeccion(seccion: SeccionInterfaz): string {
    return SECCIONES_ROL.find(s => s.clave === seccion)?.ruta ?? "/"
}

/** Sección que corresponde a una ruta del gestor (undefined = ruta auxiliar). */
export function seccionDeRuta(pathname: string): SeccionInterfaz | undefined {
    if (pathname === "/") return "pos"
    if (pathname === "/personalizacion" || pathname.startsWith("/personalizacion/")) return "ajustes"
    for (const seccion of SECCIONES_ROL) {
        if (seccion.clave === "pos") continue
        if (pathname === seccion.ruta || pathname.startsWith(`${seccion.ruta}/`)) {
            return seccion.clave
        }
    }
    return undefined
}
