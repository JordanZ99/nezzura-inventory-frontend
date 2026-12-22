// ==============================================================================
// src/lib/local/repos/clientes.ts
// Cartera de clientes + puntos + CRM básico (etiquetas/interacciones/segmentos)
// — contracto idéntico a routers/clientes.py. El PIN se guarda con SHA-256
// (SubtleCrypto), jamás texto plano, igual que el backend.
//
// Segmentos/LTV: censados en vivo sobre la cartera local (sin ventas
// cruzadas por cliente todavía: coincide con clientes_activos=false del
// perfil local —_fase 3_ conectar el cobro del POS al cliente).
// ==============================================================================

import { abrirDB, ahoraISO } from "../db"
import type {
    Cliente, ClienteDetalle, Etiqueta, Interaccion, LtvResumen,
    MovimientoPuntos, RangoFechas, ResumenClientes, Segmento, TipoInteraccion, TopCliente,
} from "@/types"
import type { ClienteLocal, EtiquetaLocal, InteraccionLocal, MovimientoPuntosLocal } from "../db"
import { redondear } from "./utilidades"
import { resolverRango } from "./stats"

async function hashPin(pin: string): Promise<string> {
    const bytes = new TextEncoder().encode(pin)
    const digest = await crypto.subtle.digest("SHA-256", bytes)
    return btoa(String.fromCharCode(...new Uint8Array(digest)))
}

/** Fila Cliente de cartera con etiquetas sincronizadas. */
async function aCliente(c: ClienteLocal): Promise<Cliente> {
    const d = abrirDB()
    const relaciones = await d.clientes_cliente_etiqueta.where("cliente_id").equals(c.id).toArray()
    const etiquetas: Etiqueta[] = []
    for (const rel of relaciones) {
        const et = await d.clientes_etiquetas.get(rel.etiqueta_id)
        if (et) etiquetas.push({ id: et.id, nombre: et.nombre, color: et.color })
    }
    return {
        id: c.id,
        nombre: c.nombre,
        email: c.email,
        telefono: c.telefono,
        notas: c.notas,
        activo: c.activo,
        fecha_registro: c.fecha_registro,
        cumpleanos: c.cumpleanos,
        origen: c.origen,
        etiquetas,
        saldo_puntos: c.saldo_puntos,
        ...await resumenComprasCliente(c.id),
    }
}

/** Compras reales del cliente (órdenes activas): la cartera local ya no las
 *  deja en 0. Se calcula desde las órdenes, que son la fuente de verdad. */
async function resumenComprasCliente(clienteId: string): Promise<{
    compras: number
    total_gastado: number
    ticket_promedio: number
    ultima_compra: string | null
}> {
    const d = abrirDB()
    const ordenes = (await d.ordenes.toArray())
        .filter(o => o.cliente_id === clienteId && o.estado !== "Anulada")
    const compras = ordenes.length
    const total = redondear(ordenes.reduce((s, o) => s + o.total, 0))
    const ultima = compras
        ? ordenes.map(o => o.fecha).sort()[compras - 1].slice(0, 10)
        : null
    return {
        compras,
        total_gastado: total,
        ticket_promedio: compras ? redondear(total / compras) : 0,
        ultima_compra: ultima,
    }
}

// ============================================================================
// CRUD
// ============================================================================
export async function getClientes(params?: { q?: string; incluir_inactivos?: boolean }): Promise<Cliente[]> {
    const d = abrirDB()
    let filas = await d.clientes.orderBy("nombre").toArray()
    if (!params?.incluir_inactivos) filas = filas.filter(c => c.activo)
    if (params?.q) {
        const t = params.q.toLowerCase()
        filas = filas.filter(c =>
            c.nombre.toLowerCase().includes(t) ||
            (c.email || "").toLowerCase().includes(t) ||
            (c.telefono || "").includes(t))
    }
    return Promise.all(filas.map(aCliente))
}

