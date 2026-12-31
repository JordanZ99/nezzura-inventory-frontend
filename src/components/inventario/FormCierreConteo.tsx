// ==============================================================================
// src/components/inventario/FormCierreConteo.tsx
// Pantalla de cierre del conteo: lista SOLO las diferencias contra el stock
// VIVO (lo que el backend resolverá) y pide la decisión por renglón:
//   - Faltantes:  Merma (default) | Se vendió | Stock estaba mal
//     'Se vendió' admite un precio REAL por renglón (subasta, descuento,
//     oferta); vacío = precio de lista del lote PEPS (comportamiento previo).
//   - Sobrantes:  Stock estaba mal (default) | Llegó sin registrar (costo/precio opcional)
//   - No registrados (056): renglones manuales — el producto se da de alta
//     con lo contado y, si declaró 'inicial', la venta se declara con el
//     precio REAL capturado (requerido: no hay precio de lista).
// "Todo merma" clasifica en bloque; la fecha aplica a las ventas declaradas
// (para que el bazar del sábado caiga al día contable del sábado). La
// confirmación final resume lo que se aplicará antes de tocar cualquier stock.
// ==============================================================================

import { useMemo, useState } from "react"
import Icon from "@/components/ui/Icon"
import type { ConteoItem, Producto, ResolucionConteoItem } from "@/lib/api"
import { claveConteo } from "@/hooks/useConteoData"
import { fmtMoneda } from "@/lib/formato"

const EPSILON = 0.001

type ResolucionFaltante = "merma" | "venta" | "error_sistema"
type ResolucionSobrante = "entrada_no_registrada" | "error_sistema"
type Resolucion = ResolucionFaltante | ResolucionSobrante

const ETIQUETA_FALTANTE: Record<ResolucionFaltante, string> = {
    merma: "Merma",
    venta: "Se vendió",
    error_sistema: "Stock estaba mal",
}

const ETIQUETA_SOBRANTE: Record<ResolucionSobrante, string> = {
    entrada_no_registrada: "Ingreso no registrado",
    error_sistema: "Stock estaba mal",
}

