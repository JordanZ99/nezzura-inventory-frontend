"use client"
// ==============================================================================
// src/components/EmpleadoGate.tsx
// Puerta de empleado para el home de CUALQUIER giro (migración 092).
//
// - Mientras carga el tenant se muestra un loader NEUTRO: todavía no se sabe
//   si el negocio tiene `modo_empleados` activo y no se debe hablar de
//   "sesión de empleado" a un negocio que ni siquiera usa el modo.
// - `tenant.modo_empleados = false` → no hace nada: deja pasar el contenido
//   sin esperar la lectura de la sesión de empleado.
// - `true` → espera la sesión de la tablet; si no la hay muestra LoginEmpleado
//   a pantalla completa.
// ==============================================================================

import { useTenant } from "@/contexts/TenantContext"
import { useEmpleado } from "@/contexts/EmpleadoContext"
import { LoginEmpleado } from "@/components/mesas/LoginEmpleado"
import { CargandoPantalla } from "@/components/ui/Loader"

const FONDO_GATE = "var(--gradient-1)"

export default function EmpleadoGate({ children }: { children: React.ReactNode }) {
    const { tenant, cargando: cargandoTenant } = useTenant()
    const { empleado, cargando, modoEmpleados } = useEmpleado()

    // 1) Aún no se conoce el negocio: loader neutro, sin mencionar empleados.
    if (cargandoTenant) {
        return (
            <CargandoPantalla
                mensaje="Cargando…"
                fondo={FONDO_GATE}
                colorTexto="#fff"
                colorBarra="#fff"
                fondoBarra="rgba(255,255,255,0.25)"
            />
        )
    }
    // 2) Modo apagado: el home no depende de la sesión de empleado.
    if (!modoEmpleados) return <>{children}</>
    // 3) Modo activo: ahora sí se espera el snapshot de la sesión local.
    if (cargando) {
        return (
            <CargandoPantalla
                mensaje="Cargando sesión de empleado…"
                fondo={FONDO_GATE}
                colorTexto="#fff"
                colorBarra="#fff"
                fondoBarra="rgba(255,255,255,0.25)"
            />
        )
    }
    if (!tenant) return <>{children}</>
    if (!empleado) return <LoginEmpleado />
    return <>{children}</>
}