export async function crearCliente(data: {
    nombre: string
    email?: string
    telefono?: string
    pin?: string
    notas?: string
    cumpleanos?: string | null
    origen?: string | null
}): Promise<{ ok: boolean; cliente: Cliente }> {
    const d = abrirDB()
    if ((data.pin || "").length > 0 && !/^\d{4}$/.test(data.pin!)) {
        throw new Error("El PIN debe ser de 4 dígitos.")
    }
    const cliente: ClienteLocal = {
        id: crypto.randomUUID(),
        nombre: data.nombre,
        email: data.email || null,
        telefono: data.telefono || null,
        notas: data.notas || null,
        pin_hash: data.pin ? await hashPin(data.pin) : null,
        activo: true,
        fecha_registro: ahoraISO(),
        cumpleanos: data.cumpleanos ?? null,
        origen: data.origen ?? null,
        saldo_puntos: 0,
        total_gastado: 0,
    }
    await d.clientes.add(cliente)
    return { ok: true, cliente: await aCliente(cliente) }
}

/** Identificación en el POS: valida correo/teléfono + PIN. */
export async function verificarCliente(identificador: string, pin?: string): Promise<{
    ok: boolean
    cliente: { id: string; nombre: string; email: string | null; telefono: string | null; saldo_puntos: number }
}> {
    const d = abrirDB()
    const filas = await d.clientes.toArray()
    const id = identificador.trim().toLowerCase()
    const cliente = filas.find(c => c.activo && (
        (c.email || "").toLowerCase() === id ||
        (c.telefono || "") === identificador.trim()
    ))
    if (!cliente) throw new Error("No encontramos a ningún cliente con ese correo o teléfono.")
    if (cliente.pin_hash) {
        if (!pin) throw new Error("Tu cliente tiene PIN: pídeselo.")
        if (await hashPin(pin) !== cliente.pin_hash) throw new Error("PIN incorrecto.")
    }
    return {
        ok: true,
        cliente: {
            id: cliente.id,
            nombre: cliente.nombre,
            email: cliente.email,
            telefono: cliente.telefono,
            saldo_puntos: cliente.saldo_puntos,
        },
    }
}

export async function getCliente(id: string): Promise<ClienteDetalle> {
    const d = abrirDB()
    const fila = await d.clientes.get(id)
    if (!fila) throw new Error("Cliente no encontrado.")
    const base = await aCliente(fila)
    const movimientos: MovimientoPuntos[] = (await d.clientes_puntos
        .where("cliente_id").equals(id).toArray())
        .sort((a, b) => b.fecha.localeCompare(a.fecha))
        .map(m => ({
            id: m.id,
            tipo: m.tipo,
            puntos: m.puntos,
            valor_monetario: m.valor_monetario,
            concepto: m.concepto,
            fecha: m.fecha,
            orden_id: m.orden_id,
        }))
    const interacciones: Interaccion[] = (await d.clientes_interacciones
        .where("cliente_id").equals(id).toArray())
        .sort((a, b) => b.fecha.localeCompare(a.fecha))
        .map(i => ({
            id: i.id, tipo: i.tipo, texto: i.texto,
            creado_por: i.creado_por, fecha: i.fecha,
        }))
    const ultimasCompras = (await d.ordenes.toArray())
        .filter(o => o.cliente_id === id && o.estado !== "Anulada")
        .sort((a, b) => b.fecha.localeCompare(a.fecha))
        .slice(0, 10)
        .map(o => ({
            id: o.id,
            n_ticket: o.n_ticket,
            fecha_ts: o.fecha,
            total: o.total,
            cantidad_items: o.cantidad_items,
        }))
    return { ...base, movimientos, ultimas_compras: ultimasCompras, interacciones }
}

export async function actualizarCliente(
    id: string,
    data: { nombre?: string; email?: string; telefono?: string; pin?: string; notas?: string; activo?: boolean; cumpleanos?: string | ""; origen?: string }
): Promise<{ ok: boolean; cliente: ClienteDetalle }> {
    const d = abrirDB()
    const fila = await d.clientes.get(id)
    if (!fila) throw new Error("Cliente no encontrado.")
    const cambios: Partial<ClienteLocal> = {}
    if (data.nombre !== undefined) cambios.nombre = data.nombre
    if (data.email !== undefined) cambios.email = data.email || null
    if (data.telefono !== undefined) cambios.telefono = data.telefono || null
    if (data.notas !== undefined) cambios.notas = data.notas || null
    if (data.activo !== undefined) cambios.activo = data.activo
    if (data.cumpleanos !== undefined) cambios.cumpleanos = data.cumpleanos === "" ? null : data.cumpleanos
    if (data.origen !== undefined) cambios.origen = data.origen || null
    if (data.pin !== undefined) {
        cambios.pin_hash = data.pin ? await hashPin(data.pin) : null    // "" = quitar PIN
    }
    await d.clientes.update(id, cambios)
    return { ok: true, cliente: await getCliente(id) }
}

