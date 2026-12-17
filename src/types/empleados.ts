// ==============================================================================
// src/types/empleados.ts
// Empleados y roles configurables por tenant (migraciones 091/092): cuentas
// humanas del POS con PIN y un rol del catálogo propio (`roles_tenant`). La
// tablet sigue autenticada con el JWT del negocio y el empleado entra ENCIMA
// con su PIN — modelo device code + employee passcode.
//
// Hasta la fase 4 los permisos/interfaz del rol son gating de la UI del POS:
// el JWT del negocio sigue siendo la credencial real del servidor.
// ==============================================================================

export type PermisoRol =
    | "pos"
    | "mesas"
    | "cocina"
    | "cancelar_ordenes"
    | "mesas_gestionar"
    | "inventario"
    | "estadisticas"
    | "gastos"
    | "clientes"
    | "cobros"
    | "ordenes"
    | "empleados"
    | "ajustes"

export type SeccionInterfaz =
    | "pos"
    | "inventario"
    | "estadisticas"
    | "gastos"
    | "cobros"
    | "ordenes"
    | "empleados"
    | "ajustes"

export type PermisosRol = Record<PermisoRol, boolean>

/** Rol configurable del negocio (tabla `roles_tenant`). */
export interface RolTenant {
    id: string
    clave: string
    nombre: string
    descripcion: string
    permisos: PermisosRol
    interfaz: SeccionInterfaz[]
    inicio: string
    es_sistema: boolean
    es_propietario: boolean
    creado_en?: string | null
    actualizado_en?: string | null
}

export interface NuevoRol {
    nombre: string
    descripcion?: string | null
    clave?: string | null
    permisos?: Partial<PermisosRol> | null
    interfaz?: SeccionInterfaz[] | null
    inicio?: string | null
}

export interface ActualizarRol {
    nombre?: string
    descripcion?: string | null
    permisos?: Partial<PermisosRol> | null
    interfaz?: SeccionInterfaz[] | null
    inicio?: string | null
}

/** Fila pública de `empleados` (el PIN/hash nunca sale del backend). */
export interface Empleado {
    id: string
    nombre: string
    rol_id?: string | null
    rol_clave?: string | null
    rol_nombre?: string | null
    es_propietario?: boolean
    activo: boolean
    creado_en?: string | null
}

/**
 * Sesión de empleado activa en ESTA tablet. Vive en localStorage
 * (`pos_empleado:{tenant_id}`) para sobrevivir recargas. Guarda el snapshot
 * del rol (permisos/interfaz/inicio) que devolvió /empleados/verificar para
 * aplicar la UI sin depender de otra petición. `esDueno` marca la sesión de
 * configuración inicial sin empleados ("Entrar como dueño").
 */
export interface SesionEmpleado {
    id: string | null
    nombre: string
    rol_id?: string | null
    rol_clave?: string | null
    rol_nombre?: string | null
    es_propietario?: boolean
    permisos: PermisosRol
    interfaz: SeccionInterfaz[]
    inicio: string
    esDueno?: boolean
    /** Solo para migrar sesiones guardadas con el formato anterior (091). */
    rol?: "mesero" | "gerente"
}

/** Empleado con el snapshot de su rol que devuelve POST /empleados/verificar. */
export interface EmpleadoVerificado extends Empleado {
    permisos: PermisosRol
    interfaz: SeccionInterfaz[]
    inicio: string
}

export interface RespuestaVerificarEmpleado {
    ok: boolean
    empleado?: EmpleadoVerificado
    mensaje?: string
}