function hoyLocal(): string {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

interface FilaCierre {
    item: ConteoItem
    contado: number | null
    vivo: number | null
    delta: number | null
}

interface Props {
    items: ConteoItem[]
    inv: Producto[]
    capturas: Record<string, number | null>
    onAplicar: (resoluciones: ResolucionConteoItem[], fecha?: string) => void
    cerrando: boolean
    onVolver: () => void
}

export default function FormCierreConteo({ items, inv, capturas, onAplicar, cerrando, onVolver }: Props) {
    // Decisión por renglón; si el usuario no eligió, se usa el default del signo
    // (merma para faltantes, error_sistema para sobrantes) tanto aquí como en
    // el backend.
    const [resoluciones, setResoluciones] = useState<Record<string, Resolucion>>({})
    // Costo/precio opcionales para "Ingreso no registrado" (default: último lote)
    const [extras, setExtras] = useState<Record<string, { costo: string; precio: string }>>({})
    // Datos por renglón MANUAL: costo unitario (venta + lote), precio a futuro
    // del lote y precio REAL de la venta declarada (requerido si vendió).
    const [manualesExtras, setManualesExtras] = useState<Record<string, { costo: string; precio: string; real: string }>>({})
    // Precio REAL capturado por renglón vendido (subasta, descuento, oferta).
    // Vacío = usar el precio de lista (comportamiento anterior).
    const [preciosReales, setPreciosReales] = useState<Record<string, string>>({})
    const [fecha, setFecha] = useState<string>(hoyLocal())
    const [confirmando, setConfirmando] = useState(false)

    const productoDe = (item: ConteoItem) => inv.find(p => p.producto === item.producto)

    // Stock VIVO del renglón: consolidado del producto o de SU variación.
    // Es el mismo cálculo que hará el backend al cerrar.
    const vivoDe = (item: ConteoItem): number | null => {
        const p = productoDe(item)
        if (!p) return null
        if (item.variacion) return p.variaciones?.find(v => v.nombre === item.variacion)?.stock ?? 0
        return p.stock_total
    }

    // Precio de referencia para estimar las ventas declaradas (el backend usa
    // el precio del lote PEPS: puede variar unos centavos).
    const precioDe = (f: FilaCierre): number => {
        const p = productoDe(f.item)
        if (!p) return 0
        if (f.item.variacion) return p.variaciones?.find(v => v.nombre === f.item.variacion)?.precio ?? p.precio_venta
        return p.precio_venta
    }

    // Precio REAL por unidad del renglón vendido: lo que el usuario capturó
    // en el input (vacío/inválido = precio de lista). Es la misma cifra que
    // enviará el backend al crear las ventas retroactivas.
    const precioRealDe = (f: FilaCierre): number => {
        const texto = preciosReales[claveDe(f.item)]
        if (texto === undefined) return precioDe(f)
        const num = parseFloat(texto.replace(",", "."))
        return isNaN(num) || num < 0 ? precioDe(f) : num
    }

    const filas: FilaCierre[] = useMemo(() => items.map(item => {
        const contado = capturas[claveConteo(item.producto, item.variacion)] ?? null
        // Manual (056): no hay stock de sistema — el "vivo" es el inicial
        // declarado por el usuario (negativo de delta = vendió).
        const manual = (item.origen ?? "snapshot") === "manual"
        const vivo = manual ? (item.inicial ?? null) : vivoDe(item)
        const delta = contado !== null && vivo !== null ? Math.round((contado - vivo) * 1000) / 1000 : null
        return { item, contado, vivo, delta }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }), [items, inv, capturas])

    // Manuales: productos que nunca se registraron (se dan de alta al cerrar).
    const manuales = filas.filter(f => (f.item.origen ?? "snapshot") === "manual")
    const manualesActivos = manuales.filter(f => f.contado !== null)
    const manualesSinContar = manuales.filter(f => f.contado === null)
    // Snapshot: renglones normales con stock del sistema.
    const snapshot = filas.filter(f => (f.item.origen ?? "snapshot") !== "manual")

    /** Uds vendidas de un renglón manual (inicial − contado); null si no declaró inicial. */
    const vendidasDe = (f: FilaCierre): number | null =>
        f.item.inicial != null ? Math.round((f.item.inicial - (f.contado ?? 0)) * 1000) / 1000 : null

    const sinContar = snapshot.filter(f => f.contado === null)
    const omitidos = snapshot.filter(f => f.contado !== null && f.vivo === null)
    const cuadran = snapshot.filter(f => f.delta !== null && Math.abs(f.delta) <= EPSILON)
    const faltantes = snapshot.filter(f => f.delta !== null && f.delta < -EPSILON)
    const sobrantes = snapshot.filter(f => f.delta !== null && f.delta > EPSILON)

    const claveDe = (item: { producto: string; variacion: string }) =>
        claveConteo(item.producto, item.variacion)

    const resolucionDe = (f: FilaCierre): Resolucion => {
        const elegida = resoluciones[claveDe(f.item)]
        if (elegida) return elegida
        return (f.delta ?? 0) < 0 ? "merma" : "error_sistema"
    }

    function elegir(fila: FilaCierre, res: Resolucion) {
        setResoluciones(prev => ({ ...prev, [claveDe(fila.item)]: res }))
    }

    function todoMerma() {
        setResoluciones(prev => {
            const nuevas = { ...prev }
            for (const f of faltantes) nuevas[claveDe(f.item)] = "merma"
            return nuevas
        })
    }

    // ── Resumen que se mostrará en la confirmación (proyección con fichas) ──
    const resumenConfirmacion = useMemo(() => {
        let mermas = 0, mermaUds = 0, mermaCosto = 0
        let ventas = 0, ventaUds = 0, ventaTotal = 0
        let entradas = 0, entradasUds = 0
        let ajustes = 0
        for (const f of faltantes) {
            const res = resolucionDe(f)
            const uds = Math.abs(f.delta ?? 0)
            if (res === "merma") { mermas++; mermaUds += uds; mermaCosto += uds * (productoDe(f.item)?.costo_promedio ?? 0) }
            else if (res === "venta") { ventas++; ventaUds += uds; ventaTotal += uds * precioRealDe(f) }
            else ajustes++
        }
        for (const f of sobrantes) {
            const res = resolucionDe(f)
            const uds = f.delta ?? 0
            if (res === "entrada_no_registrada") { entradas++; entradasUds += uds }
            else ajustes++
        }
        // Manuales (056): venta declarada con precio REAL + alta del remanente
        let manualesAltas = 0, manualesAltasUds = 0
        for (const f of manualesActivos) {
            const ex = manualesExtras[claveDe(f.item)]
            const parse = (s?: string) => { const n = parseFloat((s ?? "").replace(",", ".")); return isNaN(n) || n < 0 ? null : n }
            const real = parse(ex?.real)
            const vendidas = vendidasDe(f)
            if (vendidas !== null && vendidas > EPSILON) {
                ventas++
                ventaUds += vendidas
                ventaTotal += vendidas * (real ?? 0)
            }
            if ((f.contado ?? 0) > EPSILON) { manualesAltas++; manualesAltasUds += f.contado ?? 0 }
        }
        return { mermas, mermaUds, mermaCosto, ventas, ventaUds, ventaTotal, entradas, entradasUds, ajustes, manualesAltas, manualesAltasUds }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filas, resoluciones, preciosReales, manualesExtras, inv])

    function construirPayload(): ResolucionConteoItem[] {
        const out: ResolucionConteoItem[] = []
        for (const f of [...faltantes, ...sobrantes]) {
            const res = resolucionDe(f)
            const item: ResolucionConteoItem = {
                producto: f.item.producto,
                variacion: f.item.variacion,
                resolucion: res,
            }
            if (res === "venta") {
                // Solo se declara el precio real si el usuario lo cambió: así
                // el backend sigue usando el precio de lista de cada chunk
                // PEPS cuando el precio real es el de catálogo.
                const real = precioRealDe(f)
                if (Math.abs(real - precioDe(f)) > 0.0001) item.precio_real = real
            }
            if (res === "entrada_no_registrada") {
                const ex = extras[claveDe(f.item)]
                const costo = parseFloat((ex?.costo ?? "").replace(",", "."))
                const precio = parseFloat((ex?.precio ?? "").replace(",", "."))
                if (!isNaN(costo) && costo >= 0) item.costo = costo
                if (!isNaN(precio) && precio >= 0) item.precio_venta = precio
            }
            out.push(item)
        }
        // Manuales (056): el producto no registrado se da de alta al cerrar;
        // si declaró 'inicial' y vendió, la diferencia va como venta con el
        // precio REAL (el backend lo exige: no hay precio de lista).
        const parseNum = (s?: string) => {
            const n = parseFloat((s ?? "").replace(",", "."))
            return isNaN(n) || n < 0 ? null : n
        }
        for (const f of manualesActivos) {
            const ex = manualesExtras[claveDe(f.item)]
            const vendidas = vendidasDe(f)
            const res: Resolucion = vendidas !== null && vendidas > EPSILON ? "venta" : "entrada_no_registrada"
            const item: ResolucionConteoItem = {
                producto: f.item.producto,
                variacion: f.item.variacion,
                resolucion: res,
            }
            const costo = parseNum(ex?.costo)
            const precio = parseNum(ex?.precio)
            const real = parseNum(ex?.real)
            if (costo !== null) item.costo = costo
            if (res === "venta" && real !== null) item.precio_real = real
            if (precio !== null) item.precio_venta = precio
            out.push(item)
        }
        return out
    }

    function aplicar() {
        setConfirmando(false)
        // La fecha solo aplica a las ventas declaradas; sin ventas no se envía.
        onAplicar(construirPayload(), resumenConfirmacion.ventas > 0 ? fecha : undefined)
    }

    // ── Chips de resolución (control segmentado por renglón) ──
    const chips = (f: FilaCierre, opciones: Resolucion[], etiquetas: Record<Resolucion, string>) => {
        const actual = resolucionDe(f)
        return (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {opciones.map(res => (
                    <button
                        key={res}
                        onClick={() => elegir(f, res)}
                        style={{
                            padding: "5px 10px", borderRadius: 8,
                            border: `1px solid ${actual === res ? "transparent" : "var(--border-default)"}`,
                            background: actual === res ? "var(--gradient-1)" : "var(--surface-sunken)",
                            color: actual === res ? "#fff" : "var(--text-primary)",
                            fontWeight: 700, fontSize: "0.7rem", cursor: "pointer", transition: "all 0.15s",
                        }}
                    >
                        {etiquetas[res]}
                    </button>
                ))}
            </div>
        )
    }

    return (
        <div className="card fade-up" style={{ padding: "16px 20px" }}>
            {/* Cabecera */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 4 }}>
                <h2 style={{ margin: 0, fontSize: "1rem", fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
                    <Icon name="ClipboardCheck" size={18} color="var(--text-accent-alt)" /> Cerrar conteo
                </h2>
                <button onClick={onVolver} disabled={cerrando} style={{ background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: 6, fontWeight: 700, fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                    <Icon name="ArrowLeft" size={15} /> Seguir contando
                </button>
            </div>
            <p style={{ margin: "0 0 14px", fontSize: "0.76rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                Las diferencias se comparan contra el stock <b>actual</b>: lo vendido durante el conteo ya quedó descontado y ahí cuadra solo.
            </p>

            {/* Resumen de estado */}
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 8, fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <Icon name="Check" size={13} /> {cuadran.length} cuadran
                </span>
                {(sinContar.length > 0 || omitidos.length > 0 || manualesSinContar.length > 0) && <span>— {sinContar.length + omitidos.length + manualesSinContar.length} sin contar (se quedan como están)</span>}
                {faltantes.length > 0 && <span style={{ color: "var(--status-error-text)" }}>− {faltantes.length} faltantes</span>}
                {sobrantes.length > 0 && <span style={{ color: "var(--status-success-text)" }}>+ {sobrantes.length} sobrantes</span>}
            </div>

            {cuadran.length === snapshot.length && manualesActivos.length === 0 && faltantes.length === 0 && sobrantes.length === 0 ? (
                <div style={{ textAlign: "center", padding: "30px 16px" }}>
                    <Icon name="CircleCheck" size={44} color="var(--status-success-main)" />
                    <h3 style={{ margin: "10px 0 6px", fontSize: "1.05rem", fontWeight: 800, color: "var(--text-primary)" }}>Todo cuadra</h3>
                    <p style={{ margin: "0 0 16px", fontSize: "0.85rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                        Lo contado coincide con el stock del sistema — el cierre no cambia nada.
                    </p>
                    <button className="btn-primary" onClick={aplicar} disabled={cerrando}>
                        <Icon name="Check" size={15} /> {cerrando ? "Cerrando..." : "Confirmar cierre"}
                    </button>
                </div>
            ) : (
                <>
                    {/* ── Faltantes ── */}
                    {faltantes.length > 0 && (
                        <div style={{ marginBottom: 18 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
                                <h3 style={{ margin: 0, fontSize: "0.85rem", fontWeight: 800, color: "var(--text-primary)" }}>
                                    Faltan ({faltantes.length}) — ¿qué pasó con lo que no está?
                                </h3>
                                <button
                                    onClick={todoMerma}
                                    style={{ background: "none", border: "1px solid var(--border-default)", borderRadius: 8, padding: "4px 10px", cursor: "pointer", fontWeight: 700, fontSize: "0.7rem", color: "var(--text-brand)" }}
                                >
                                    Todo merma
                                </button>
                            </div>
                            {faltantes.map(f => {
                                const res = resolucionDe(f)
                                return (
                                    <div key={f.item.id} style={{ padding: "10px 12px", borderBottom: "1px solid var(--border-subtle)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                                        <div style={{ minWidth: 160 }}>
                                            <p style={{ margin: 0, fontWeight: 700, fontSize: "0.82rem", color: "var(--text-primary)" }}>
                                                {f.item.producto}{f.item.variacion ? ` · ${f.item.variacion}` : ""}
                                            </p>
                                            <p style={{ margin: "2px 0 0", fontSize: "0.72rem", fontWeight: 600, color: "var(--text-secondary)" }}>
                                                Sistema: {f.vivo} → Contado: {f.contado} · <b style={{ color: "var(--status-error-text)" }}>faltan {Math.abs(f.delta ?? 0)}</b>
                                            </p>
                                            {res === "venta" && (() => {
                                                const uds = Math.abs(f.delta ?? 0)
                                                const lista = precioDe(f)
                                                const real = precioRealDe(f)
                                                const custom = Math.abs(real - lista) > 0.0001
                                                return (
                                                    <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap", alignItems: "center" }}>
                                                        <span style={{ fontSize: "0.68rem", fontWeight: 700, color: "var(--text-secondary)" }}>
                                                            Precio real al que vendió (vacío = lista):
                                                        </span>
                                                        <input type="number" min={0} step="0.01" inputMode="decimal"
                                                            placeholder={`Lista ${fmtMoneda(lista)}`}
                                                            value={preciosReales[claveDe(f.item)] ?? ""}
                                                            onChange={e => setPreciosReales(prev => ({ ...prev, [claveDe(f.item)]: e.target.value }))}
                                                            style={{ width: 100, padding: "4px 8px", borderRadius: 8, border: "1px solid var(--border-default)", background: "var(--surface-sunken)", color: "var(--text-primary)", fontSize: "0.72rem", outline: "none" }} />
                                                        <span style={{ fontSize: "0.68rem", fontWeight: 700, color: "var(--text-accent)" }}>
                                                            Venta retroactiva: {uds} × {fmtMoneda(real)} = {fmtMoneda(uds * real)}{custom ? ` (lista ${fmtMoneda(lista)})` : ""}
                                                        </span>
                                                    </div>
                                                )
                                            })()}
                                        </div>
                                        {chips(f, ["merma", "venta", "error_sistema"], { ...ETIQUETA_FALTANTE, entrada_no_registrada: "" })}
                                    </div>
                                )
                            })}

                            {/* Fecha de las ventas declaradas (global para todas) */}
                            {resumenConfirmacion.ventas > 0 && (
                                <div style={{ padding: "10px 12px", borderRadius: 10, background: "var(--primary-bg)", border: "1px solid var(--border-default)", marginTop: 10, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                                    <Icon name="Calendar" size={16} color="var(--text-accent)" />
                                    <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--text-brand)" }}>Fecha de las ventas declaradas</span>
                                    <input
                                        type="date"
                                        value={fecha}
                                        max={hoyLocal()}
                                        onChange={e => setFecha(e.target.value || hoyLocal())}
                                        style={{ padding: "5px 8px", borderRadius: 8, border: "1px solid var(--border-default)", background: "var(--surface-card)", color: "var(--text-primary)", fontWeight: 700, fontSize: "0.8rem", outline: "none" }}
                                    />
                                    <span style={{ fontSize: "0.7rem", fontWeight: 600, color: "var(--text-secondary)" }}>
                                        Para que caigan al día correcto (ej. lo vendido en el bazar del sábado)
                                    </span>
                                </div>
                            )}
                        </div>
                    )}

                    {/* ── Sobrantes ── */}
                    {sobrantes.length > 0 && (
                        <div style={{ marginBottom: 18 }}>
                            <h3 style={{ margin: "0 0 8px", fontSize: "0.85rem", fontWeight: 800, color: "var(--text-primary)" }}>
                                Sobran ({sobrantes.length}) — hay más de lo que el sistema dice
                            </h3>
                            {sobrantes.map(f => {
                                const clave = claveDe(f.item)
                                const res = resolucionDe(f)
                                const ex = extras[clave] ?? { costo: "", precio: "" }
                                return (
                                    <div key={f.item.id} style={{ padding: "10px 12px", borderBottom: "1px solid var(--border-subtle)" }}>
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                                            <div style={{ minWidth: 160 }}>
                                                <p style={{ margin: 0, fontWeight: 700, fontSize: "0.82rem", color: "var(--text-primary)" }}>
                                                    {f.item.producto}{f.item.variacion ? ` · ${f.item.variacion}` : ""}
                                                </p>
                                                <p style={{ margin: "2px 0 0", fontSize: "0.72rem", fontWeight: 600, color: "var(--text-secondary)" }}>
                                                    Sistema: {f.vivo} → Contado: {f.contado} · <b style={{ color: "var(--status-success-text)" }}>sobran {f.delta}</b>
                                                </p>
                                            </div>
                                            {chips(f, ["entrada_no_registrada", "error_sistema"], { ...ETIQUETA_SOBRANTE, merma: "", venta: "" })}
                                        </div>
                                        {res === "entrada_no_registrada" && (
                                            <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap", alignItems: "center" }}>
                                                <span style={{ fontSize: "0.68rem", fontWeight: 700, color: "var(--text-secondary)" }}>Se dará de alta un lote — costo/precio (opcional, default: último lote):</span>
                                                <input type="number" min={0} step="0.01" placeholder="Costo" value={ex.costo}
                                                    onChange={e => setExtras(prev => ({ ...prev, [clave]: { ...ex, costo: e.target.value } }))}
                                                    style={{ width: 100, padding: "4px 8px", borderRadius: 8, border: "1px solid var(--border-default)", background: "var(--surface-sunken)", color: "var(--text-primary)", fontSize: "0.72rem", outline: "none" }} />
                                                <input type="number" min={0} step="0.01" placeholder="Precio" value={ex.precio}
                                                    onChange={e => setExtras(prev => ({ ...prev, [clave]: { ...ex, precio: e.target.value } }))}
                                                    style={{ width: 100, padding: "4px 8px", borderRadius: 8, border: "1px solid var(--border-default)", background: "var(--surface-sunken)", color: "var(--text-primary)", fontSize: "0.72rem", outline: "none" }} />
                                            </div>
                                        )}
                                    </div>
                                )
                            })}
                        </div>
                    )}

                    {/* ── No registrados (manuales, 056) ── */}
                    {manualesActivos.length > 0 && (
                        <div style={{ marginBottom: 18 }}>
                            <h3 style={{ margin: "0 0 8px", fontSize: "0.85rem", fontWeight: 800, color: "var(--text-primary)" }}>
                                No registrados ({manualesActivos.length}) — se darán de alta al cerrar
                            </h3>
                            {manualesActivos.map(f => {
                                const clave = claveDe(f.item)
                                const ex = manualesExtras[clave] ?? { costo: "", precio: "", real: "" }
                                const vendidas = vendidasDe(f)
                                const vendio = vendidas !== null && vendidas > EPSILON
                                return (
                                    <div key={f.item.id} style={{ padding: "10px 12px", borderBottom: "1px solid var(--border-subtle)" }}>
                                        <p style={{ margin: 0, fontWeight: 700, fontSize: "0.82rem", color: "var(--text-primary)" }}>
                                            {f.item.producto}{" "}
                                            <span style={{ fontSize: "0.62rem", fontWeight: 800, color: "var(--text-brand)", background: "var(--primary-bg)", border: "1px solid var(--border-default)", borderRadius: 6, padding: "1px 6px" }}>No registrado</span>
                                        </p>
                                        <p style={{ margin: "2px 0 0", fontSize: "0.72rem", fontWeight: 600, color: "var(--text-secondary)" }}>
                                            {vendidas !== null
                                                ? <>Había {f.item.inicial} → Contado: {f.contado} · {vendio ? <b style={{ color: "var(--text-accent)" }}>vendió {vendidas}</b> : "sin venta declarada"}</>
                                                : <>Se dará de alta con {f.contado} uds</>}
                                        </p>
                                        <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap", alignItems: "center" }}>
                                            {vendio && (
                                                <>
                                                    <span style={{ fontSize: "0.68rem", fontWeight: 700, color: "var(--text-secondary)" }}>Precio real de la venta *:</span>
                                                    <input type="number" min={0} step="0.01" inputMode="decimal" placeholder="Requerido"
                                                        value={ex.real}
                                                        onChange={e => setManualesExtras(prev => ({ ...prev, [clave]: { ...ex, real: e.target.value } }))}
                                                        style={{ width: 100, padding: "4px 8px", borderRadius: 8, border: "1px solid var(--border-default)", background: "var(--surface-sunken)", color: "var(--text-primary)", fontSize: "0.72rem", outline: "none" }} />
                                                </>
                                            )}
                                            <span style={{ fontSize: "0.68rem", fontWeight: 700, color: "var(--text-secondary)" }}>Costo (opcional):</span>
                                            <input type="number" min={0} step="0.01" inputMode="decimal" placeholder="Costo"
                                                value={ex.costo}
                                                onChange={e => setManualesExtras(prev => ({ ...prev, [clave]: { ...ex, costo: e.target.value } }))}
                                                style={{ width: 100, padding: "4px 8px", borderRadius: 8, border: "1px solid var(--border-default)", background: "var(--surface-sunken)", color: "var(--text-primary)", fontSize: "0.72rem", outline: "none" }} />
                                            <span style={{ fontSize: "0.68rem", fontWeight: 700, color: "var(--text-secondary)" }}>{vendio ? "Precio a futuro (default: real):" : "Precio (opcional):"}</span>
                                            <input type="number" min={0} step="0.01" inputMode="decimal" placeholder={vendio ? "Default: real" : "Precio"}
                                                value={ex.precio}
                                                onChange={e => setManualesExtras(prev => ({ ...prev, [clave]: { ...ex, precio: e.target.value } }))}
                                                style={{ width: 100, padding: "4px 8px", borderRadius: 8, border: "1px solid var(--border-default)", background: "var(--surface-sunken)", color: "var(--text-primary)", fontSize: "0.72rem", outline: "none" }} />
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}

                    {/* ── Acciones ── */}
                    <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, flexWrap: "wrap" }}>
                        <button onClick={onVolver} disabled={cerrando} style={{ padding: "10px 20px", borderRadius: 10, border: "1px solid var(--border-default)", background: "var(--surface-sunken)", color: "var(--text-primary)", fontWeight: 700, fontSize: "0.82rem", cursor: "pointer" }}>
                            Volver
                        </button>
                        <button className="btn-primary" onClick={() => setConfirmando(true)} disabled={cerrando}>
                            <Icon name="Check" size={15} /> {cerrando ? "Aplicando..." : "Aplicar cierre"}
                        </button>
                    </div>
                </>
            )}

            {/* ── Modal de confirmación ── */}
            {confirmando && (
                <div style={{ position: "fixed", inset: 0, zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)", padding: 24 }}
                    onClick={() => setConfirmando(false)}
                >
                    <div className="card" onClick={e => e.stopPropagation()} style={{ maxWidth: 440, width: "100%", padding: 24, gap: 16, display: "flex", flexDirection: "column", boxShadow: "0 20px 60px rgba(0,0,0,0.3)", border: "1px solid var(--border-subtle)" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                            <div style={{ width: 44, height: 44, borderRadius: 12, background: "var(--gradient-1)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                <Icon name="ClipboardCheck" size={24} color="var(--primary-soft)" />
                            </div>
                            <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 800, color: "var(--text-primary)" }}>Confirmar cierre</h3>
                        </div>
                        <div style={{ fontSize: "0.82rem", fontWeight: 600, color: "var(--text-primary)", lineHeight: 1.7, background: "var(--surface-sunken)", borderRadius: 12, padding: "12px 16px" }}>
                            {resumenConfirmacion.mermas > 0 && (
                                <div>• {resumenConfirmacion.mermas} mermas: {resumenConfirmacion.mermaUds} uds fuera del inventario (costo ≈ {fmtMoneda(resumenConfirmacion.mermaCosto)})</div>
                            )}
                            {resumenConfirmacion.ventas > 0 && (
                                <div>• <b>{resumenConfirmacion.ventas} ventas retroactivas por ≈ {fmtMoneda(resumenConfirmacion.ventaTotal)}</b> ({resumenConfirmacion.ventaUds} uds · se crea 1 ticket en efectivo del {fecha})</div>
                            )}
                            {resumenConfirmacion.entradas > 0 && (
                                <div>• {resumenConfirmacion.entradas} ingresos no registrados: +{resumenConfirmacion.entradasUds} uds al inventario</div>
                            )}
                            {resumenConfirmacion.manualesAltas > 0 && (
                                <div>• {resumenConfirmacion.manualesAltas} productos no registrados se darán de alta: +{resumenConfirmacion.manualesAltasUds} uds</div>
                            )}
                            {resumenConfirmacion.ajustes > 0 && (
                                <div>• {resumenConfirmacion.ajustes} correcciones de stock</div>
                            )}
                            {sinContar.length + omitidos.length + manualesSinContar.length > 0 && (
                                <div style={{ color: "var(--text-secondary)" }}>• {sinContar.length + omitidos.length + manualesSinContar.length} renglones sin contar se quedan como están</div>
                            )}
                        </div>
                        <p style={{ margin: 0, fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)" }}>
                            Se aplicará contra el stock vivo al confirmar: si algo se vendió mientras decidías, cuadrará solo.
                        </p>
                        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                            <button onClick={() => setConfirmando(false)} disabled={cerrando}
                                style={{ padding: "10px 20px", borderRadius: 10, border: "1px solid var(--border-default)", background: "var(--surface-sunken)", color: "var(--text-primary)", fontWeight: 700, fontSize: "0.82rem", cursor: "pointer" }}>
                                Cancelar
                            </button>
                            <button onClick={aplicar} disabled={cerrando} className="btn-primary">
                                <Icon name="Check" size={15} /> {cerrando ? "Aplicando..." : "Confirmar y aplicar"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
