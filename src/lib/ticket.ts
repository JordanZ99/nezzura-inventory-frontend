// ==============================================================================
// src/lib/ticket.ts
// Impresión de tickets de 80mm usando SOLO el navegador (window.print), sin
// hardware ni ESC/POS en esta versión: comanda de cocina, cuenta de mesa (pre-
// ticket) y recibo de cobro.
//
// ── Por qué un iframe oculto y no window.open ──
// `window.open` después de un `await` (e.g. tras cobrar en el backend) lo
// bloquean los navegadores como popup. Un iframe oculto con su propio
// documento + `contentWindow.print()` no abre ventanas: imprime solo el ticket
// y deja la app intacta.
//
// Todo texto dinámico pasa por `escaparHtml`: el nombre de un platillo o una
// nota los escribe el usuario y no debe poder inyectar HTML en el ticket.
// ==============================================================================

import { fmtFechaHora, fmtMoneda } from "./formato"

/** Renglón normalizado para cualquier ticket (mesa, carrito o recibo). */
export interface LineaTicket {
    nombre: string
    variacion?: string | null
    cantidad: number
    precioUnitario: number
    notas?: string | null
    categoria?: string | null
}

function escaparHtml(texto: string): string {
    return String(texto ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;")
}

function nombreMetodo(metodo?: string | null): string {
    if (!metodo) return "—"
    const mapa: Record<string, string> = {
        efectivo: "Efectivo",
        tarjeta_debito: "Tarjeta débito",
        tarjeta_credito: "Tarjeta crédito",
        mixto: "Pago mixto",
        transferencia: "Transferencia",
    }
    return mapa[metodo] || metodo.replace(/_/g, " ")
}

// Estilos para papel térmico de 80mm: tipografía monoespaciada, sin colores ni
// fondos (la impresora térmica solo imprime negro). Ancho útil ~72mm.
const CSS_TICKET = `
@page { size: 80mm auto; margin: 3mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body {
    width: 74mm;
    font-family: "Courier New", ui-monospace, monospace;
    font-size: 12px;
    line-height: 1.35;
    color: #000;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
}
.centro { text-align: center; }
.negocio { font-size: 15px; font-weight: 900; letter-spacing: 0.3px; margin: 0; }
.titulo { font-size: 13px; font-weight: 900; text-transform: uppercase; letter-spacing: 1px; margin: 4px 0 0; }
.reimpresion { font-size: 12px; font-weight: 900; margin: 4px 0 0; border: 1px solid #000; padding: 2px 4px; display: inline-block; }
.grande { font-size: 22px; font-weight: 900; margin: 4px 0 0; }
.sub { font-size: 11px; margin: 2px 0 0; }
.sep { border: 0; border-top: 1px dashed #000; margin: 7px 0; }
.tabla { width: 100%; border-collapse: collapse; }
.tabla td { padding: 2px 0; vertical-align: top; }
.cant { width: 28px; font-weight: 900; white-space: nowrap; }
.nombre { font-weight: 700; }
.variacion { font-size: 11px; }
.nota { font-size: 11px; font-weight: 700; padding-left: 28px; }
.precio { text-align: right; white-space: nowrap; padding-left: 6px; }
.total-row td { font-size: 16px; font-weight: 900; padding-top: 4px; }
.fila { display: flex; justify-content: space-between; gap: 8px; margin: 2px 0; }
.fila .valor { font-weight: 700; white-space: nowrap; }
.footer { text-align: center; font-size: 11px; margin-top: 8px; }
`

function documentoHtml(titulo: string, cuerpo: string): string {
    return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>${escaparHtml(titulo)}</title>
<style>${CSS_TICKET}</style>
</head>
<body>${cuerpo}</body>
</html>`
}

/** Imprime un documento HTML en un iframe oculto (sin popups). */
function imprimirHtml(html: string): void {
    if (typeof document === "undefined") return
    // Un solo iframe de impresión a la vez: si quedó uno colgado se limpia.
    document.getElementById("nezzura-print-frame")?.remove()
    const iframe = document.createElement("iframe")
    iframe.id = "nezzura-print-frame"
    iframe.setAttribute("aria-hidden", "true")
    iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;pointer-events:none;"
    document.body.appendChild(iframe)

    const doc = iframe.contentDocument || iframe.contentWindow?.document
    if (!doc) {
        iframe.remove()
        return
    }
    doc.open()
    doc.write(html)
    doc.close()

    const limpiar = () => setTimeout(() => iframe.remove(), 300)
    const win = iframe.contentWindow
    if (!win) {
        iframe.remove()
        return
    }
    win.onafterprint = limpiar
    // Pequeño respiro para que el layout del iframe se pinte antes de imprimir;
    // si onafterprint no dispara (algunos WebViews), se limpia igual después.
    setTimeout(() => {
        try {
            win.focus()
            win.print()
        } catch {
            iframe.remove()
        }
        setTimeout(() => iframe.remove(), 60_000)
    }, 120)
}

function lineasHtml(items: LineaTicket[], conPrecio: boolean): string {
    if (items.length === 0) return `<p class="centro sub">Sin artículos</p>`
    return `<table class="tabla">${items.map(it => {
        const total = Number(it.cantidad) * Number(it.precioUnitario)
        const variacion = it.variacion ? ` <span class="variacion">(${escaparHtml(it.variacion)})</span>` : ""
        const categoria = it.categoria ? ` <span class="variacion">· ${escaparHtml(it.categoria)}</span>` : ""
        const nota = it.notas?.trim()
            ? `<tr><td colspan="3" class="nota">NOTA: ${escaparHtml(it.notas.trim())}</td></tr>`
            : ""
        return `
        <tr>
            <td class="cant">${Number(it.cantidad)}×</td>
            <td class="nombre">${escaparHtml(it.nombre)}${variacion}${categoria}</td>
            ${conPrecio ? `<td class="precio">${escaparHtml(fmtMoneda(total))}</td>` : ""}
        </tr>${nota}`
    }).join("")}</table>`
}

function ahoraTexto(zona?: string): string {
    return fmtFechaHora(new Date().toISOString(), zona)
}

// ── 1. Comanda de cocina ────────────────────────────────────────────────────

export interface DatosComanda {
    negocio: string
    mesaNombre: string
    mesero?: string | null
    items: LineaTicket[]
    zonaHoraria?: string
    /** true cuando se reimprime todo lo ya enviado (el papel se perdió). */
    reimpresion?: boolean
}

/**
 * Ticket para la cocina: SIN precios, cantidad grande, nombre del platillo,
 * variación y NOTAS bien visibles (lo que el cocinero necesita). La cocina
 * nunca toca el sistema: el mesero manda e imprime desde su tablet.
 */
export function imprimirComanda(datos: DatosComanda): void {
    const { negocio, mesaNombre, mesero, items, zonaHoraria, reimpresion } = datos
    const totalPlatillos = items.reduce((a, it) => a + Number(it.cantidad), 0)
    const cuerpo = `
        <div class="centro">
            <p class="negocio">${escaparHtml(negocio)}</p>
            <p class="titulo">${reimpresion ? "Reimpresión de comanda" : "Comanda de cocina"}</p>
            ${reimpresion ? `<p class="reimpresion">*** REIMPRESIÓN ***</p>` : ""}
            <p class="grande">${escaparHtml(mesaNombre)}</p>
            <p class="sub">${escaparHtml(ahoraTexto(zonaHoraria))}${mesero ? ` · Mesero: ${escaparHtml(mesero)}` : ""}</p>
        </div>
        <hr class="sep" />
        ${lineasHtml(items, false)}
        <hr class="sep" />
        <div class="fila"><span>Platillos</span><span class="valor">${totalPlatillos}</span></div>
        <p class="footer">COCINA · Preparar y despachar</p>`
    imprimirHtml(documentoHtml(`Comanda ${mesaNombre}`, cuerpo))
}

// ── 2. Cuenta de mesa (pre-ticket) ──────────────────────────────────────────

export interface DatosCuenta {
    negocio: string
    mesaNombre: string
    mesero?: string | null
    items: LineaTicket[]
    zonaHoraria?: string
}

/** Cuenta completa de la mesa que el mesero imprime cuando el cliente la pide. */
export function imprimirCuenta(datos: DatosCuenta): void {
    const { negocio, mesaNombre, mesero, items, zonaHoraria } = datos
    const total = items.reduce((a, it) => a + Number(it.cantidad) * Number(it.precioUnitario), 0)
    const cuerpo = `
        <div class="centro">
            <p class="negocio">${escaparHtml(negocio)}</p>
            <p class="titulo">Cuenta de mesa</p>
            <p class="grande">${escaparHtml(mesaNombre)}</p>
            <p class="sub">${escaparHtml(ahoraTexto(zonaHoraria))}${mesero ? ` · Mesero: ${escaparHtml(mesero)}` : ""}</p>
        </div>
        <hr class="sep" />
        ${lineasHtml(items, true)}
        <hr class="sep" />
        <table class="tabla">
            <tr class="total-row">
                <td>TOTAL</td>
                <td class="precio">${escaparHtml(fmtMoneda(total))}</td>
            </tr>
        </table>
        <p class="footer">Pre-cuenta · Este documento no es un comprobante fiscal</p>`
    imprimirHtml(documentoHtml(`Cuenta ${mesaNombre}`, cuerpo))
}

// ── 3. Recibo de cobro ──────────────────────────────────────────────────────

export interface DatosRecibo {
    negocio: string
    nTicket?: number | null
    fecha?: string
    zonaHoraria?: string
    mesaNombre?: string | null
    mesero?: string | null
    items: LineaTicket[]
    /** Total cobrado (incluye propina, igual que `total_cobrado` del backend). */
    total: number
    propina?: number
    metodoPago?: string | null
    recibido?: number | null
    cambio?: number | null
    clienteNombre?: string | null
}

/** Recibo del cliente al cobrar una mesa (se imprime automáticamente). */
export function imprimirRecibo(datos: DatosRecibo): void {
    const {
        negocio, nTicket, fecha, zonaHoraria, mesaNombre, mesero, items,
        total, propina = 0, metodoPago, recibido, cambio, clienteNombre,
    } = datos
    const propinaNum = Number(propina) || 0
    const subtotal = Math.max(0, Number(total) - propinaNum)
    const cuerpo = `
        <div class="centro">
            <p class="negocio">${escaparHtml(negocio)}</p>
            <p class="titulo">Recibo de venta</p>
            ${nTicket ? `<p class="sub"><strong>Ticket #${escaparHtml(String(nTicket))}</strong></p>` : ""}
            ${mesaNombre ? `<p class="sub">Mesa: <strong>${escaparHtml(mesaNombre)}</strong></p>` : ""}
            <p class="sub">${escaparHtml(fmtFechaHora(fecha || new Date().toISOString(), zonaHoraria))}${mesero ? ` · ${escaparHtml(mesero)}` : ""}</p>
            ${clienteNombre ? `<p class="sub">Cliente: ${escaparHtml(clienteNombre)}</p>` : ""}
        </div>
        <hr class="sep" />
        ${lineasHtml(items, true)}
        <hr class="sep" />
        <div class="fila"><span>Subtotal</span><span class="valor">${escaparHtml(fmtMoneda(subtotal))}</span></div>
        ${propinaNum > 0 ? `<div class="fila"><span>Propina</span><span class="valor">${escaparHtml(fmtMoneda(propinaNum))}</span></div>` : ""}
        <table class="tabla">
            <tr class="total-row">
                <td>TOTAL</td>
                <td class="precio">${escaparHtml(fmtMoneda(total))}</td>
            </tr>
        </table>
        <hr class="sep" />
        <div class="fila"><span>Pago</span><span class="valor">${escaparHtml(nombreMetodo(metodoPago))}</span></div>
        ${recibido != null && Number(recibido) > 0 ? `<div class="fila"><span>Recibido</span><span class="valor">${escaparHtml(fmtMoneda(Number(recibido)))}</span></div>` : ""}
        ${cambio != null && Number(cambio) > 0 ? `<div class="fila"><span>Cambio</span><span class="valor">${escaparHtml(fmtMoneda(Number(cambio)))}</span></div>` : ""}
        <p class="footer">¡Gracias por su visita!</p>`
    imprimirHtml(documentoHtml(nTicket ? `Ticket #${nTicket}` : "Recibo", cuerpo))
}