export async function eliminarCliente(id: string): Promise<{ ok: boolean; mensaje: string }> {
    const d = abrirDB()
    await d.clientes.update(id, { activo: false })    // baja lógica (historial queda)
    return { ok: true, mensaje: "Cliente dado de baja." }
}

// ============================================================================
// Puntos (ledger: ganados | canjeados | ajuste)
// ============================================================================
export async function registrarMovimientoPuntos(m: {
    cliente_id: string
    tipo: "ganados" | "canjeados" | "ajuste"
    puntos: number
    valor_monetario?: number | null
    concepto?: string | null
    orden_id?: string | null
}): Promise<MovimientoPuntosLocal> {
    const d = abrirDB()
    const fila: MovimientoPuntosLocal = {
        id: crypto.randomUUID(),
        cliente_id: m.cliente_id,
        tipo: m.tipo,
        puntos: m.puntos,
        valor_monetario: m.valor_monetario ?? null,
        concepto: m.concepto ?? null,
        fecha: ahoraISO(),
        orden_id: m.orden_id ?? null,
    }
    await d.clientes_puntos.add(fila)
    const c = await d.clientes.get(m.cliente_id)
    if (c) await d.clientes.update(m.cliente_id, {
        saldo_puntos: redondear(c.saldo_puntos + m.puntos),
    })
    return fila
}

export async function ajustarPuntos(
    id: string,
    puntos: number,
    concepto: string
): Promise<{ ok: boolean; saldo_anterior: number; saldo_nuevo: number; cliente: string }> {
    const d = abrirDB()
    const c = await d.clientes.get(id)
    if (!c) throw new Error("Cliente no encontrado.")
    if (puntos === 0) throw new Error("El ajuste no puede ser 0.")
    if (c.saldo_puntos + puntos < 0) throw new Error("El ajuste dejaría el saldo de puntos en negativo.")
    const saldo_anterior = c.saldo_puntos
    await registrarMovimientoPuntos({
        cliente_id: id,
        tipo: "ajuste",
        puntos: Math.round(puntos),
        concepto: concepto || "Ajuste manual",
        valor_monetario: null,
    })
    return { ok: true, saldo_anterior, saldo_nuevo: redondear(c.saldo_puntos + puntos), cliente: c.nombre }
}

// ============================================================================
// CRM: etiquetas
// ============================================================================
export async function getEtiquetas(): Promise<Etiqueta[]> {
    const d = abrirDB()
    const filas = await d.clientes_etiquetas.orderBy("nombre").toArray()
    return filas.map(e => ({ id: e.id, nombre: e.nombre, color: e.color }))
}

export async function crearEtiqueta(nombre: string, color?: string): Promise<{ ok: boolean; etiqueta: Etiqueta }> {
    const d = abrirDB()
    const existentes = await d.clientes_etiquetas.toArray()
    if (existentes.some(e => e.nombre.toLowerCase() === nombre.toLowerCase())) {
        throw new Error("Esa etiqueta ya existe.")
    }
    const fila: EtiquetaLocal = { id: crypto.randomUUID(), nombre, color: color || "#6366f1" }
    await d.clientes_etiquetas.add(fila)
    return { ok: true, etiqueta: { id: fila.id, nombre: fila.nombre, color: fila.color } }
}

export async function actualizarEtiqueta(
    id: string,
    data: { nombre?: string; color?: string }
): Promise<{ ok: boolean; etiqueta: Etiqueta }> {
    const d = abrirDB()
    await d.clientes_etiquetas.update(id, {
        ...(data.nombre !== undefined ? { nombre: data.nombre } : {}),
        ...(data.color !== undefined ? { color: data.color } : {}),
    })
    const fila = await d.clientes_etiquetas.get(id)
    if (!fila) throw new Error("Etiqueta no encontrada.")
    return { ok: true, etiqueta: { id: fila.id, nombre: fila.nombre, color: fila.color } }
}

export async function eliminarEtiqueta(id: string): Promise<{ ok: boolean; mensaje: string }> {
    const d = abrirDB()
    await d.clientes_etiquetas.delete(id)
    // Desasignar de los clientes
    const rels = await d.clientes_cliente_etiqueta.where("etiqueta_id").equals(id).toArray()
    for (const r of rels) await d.clientes_cliente_etiqueta.delete([r.cliente_id, r.etiqueta_id])
    return { ok: true, mensaje: "Etiqueta eliminada." }
}

