"use client"
// ==============================================================================
// src/hooks/useModoApp.ts
// Modo de ejecución de la app (nube / local-offline / demo) resuelto tras montar.
// El modo vive en localStorage/cookie, así que en el servidor siempre sería
// "nube": leerlo en un efecto evita romper la hidratación en Ajustes.
// ==============================================================================

import { useEffect, useState } from "react"
import { obtenerModo } from "@/lib/local/modo"

export function useModoApp() {
    const [modo, setModo] = useState<string | null>(null)
    useEffect(() => { setModo(obtenerModo()) }, [])

    const cargando = modo === null
    return {
        modo,
        cargando,
        /** true en modo offline híbrido y en la demo (no hay backend). */
        modoLocal: !cargando && modo !== "nube",
        esDemo: modo === "demo",
    }
}
