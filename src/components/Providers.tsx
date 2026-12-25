"use client"
// ==============================================================================
// src/components/Providers.tsx
// Wrapper client-side para los proveedores de contexto globales.
// Necesario porque layout.tsx es un Server Component y no puede tener contextos.
//
// La sesión de empleado/PIN anterior se retiró (migración 106). Al montar se
// limpian una sola vez las claves locales que hubieran dejado versiones
// previas del gestor (tokens opacos y snapshot de rol), para no conservar
// credenciales muertas en los dispositivos.
// ==============================================================================

import { useEffect } from "react"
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
            <TenantProvider>
                {children}
            </TenantProvider>
        </QueryProvider>
    )
}