/** Sincroniza el set completo de etiquetas de un cliente (replace-all). */
export async function setEtiquetasCliente(
    idCliente: string,
    etiquetaIds: string[]
): Promise<{ ok: boolean; etiquetas: Etiqueta[] }> {
    const d = abrirDB()
    const actuales = await d.clientes_cliente_etiqueta.where("cliente_id").equals(idCliente).toArray()
    for (const r of actuales) await d.clientes_cliente_etiqueta.delete([r.cliente_id, r.etiqueta_id])
    for (const idEtiqueta of etiquetaIds) {
        await d.clientes_cliente_etiqueta.add({ cliente_id: idCliente, etiqueta_id: idEtiqueta })
    }
    const cliente = await d.clientes.get(idCliente)
    return { ok: true, etiquetas: cliente ? (await aCliente(cliente)).etiquetas : [] }
}

// ============================================================================
// CRM: interacciones (timeline)
// ============================================================================
export async function addInteraccion(
    idCliente: string,
    tipo: TipoInteraccion,
    texto: string,
    creadoPor?: string
): Promise<{ ok: boolean; interaccion: Interaccion }> {
    const d = abrirDB()
    if (!(await d.clientes.get(idCliente))) throw new Error("Cliente no encontrado.")
    const fila: InteraccionLocal = {
        id: crypto.randomUUID(),
        cliente_id: idCliente,
        tipo,
        texto,
        creado_por: creadoPor || "Propietario",
        fecha: ahoraISO(),
    }
    await d.clientes_interacciones.add(fila)
    return {
        ok: true,
        interaccion: {
            id: fila.id, tipo: fila.tipo, texto: fila.texto,
            creado_por: fila.creado_por, fecha: fila.fecha,
        },
    }
}

export async function getInteracciones(idCliente: string, limite = 50): Promise<Interaccion[]> {
    const d = abrirDB()
    const filas = await d.clientes_interacciones.where("cliente_id").equals(idCliente).toArray()
    return filas
        .sort((a, b) => b.fecha.localeCompare(a.fecha))
        .slice(0, limite)
        .map(i => ({ id: i.id, tipo: i.tipo, texto: i.texto, creado_por: i.creado_por, fecha: i.fecha }))
}

// ============================================================================
// Segmentos dinámicos (censados en vivo contra la cartera local)
// ============================================================================
export async function getSegmentos(): Promise<Segmento[]> {
    const d = abrirDB()
    const clientes = (await d.clientes.toArray()).filter(c => c.activo)
    const hoy = new Date()
    function makeSeg(id: string, nombre: string, descripcion: string, incluidos: ClienteLocal[]): Segmento {
        return {
            id, nombre, descripcion,
            conteo: incluidos.length,
            ids: incluidos.map(c => c.id),
        }
    }
    const conPuntos = clientes.filter(c => c.saldo_puntos > 0)
    const conPin = clientes.filter(c => c.pin_hash)
    const conNotas = clientes.filter(c => c.notas)
    const cumpleaneros = clientes.filter(c => {
        if (!c.cumpleanos) return false
        const [, mesDia] = c.cumpleanos.split("-")
        const hoyMesDia = `${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`
        return mesDia === hoyMesDia
    })
    return [
        makeSeg("puntos", "Con puntos", "Aún tienen saldo de puntos por canjear.", conPuntos),
        makeSeg("pin", "Con PIN", "Configuraron PIN para identificarse en el POS.", conPin),
        makeSeg("notas", "Con notas", "Tiene notas de seguimiento escritas.", conNotas),
        makeSeg("cumple", "Cumpleañeros de hoy", "Su cumpleaños es hoy.", cumpleaneros),
    ]
}

