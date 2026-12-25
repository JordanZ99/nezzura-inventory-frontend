// ==============================================================================
// src/types/empleados.ts
// Roles configurables por tenant y acceso de empleados con passkeys
// (migración 107). Sin PIN: el teléfono del empleado se vincula con QR y una
// passkey WebAuthn; la sesión viaja en cookie HttpOnly de 30 días.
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

/** Fila pública de `empleados` (sin credenciales ni datos de auth). */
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

/** Snapshot de sesión que devuelve /auth/empleado/yo, login y vinculación. */
export interface SesionEmpleado {
    id: string
    nombre: string
    rol_id?: string | null
    rol_clave?: string | null
    rol_nombre?: string | null
    es_propietario?: boolean
    activo?: boolean
    permisos: PermisosRol
    interfaz: SeccionInterfaz[]
    inicio: string
    creado_en?: string | null
    expira_en?: string | null
}

/** Dispositivo (passkey) vinculado a un empleado. */
export interface DispositivoEmpleado {
    id: string
    nombre: string
    device_type?: string | null
    backed_up?: boolean
    creado_en?: string | null
    ultimo_uso_en?: string | null
}

/** Invitación de un solo uso para vincular un teléfono por QR. */
export interface InvitacionEmpleado {
    ok: boolean
    invitacion_id: string
    token: string
    expira_en: string
    minutos: number
}

/** Opciones WebAuthn que devuelve el backend (JSON de py_webauthn). */
export type OpcionesWebAuthn = Record<string, unknown>

export interface OpcionesVinculacion {
    desafio_id: string
    expira_en: string
    empleado: { id: string; nombre: string; empresa: string }
    opciones: OpcionesWebAuthn
}

export interface OpcionesLoginEmpleado {
    desafio_id: string
    expira_en: string
    opciones: OpcionesWebAuthn
}

export interface RespuestaSesionEmpleado {
    ok: boolean
    empleado: SesionEmpleado
    expira_en?: string | null
}
