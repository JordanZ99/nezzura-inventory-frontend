// ==============================================================================
// src/types/empleados.ts
// Empleados y roles configurables por tenant (migraciones 091/092/094): cuentas
// humanas del POS con PIN y un rol del catálogo propio (`roles_tenant`). La
// tablet sigue autenticada con el JWT del negocio y el empleado entra ENCIMA
// con su PIN — modelo device code + employee passcode.
//
// Desde la migración 094 la autorización es real en el servidor: el login
// emite una sesión opaca (`sesion_token`) que viaja en `X-Empleado-Sesion` y
// cada endpoint exige el permiso del rol actual.
// ==============================================================================

export type PermisoRol =
    | "pos"
    | "mesas"
    | "turnos"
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
 * Sesión de empleado activa en ESTA tablet. El snapshot vive en localStorage
 * (`pos_empleado:{tenant_id}`) para aplicar la UI sin otra petición; el token
 * opaco vive aparte en `pos_empleado_token:{tenant_id}` (ver
 * `lib/sesion-empleado.ts`). `esDueno` marca la sesión de configuración
 * inicial sin empleados ("Entrar como dueño"), que vive solo en memoria.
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
    /** Instante fijo de expiración (informativo; el servidor manda). */
    expira_en?: string | null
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
    /** Solo si ok=true: token opaco para la cabecera X-Empleado-Sesion. */
    sesion_token?: string
    expira_en?: string | null
    sesion_horas?: number
    /** Segundos que faltan para terminar el bloqueo por intentos fallidos. */
    segundos_restantes?: number
}

/** Fila mínima que expone GET /empleados/login (pantalla de entrada). */
export interface EmpleadoLogin {
    id: string
    nombre: string
    rol_nombre: string | null
    es_propietario: boolean
}

export interface RespuestaLoginEmpleados {
    hay_empleados: boolean
    empleados: EmpleadoLogin[]
}