// ============================================================================
// LTV: se calcula en vivo con las órdenes activas con cliente (como la nube)
// ============================================================================
export async function getLtv(horizonteMeses = 12): Promise<LtvResumen> {
    const d = abrirDB()
    const clientes = (await d.clientes.toArray()).filter(c => c.activo)
    const ordenes = (await d.ordenes.toArray()).filter(o => o.estado !== "Anulada" && o.cliente_id)

    const agg = new Map<string, { compras: number; gasto: number; primera: string; ultima: string }>()
    for (const o of ordenes) {
        const id = o.cliente_id as string
        const e = agg.get(id) || { compras: 0, gasto: 0, primera: o.fecha, ultima: o.fecha }
        e.compras += 1
        e.gasto = redondear(e.gasto + o.total)
        if (o.fecha < e.primera) e.primera = o.fecha
        if (o.fecha > e.ultima) e.ultima = o.fecha
        agg.set(id, e)
    }

    const hoy = new Date()
    const filas: LtvResumen["clientes"] = clientes.map(c => {
        const e = agg.get(c.id)
        const compras = e?.compras ?? 0
        const gasto = redondear(e?.gasto ?? 0)
        const ticket = compras ? redondear(gasto / compras) : 0
        const diasSin = e?.ultima
            ? Math.max(0, Math.round((hoy.getTime() - new Date(`${e.ultima.slice(0, 10)}T12:00:00`).getTime()) / 86400000))
            : 0
        let frecuencia = 0
        if (compras && e) {
            const [y, m] = e.primera.slice(0, 7).split("-").map(Number)
            const meses = Math.max(1, (hoy.getFullYear() - y) * 12 + (hoy.getMonth() + 1 - m) + 1)
            frecuencia = redondear(compras / meses)
        }
        const ltvProyectado = compras
            ? redondear(ticket * Math.min(Math.max(frecuencia, 0.5), 4) * Math.min(horizonteMeses, 12))
            : 0
        return {
            cliente_id: c.id,
            nombre: c.nombre,
            activo: c.activo,
            compras,
            gasto,
            ticket_promedio: ticket,
            frecuencia_mensual: frecuencia,
            dias_sin_comprar: diasSin,
            ltv_historico: gasto,
            ltv_proyectado: ltvProyectado,
        }
    })
    const conCompras = filas.filter(f => f.compras > 0)
    const recurrentes = filas.filter(f => f.compras > 1).length
    return {
        global: {
            horizonte_meses: horizonteMeses,
            tasa_retencion: conCompras.length ? recurrentes / conCompras.length : 0,
            clientes_con_compras: conCompras.length,
            clientes_recurrentes: recurrentes,
            ltv_promedio_proyectado: conCompras.length
                ? redondear(conCompras.reduce((s, f) => s + f.ltv_proyectado, 0) / conCompras.length)
                : 0,
            gasto_total_historico: redondear(filas.reduce((s, f) => s + f.gasto, 0)),
        },
        segmentos: [],
        clientes: filas,
    }
}

