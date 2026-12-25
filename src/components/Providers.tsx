"use client"
// ==============================================================================
// src/components/Providers.tsx
// Wrapper client-side para los proveedores de contexto globales.
// Orden: Auth (Supabase o passkey de empleado) → Tenant → app.
//
// Al montar se limpian una sola vez las claves locales que hubieran dejado
// versiones previas del gestor (sesión/PIN anterior); las nuevas credenciales
// de empleado viven en cookie HttpOnly, no en localStorage.
// ==============================================================================

import { useEffect } from "react"
import { EmpleadoProvider } from "@/contexts/EmpleadoContext"
import { TenantProvider } from "@/contexts/TenantContext"
import QueryProvider from "@/components/QueryProvider"

export default function Providers({ children }: { children: React.ReactNode }) {
    useEffect(() => {
        try {
            const claves: string[] = []
            for (let i = 0; i < localStorage.length; i++) {
                const clave = localStorage.key(i)
                if (
                    clave && (
                        clave.startsWith("pos_empleado_token:") ||
                        clave.startsWith("pos_empleado:") ||
                        clave.startsWith("pos_roles_local:") ||
                        clave.startsWith("pos_empleados_local:")
                    )
                ) {
                    claves.push(clave)
                }
            }
            claves.forEach(clave => localStorage.removeItem(clave))
        } catch {
            // Almacenamiento deshabilitado: no hay claves que limpiar.
        }
    }, [])

    return (
        <QueryProvider>
            <EmpleadoProvider>
                <TenantProvider>
                    {children}
                </TenantProvider>
            </EmpleadoProvider>
        </QueryProvider>
    )
}
