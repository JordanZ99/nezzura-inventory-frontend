// ==============================================================================
// src/types/empleados.ts
// Empleados del modo restaurante (migración 091): cuentas humanas del POS con
// PIN y rol. La tablet sigue autenticada con el JWT del negocio (Supabase) y
// el empleado entra ENCIMA con su PIN — modelo device code + passcode.
// ==============================================================================

export type RolEmpleado = "mesero" | "gerente";

/** Fila pública de la tabla `empleados` (el PIN/hash nunca sale del backend). */
export interface Empleado {
    id: string;
    nombre: string;
    rol: RolEmpleado;
    activo: boolean;
    creado_en?: string;
}

/**
 * Sesión de empleado activa en ESTA tablet. Vive en localStorage
 * (`pos_empleado:{tenant_id}`) para sobrevivir recargas; `esDueno` marca la
 * sesión sin empleado ("Entrar como dueño") que usa el gerente del negocio.
 */
export interface SesionEmpleado {
    id: string | null;
    nombre: string;
    rol: RolEmpleado;
    esDueno?: boolean;
}

export interface RespuestaVerificarEmpleado {
    ok: boolean;
    empleado?: { id: string; nombre: string; rol: RolEmpleado };
    mensaje?: string;
}