export async function getStatsClientes(
    params?: RangoFechas & { todo?: boolean }
): Promise<ResumenClientes & { top_clientes: TopCliente[] }> {
    const d = abrirDB()
    const { desde, hasta } = resolverRango(params)
    const enVentana = (fecha: string): boolean => {
        const dia = fecha.slice(0, 10)
        return (!desde || dia >= desde) && (!hasta || dia <= hasta)
    }
    const clientes = await d.clientes.toArray()
    const activos = clientes.filter(c => c.activo)
    const porId = new Map(clientes.map(c => [c.id, c]))

    const ordenes = await d.ordenes.toArray()
    const activas = ordenes.filter(o => o.estado !== "Anulada")
    const delPeriodo = activas.filter(o => enVentana(o.fecha))
    const ident = delPeriodo.filter(o => o.cliente_id)
    const ticketsTotal = delPeriodo.length
    const ticketsIdent = ident.length
    const promedio = (arr: typeof delPeriodo): number =>
        arr.length ? redondear(arr.reduce((s, o) => s + o.total, 0) / arr.length) : 0
    const ticketCon = promedio(ident)
    const ticketSin = promedio(delPeriodo.filter(o => !o.cliente_id))

    // Recurrentes: clientes con más de una compra en TODO el histórico (igual
    // que el backend), no solo en el período mostrado.
    const comprasPorCliente = new Map<string, number>()
    for (const o of activas) {
        if (o.cliente_id) comprasPorCliente.set(o.cliente_id, (comprasPorCliente.get(o.cliente_id) || 0) + 1)
    }
    const recurrentes = [...comprasPorCliente.values()].filter(n => n > 1).length
    const nuevosPeriodo = clientes.filter(c => enVentana(c.fecha_registro)).length

    // Ledger de puntos dentro del período
    const movs = await d.clientes_puntos.toArray()
    const movsPeriodo = movs.filter(m => enVentana(m.fecha))
    const ganados = redondear(movsPeriodo.filter(m => m.tipo === "ganados").reduce((s, m) => s + m.puntos, 0))
    const canjeados = redondear(movsPeriodo.filter(m => m.tipo === "canjeados").reduce((s, m) => s + Math.abs(m.puntos), 0))
    const ajustados = redondear(movsPeriodo.filter(m => m.tipo === "ajuste").reduce((s, m) => s + Math.abs(m.puntos), 0))
    const saldo = redondear(activos.reduce((s, c) => s + c.saldo_puntos, 0))
    const valorPunto = 1

    // Sala de honor: clientes por gasto del período
    const porCliente = new Map<string, { compras: number; total: number; ultima: string }>()
    for (const o of ident) {
        const id = o.cliente_id as string
        const e = porCliente.get(id) || { compras: 0, total: 0, ultima: "" }
        e.compras += 1
        e.total = redondear(e.total + o.total)
        if (o.fecha > e.ultima) e.ultima = o.fecha
        porCliente.set(id, e)
    }
    const top: TopCliente[] = [...porCliente.entries()]
        .map(([id, e]) => {
            const c = porId.get(id)
            return {
                id,
                nombre: c?.nombre || "Cliente",
                telefono: c?.telefono ?? null,
                email: c?.email ?? null,
                compras: e.compras,
                total_gastado: e.total,
                saldo_puntos: c?.saldo_puntos ?? 0,
                ultima_compra: e.ultima || null,
            }
        })
        .sort((a, b) => b.total_gastado - a.total_gastado)
        .slice(0, 10)

    // Serie temporal: por día si el rango es corto, por mes si es amplio.
    const hoyISO = new Date().toISOString().slice(0, 10)
    const inicio = desde || (delPeriodo.length ? delPeriodo.map(o => o.fecha.slice(0, 10)).sort()[0] : hoyISO)
    const fin = hasta || hoyISO
    const spanDias = Math.max(1, Math.round(
        (new Date(`${fin}T12:00:00`).getTime() - new Date(`${inicio}T12:00:00`).getTime()) / 86400000
    ) + 1)
    const porMes = Boolean(params?.todo) || spanDias > 62
    const claveCubo = (fecha: string): string => {
        const dia = fecha.slice(0, 10)
        return porMes ? `${dia.slice(0, 7)}-01` : dia
    }
    const cubos = new Map<string, ResumenClientes["serie"][number]>()
    const cubo = (periodo: string) => {
        let e = cubos.get(periodo)
        if (!e) {
            e = { periodo, otorgados: 0, canjeados: 0, tickets: 0, identificadas: 0, total_venta: 0 }
            cubos.set(periodo, e)
        }
        return e
    }
    for (const o of delPeriodo) {
        const e = cubo(claveCubo(o.fecha))
        e.tickets += 1
        if (o.cliente_id) e.identificadas += 1
        e.total_venta = redondear(e.total_venta + o.total)
    }
    for (const m of movsPeriodo) {
        const e = cubo(claveCubo(m.fecha))
        if (m.tipo === "ganados") e.otorgados = redondear(e.otorgados + m.puntos)
        else if (m.tipo === "canjeados") e.canjeados = redondear(e.canjeados + Math.abs(m.puntos))
    }
    const serie = [...cubos.values()].sort((a, b) => a.periodo.localeCompare(b.periodo))

    return {
        clientes_total: clientes.length,
        clientes_activos: activos.length,
        clientes_nuevos_periodo: nuevosPeriodo,
        clientes_recurrentes: recurrentes,
        pct_recurrentes: clientes.length ? redondear((recurrentes / clientes.length) * 100) : 0,
        puntos_otorgados: ganados,
        puntos_canjeados: canjeados,
        puntos_ajustados: ajustados,
        pct_canjeados: ganados > 0 ? redondear((canjeados / ganados) * 100) : 0,
        saldo_puntos: saldo,
        valor_punto: valorPunto,
        pasivo_monetario: redondear(saldo * valorPunto),
        tickets_total: ticketsTotal,
        tickets_identificadas: ticketsIdent,
        pct_identificadas: ticketsTotal ? redondear((ticketsIdent / ticketsTotal) * 100) : 0,
        ticket_con_cliente: ticketCon,
        ticket_sin_cliente: ticketSin,
        diferencia_ticket: redondear(ticketCon - ticketSin),
        top_clientes: top,
        serie,
    }
}
