"use client"
// ==============================================================================
// src/components/EmpleadoGate.tsx
// Puerta de empleado para el home de CUALQUIER giro (migración 092).
//
// - `tenant.modo_empleados = false` → no hace nada: deja pasar el contenido.
// - `true` → exige una sesión de empleado en esta tablet; si no la hay muestra
//   LoginEmpleado a pantalla completa. Así el modo empleados ya no depende de
//   que el giro sea 'restaurante'.
// ==============================================================================

import { useTenant } from "@/contexts/TenantContext"
import { useEmpleado } from "@/contexts/EmpleadoContext"
import { LoginEmpleado } from "@/components/mesas/LoginEmpleado"

export default function EmpleadoGate({ children }: { children: React.ReactNode }) {
    const { tenant, cargando: cargandoTenant } = useTenant()
    const { empleado, cargando, modoEmpleados } = useEmpleado()

    if (cargandoTenant || cargando) {
        return (
            <div style={{
                minHeight: "100vh", background: "var(--gradient-1)",
                display: "flex", alignItems: "center", justifyContent: "center",
                color: "#fff", fontWeight: 700, fontSize: "0.9rem",
            }}>
                Cargando sesión de empleado…
            </div>
        )
    }
    // Con el modo apagado no se exige PIN ni se restringe la interfaz.
    if (!modoEmpleados) return <>{children}</>
    if (!tenant) return <>{children}</>
    if (!empleado) return <LoginEmpleado />
    return <>{children}</>
}
