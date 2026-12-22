"use client"
// ==============================================================================
// src/app/gastos/programados/page.tsx — redirección heredada
// Los gastos programados viven en la sub-pestaña Programados de la pestaña
// Gastos dentro de Estadísticas.
// ==============================================================================

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { CargandoBloque } from "@/components/ui/Loader"

export default function GastosProgramadosRedirect() {
    const router = useRouter()
    useEffect(() => {
        router.replace("/estadisticas?tab=gastos&sub=programados")
    }, [router])
    return (
        <div style={{ minHeight: "60vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <CargandoBloque mensaje="Abriendo Gastos Programados…" compacto style={{ padding: 24 }} />
        </div>
    )
}
