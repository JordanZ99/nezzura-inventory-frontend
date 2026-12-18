// ==============================================================================
// src/lib/formato.ts
// Formato ÚNICO de dinero, números y fechas para toda la interfaz.
//
// ── ¿Por qué existe? ──
// Antes convivían tres estilos: Intl es-MX/MXN (correcto), Intl "us" con $
// manual (mostraba "$1,234.5") y `$${n.toFixed(2)}` (sin separador de miles).
// El dueño veía el mismo monto distinto según la pantalla. Este módulo es el
// único punto que decide cómo se muestra un número o una fecha.
//
// Regla: los componentes NO vuelven a escribir Intl.NumberFormat("us"),
// `$${...toFixed(...)}` ni toLocaleDateString() sin timeZone.
// ==============================================================================

import { parseFechaUTC } from "./fechas"

// Los formatters se crean UNA vez: construirlos en cada fila de cada tabla es
// caro y estas funciones se llaman en listas largas (ventas, inventario, CRM).
const MONEDA = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
})

const NUMERO = new Intl.NumberFormat("es-MX")
const PUNTOS = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 0 })

/** Dinero con centavos: $1,234.50 (el formato que ve el dueño en toda la app). */
export function fmtMoneda(n: number | null | undefined): string {
    return MONEDA.format(Number(n) || 0)
}

// KPI cards: sin centavos y compacto desde millones para que quepa en móvil.
// El valor exacto con centavos se muestra al tocar la KPI (modal de detalle).
const MONEDA_SIN_CENTAVOS = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
})

/** Dinero resumido para tarjetas KPI: $123,457 o $1.2M (sin centavos). */
export function fmtMonedaKpi(n: number | null | undefined): string {
    const valor = Number(n) || 0
    const abs = Math.abs(valor)
    if (abs >= 1_000_000_000) {
        const signo = valor < 0 ? "-" : ""
        return `${signo}$${(abs / 1_000_000_000).toFixed(abs >= 10_000_000_000 ? 0 : 1).replace(/\.0$/, "")}B`
    }
    if (abs >= 1_000_000) {
        const signo = valor < 0 ? "-" : ""
        return `${signo}$${(abs / 1_000_000).toFixed(abs >= 100_000_000 ? 0 : 1).replace(/\.0$/, "")}M`
    }
    return MONEDA_SIN_CENTAVOS.format(valor)
}

/** Número general con separador de miles: 1,234.5 */
export function fmtNumero(n: number | null | undefined): string {
    return NUMERO.format(Number(n) || 0)
}

/** Puntos de fidelidad: siempre enteros (1,234 pts). */
export function fmtPuntos(n: number | null | undefined): string {
    return PUNTOS.format(Math.round(Number(n) || 0))
}

// ── Fechas ────────────────────────────────────────────────────────────────────
// La zona IANA del tenant la pasa el llamador (useTenant().zona_horaria).
// Sin zona se usa la del navegador como fallback: nunca rompe el render.

function opcionesBase(zona: string | undefined, conHora: boolean): Intl.DateTimeFormatOptions {
    return {
        timeZone: zona,
        day: "2-digit",
        month: "short",
        year: "numeric",
        ...(conHora ? { hour: "2-digit", minute: "2-digit" } : {}),
    }
}

/** Fecha legible: "07 dic 2026" (en la zona del negocio). */
export function fmtFecha(iso: string, zona?: string): string {
    const d = parseFechaUTC(iso)
    if (!d) return iso
    return new Intl.DateTimeFormat("es-MX", opcionesBase(zona, false)).format(d)
}

/** Fecha y hora: "07 dic 2026, 20:30" (en la zona del negocio). */
export function fmtFechaHora(iso: string, zona?: string): string {
    const d = parseFechaUTC(iso)
    if (!d) return iso
    return new Intl.DateTimeFormat("es-MX", opcionesBase(zona, true)).format(d)
}

/** Solo hora: "20:30" (en la zona del negocio). */
export function fmtHora(iso: string, zona?: string): string {
    const d = parseFechaUTC(iso)
    if (!d) return iso
    return new Intl.DateTimeFormat("es-MX", {
        timeZone: zona,
        hour: "2-digit",
        minute: "2-digit",
    }).format(d)
}
