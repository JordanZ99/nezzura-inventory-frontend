"use client"
// ==============================================================================
// src/app/gastos/page.tsx — redirección heredada
// Gastos ahora vive como pestaña dentro de Estadísticas
// (/estadisticas?tab=gastos). Se conserva la ruta para enlaces antiguos y
// accesos directos; la redirección es en cliente para ser compatible con el
// export estático del build nativo.
// ==============================================================================

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { CargandoBloque } from "@/components/ui/Loader"

export default function GastosRedirect() {
    const router = useRouter()
    useEffect(() => {
        router.replace("/estadisticas?tab=gastos")
    }, [router])
    return (
        <div style={{ minHeight: "60vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <CargandoBloque mensaje="Abriendo Gastos…" compacto style={{ padding: 24 }} />
        </div>
    )
}
