// ==============================================================================
// src/lib/terminalesPresets.ts
// Presets de terminales con tarifas de referencia en México (diciembre 2026).
//
// La app calcula la comisión como `monto × % / 100 + fija` SIN agregar IVA,
// así que los porcentajes y la cuota fija de cada preset ya incluyen el IVA
// (16%) para que la comisión estimada coincida con lo que realmente descuenta
// la terminal. Son valores editables después de agregar la terminal.
// ==============================================================================

export interface PresetTerminal {
    id: string
    nombre: string
    banco: string
    comision_debito_pct: number
    comision_credito_pct: number
    comision_fija: number
    /** Tarifa tal como la publica la marca (sin IVA). */
    tarifaPublicada: string
    /** Aclaración corta para elegir el preset correcto. */
    nota: string
}

export const PRESETS_TERMINALES: PresetTerminal[] = [
    {
        id: "clip-estandar",
        nombre: "Clip",
        banco: "",
        // 3.6% + IVA
        comision_debito_pct: 4.176,
        comision_credito_pct: 4.176,
        comision_fija: 0,
        tarifaPublicada: "3.6% + IVA",
        nota: "Tarifa estándar para débito y crédito.",
    },
    {
        id: "clip-cuenta-nueva",
        nombre: "Clip (cuenta nueva)",
        banco: "",
        // 2.99% + $1 + IVA
        comision_debito_pct: 3.4684,
        comision_credito_pct: 3.4684,
        comision_fija: 1.16,
        tarifaPublicada: "2.99% + $1 + IVA",
        nota: "Mientras vendas $10,000 o más al mes. Incluye $1.16 fijos con IVA.",
    },
    {
        id: "mercado-pago-point",
        nombre: "Mercado Pago Point",
        banco: "",
        // 3.5% + IVA
        comision_debito_pct: 4.06,
        comision_credito_pct: 4.06,
        comision_fija: 0,
        tarifaPublicada: "3.5% + IVA",
        nota: "Débito y crédito. Los meses sin intereses agregan sobretasa.",
    },
    {
        id: "bbva-tpv-pyme",
        nombre: "BBVA TPV Pyme",
        banco: "",
        // 2.50% + IVA
        comision_debito_pct: 2.9,
        comision_credito_pct: 2.9,
        comision_fija: 0,
        tarifaPublicada: "2.50% + IVA",
        nota: "Requiere cuenta de cheques BBVA; puede haber renta si facturas menos de $25,000 al mes.",
    },
]
