"use client"
// ==============================================================================
// src/hooks/useRespaldo.ts
// Descarga del respaldo de datos para Ajustes → Almacenamiento y respaldo.
// Nube: JSON/XLSX del backend. Local/demo: dump completo de IndexedDB (JSON)
// o CSV compatible con Excel (sin dependencias extra).
// ==============================================================================

import { useState } from "react"
import { descargarDatosJson, descargarDatosXlsx } from "@/lib/api"
import { obtenerModo } from "@/lib/local/modo"
import { exportarJson, exportarCsv } from "@/lib/local/repos/copia"
import { useToast } from "@/components/ui/Toast"

export function useRespaldo() {
    const { mostrarMsg } = useToast()
    const [descargando, setDescargando] = useState<"json" | "xlsx" | null>(null)

    async function descargarJson() {
        if (descargando) return
        setDescargando("json")
        try {
            if (obtenerModo() !== "nube") {
                await exportarJson()
                mostrarMsg(true, "Respaldo local descargado — guárdalo en un lugar seguro")
            } else {
                await descargarDatosJson()
                mostrarMsg(true, "Respaldo JSON descargado — guárdalo en un lugar seguro")
            }
        } catch (err: unknown) {
            mostrarMsg(false, err instanceof Error ? err.message : "Error al descargar el respaldo")
        } finally {
            setDescargando(null)
        }
    }

    async function descargarExcel() {
        if (descargando) return
        setDescargando("xlsx")
        try {
            if (obtenerModo() !== "nube") {
                await exportarCsv()
                mostrarMsg(true, "Archivo CSV descargado — se abre en Excel")
            } else {
                await descargarDatosXlsx()
                mostrarMsg(true, "Archivo Excel descargado")
            }
        } catch (err: unknown) {
            mostrarMsg(false, err instanceof Error ? err.message : "Error al descargar el Excel")
        } finally {
            setDescargando(null)
        }
    }

    return { descargando, descargarJson, descargarExcel }
}
