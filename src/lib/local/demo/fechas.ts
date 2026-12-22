// ==============================================================================
// src/lib/local/demo/fechas.ts
// Fechas de la demo: utilidades de calendario local y el "anclaje" diario.
//
// Los datos de ejemplo se generan relativos al día de la primera visita y se
// guardan en IndexedDB con fechas reales (los repos filtran por texto ISO). Si
// el visitante vuelve otro día, todas las fechas del negocio demo se desplazan
// los días transcurridos: lo que era «hoy» sigue siendo «hoy» y las ventas
// siguen cayendo en «este mes» aunque haya cambiado el mes. El desplazamiento
// arrastra también lo que el visitante registró en la demo.
// ==============================================================================

import type { Table } from "dexie"
import { abrirDB } from "../db"

const CLAVE_ANCLA = "nezzura_demo_ancla"

export function dosDigitos(n: number): string {
    return String(n).padStart(2, "0")
}

/** Día local YYYY-MM-DD (no UTC: el día contable es el del navegador). */
export function diaLocal(d: Date): string {
    return `${d.getFullYear()}-${dosDigitos(d.getMonth() + 1)}-${dosDigitos(d.getDate())}`
}

export function hoyLocal(): string {
    return diaLocal(new Date())
}

function parseDia(dia: string): { y: number; m: number; d: number } | null {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dia)
    if (!m) return null
    return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) }
}

/** Suma (o resta) días a un YYYY-MM-DD usando UTC: sin saltos de horario. */
export function sumarDias(dia: string, dias: number): string {
    const p = parseDia(dia)
    if (!p) return dia
    const t = new Date(Date.UTC(p.y, p.m - 1, p.d + dias))
    return `${t.getUTCFullYear()}-${dosDigitos(t.getUTCMonth() + 1)}-${dosDigitos(t.getUTCDate())}`
}

export function restarDias(dia: string, dias: number): string {
    return sumarDias(dia, -dias)
}

/** Días enteros de `desde` a `hasta` (positivo si hasta es posterior). */
export function diffDias(desde: string, hasta: string): number {
    const a = parseDia(desde)
    const b = parseDia(hasta)
    if (!a || !b) return 0
    const ta = Date.UTC(a.y, a.m - 1, a.d)
    const tb = Date.UTC(b.y, b.m - 1, b.d)
    return Math.round((tb - ta) / 86400000)
}

/** Instante local "YYYY-MM-DDTHH:MM" (mismo formato que ahoraISO()). */
export function fechaHora(dia: string, horas: number, minutos: number): string {
    return `${dia}T${dosDigitos(horas)}:${dosDigitos(minutos)}`
}

export function anclaDemo(): string | null {
    try {
        return localStorage.getItem(CLAVE_ANCLA)
    } catch {
        return null
    }
}

export function guardarAnclaDemo(dia: string): void {
    try {
        localStorage.setItem(CLAVE_ANCLA, dia)
    } catch { /* sin storage: se pierde el anclaje, no el funcionamiento */ }
}

export function borrarAnclaDemo(): void {
    try {
        localStorage.removeItem(CLAVE_ANCLA)
    } catch { /* noop */ }
}

/**
 * Tablas y campos con fecha que se desplazan. Solo fechas de negocio (no ids,
 * ni cumpleaños, ni marcas técnicas de sync). `clientes.cumpleanos` es MM-DD
 * sin año: no se toca.
 */
const CAMPOS_FECHA: { tabla: string; campos: string[] }[] = [
    { tabla: "ventas", campos: ["fecha"] },
    { tabla: "ordenes", campos: ["fecha"] },
    { tabla: "gastos", campos: ["fecha"] },
    { tabla: "gastos_programados", campos: ["proxima_fecha"] },
    { tabla: "lotes", campos: ["fecha_entrada"] },
    { tabla: "movimientos", campos: ["fecha"] },
    { tabla: "clientes", campos: ["fecha_registro"] },
    { tabla: "clientes_puntos", campos: ["fecha"] },
    { tabla: "clientes_interacciones", campos: ["fecha"] },
    { tabla: "turnos", campos: ["abierta_en", "cerrada_en"] },
    { tabla: "mesas", campos: ["abierta_en", "creada_en"] },
    { tabla: "mesa_items", campos: ["creado_en", "enviado_en"] },
    { tabla: "conteos", campos: ["abierto_at", "cerrado_at"] },
]

/** Desplaza un instante/día ISO conservando la parte de hora. */
export function desplazarFechaISO(valor: string, dias: number): string {
    if (dias === 0 || !parseDia(valor)) return valor
    return sumarDias(valor.slice(0, 10), dias) + valor.slice(10)
}

/**
 * Si el día local avanzó desde el último anclaje, mueve todas las fechas de
 * las tablas demo esos días y actualiza el ancla. Idempotente dentro del día.
 */
export async function asegurarFechasDemo(hoy: string = hoyLocal()): Promise<void> {
    const ancla = anclaDemo()
    if (!ancla) {
        guardarAnclaDemo(hoy)
        return
    }
    const dias = diffDias(ancla, hoy)
    if (dias <= 0) return

    const d = abrirDB()
    await d.transaction("rw", d.tables, async () => {
        for (const { tabla, campos } of CAMPOS_FECHA) {
            const t = (d as unknown as Record<string, Table<Record<string, unknown>, unknown>>)[tabla]
            if (!t) continue
            const filas = await t.toArray()
            const cambiadas: Record<string, unknown>[] = []
            for (const fila of filas) {
                let cambio = false
                for (const campo of campos) {
                    const valor = fila[campo]
                    if (typeof valor !== "string" || !valor) continue
                    const nuevo = desplazarFechaISO(valor, dias)
                    if (nuevo !== valor) {
                        fila[campo] = nuevo
                        cambio = true
                    }
                }
                if (cambio) cambiadas.push(fila)
            }
            if (cambiadas.length > 0) await t.bulkPut(cambiadas)
        }
    })
    guardarAnclaDemo(hoy)
}
