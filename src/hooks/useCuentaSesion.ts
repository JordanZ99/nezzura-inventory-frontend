"use client"
// ==============================================================================
// src/hooks/useCuentaSesion.ts
// Datos mínimos de la cuenta para Ajustes → Tu cuenta:
//   - useEmailCuenta: correo del usuario autenticado (demo/nube)
//   - useCerrarSesion: cierre de sesión/ demo/ modo offline con la misma
//     semántica de siempre (passkey del empleado o Supabase del dueño).
// ==============================================================================

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase"
import { obtenerModo } from "@/lib/local/modo"
import { salirDemo } from "@/lib/local/demo"
import { salirModoOffline } from "@/lib/local/hibrido"
import { useEmpleado } from "@/contexts/EmpleadoContext"

export function useEmailCuenta() {
    const [cargando, setCargando] = useState(true)
    const [userEmail, setUserEmail] = useState<string | null>(null)

    useEffect(() => {
        if (obtenerModo() === "demo") {
            setUserEmail("Cuenta de ejemplo (demo)")
            setCargando(false)
            return
        }
        let vivo = true
        async function loadData() {
            try {
                const { data: { user } } = await supabase.auth.getUser()
                if (vivo && user) setUserEmail(user.email ?? "Usuario Nezzura Digital")
            } catch (e) {
                console.error("Error cargando correo de la cuenta:", e)
            } finally {
                if (vivo) setCargando(false)
            }
        }
        void loadData()
        return () => { vivo = false }
    }, [])

    return { cargando, userEmail }
}

export function useCerrarSesion() {
    const router = useRouter()
    const { salir } = useEmpleado()

    return async function cerrarSesion() {
        // Demo: no hay sesión Supabase; se sale del modo demo y se vuelve al login.
        if (obtenerModo() === "demo") {
            salirDemo()
            window.location.assign("/login")
            return
        }
        if (obtenerModo() === "local") {
            salirModoOffline()
            window.location.assign("/login")
            return
        }
        // Nube: cierra la sesión activa (passkey de empleado o Supabase del dueño).
        try {
            await salir()
        } catch {
            // Igual navegamos a /login; la cookie/flag local ya se limpió.
        }
        router.replace("/login")
    }
}
