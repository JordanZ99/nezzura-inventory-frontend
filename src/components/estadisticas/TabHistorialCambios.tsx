// ==============================================================================
// src/components/estadisticas/TabHistorialCambios.tsx
// Tab "Registro" (historial) del panel estadístico. Dos vistas con Tabs:
//
//   ACTIVIDAD (migración 062) — todo lo que NO es stock: ediciones de producto
//   (foto, precio, nombre...), CRM (clientes, etiquetas, interacciones,
//   puntos) y cobros. Filtro "Mostrar": Todo / Clientes / Cobros.
//
//   INVENTARIO (migración 040) — cada entrada/salida/ajuste de stock, con su
//   origen y el stock resultante del lote.
//
// Los IDs técnicos (producto_id, id_lote, referencia_id…) quedan plegados bajo
// "Ver detalle técnico" en la fila expandida.
// Ventana propia por defecto: los últimos 90 días. Lectura pura: nada admite
// edición ni borrado (append-only).
// ==============================================================================

import { Fragment, useEffect, useState, type KeyboardEvent } from "react"
import { useQuery } from "@tanstack/react-query"
import Icon from "@/components/ui/Icon"
import { CargandoBloque } from "@/components/ui/Loader"
import { api } from "@/lib/api"
import type {
    MovimientoInventario, OrigenMovimiento, TipoMovimiento,
    EventoActividad, AccionActividad, DominioActividad,
} from "@/types"
import { useActividad, fechaHace90Dias } from "@/hooks/useActividad"
import { useSubTabUrl } from "@/hooks/useSubTabUrl"
import { fmtNumero, fmtFechaHora } from "@/lib/formato"
import { useTenant } from "@/contexts/TenantContext"
import Tabs from "@/components/ui/Tabs"
import SlidingPills from "@/components/ui/SlidingPills"
import EstadoError from "./EstadoError"

const ELEMENTOS_POR_PAGINA = 50

// Las 4 vistas actuales: Actividad (todo o filtrada por dominio) e Inventario.
// "clientes" y "cobros" son Actividad con dominio fijo (compatibilidad de URL).
const VISTAS = ["actividad", "inventario", "clientes", "cobros"] as const
type Vista = typeof VISTAS[number]

// ── Etiquetas / colores compartidos ─────────────────────────────────────────

const ETIQUETAS_DOMINIO: Record<DominioActividad, string> = {
    producto: "Producto",
    cliente: "Cliente",
    cobro: "Cobro",
    venta: "Venta",
    gasto: "Gasto",
    plan: "Mi cuenta",
    orden: "Orden",
}

// Colores por dominio/acción: tokens del tema (antes hex fijos que se leían mal
// en los temas oscuros). El fondo tintado se deriva con color-mix.
const COLOR_DOMINIO: Record<DominioActividad, string> = {
    producto: "var(--text-accent-alt)",
    cliente: "rgb(var(--chart-1))",
    cobro: "var(--status-success-text)",
    venta: "var(--status-warning-text)",
    gasto: "var(--status-error-text)",
    plan: "rgb(var(--chart-4))",
    orden: "var(--text-accent)",
}

const ETIQUETAS_ACCION: Record<AccionActividad, string> = {
    crear: "Creó",
    editar: "Editó",
    eliminar: "Eliminó",
    abonar: "Abonó",
    quitar_abono: "Quitó abono",
    generar: "Generó",
    ajustar_puntos: "Ajuste de puntos",
}

const COLOR_ACCION: Record<AccionActividad, string> = {
    crear: "var(--status-success-text)",
    editar: "var(--text-accent-alt)",
    eliminar: "var(--status-error-text)",
    abonar: "var(--status-success-text)",
    quitar_abono: "var(--status-warning-text)",
    generar: "rgb(var(--chart-1))",
    ajustar_puntos: "var(--status-warning-text)",
}

const ETIQUETAS_ORIGEN: Record<OrigenMovimiento, string> = {
    venta: "Venta",
    restock: "Restock / alta",
    ajuste_manual: "Ajuste manual",
    edicion_venta: "Edición de venta",
    anulacion: "Anulación",
    baja_lote: "Baja de lote",
    conteo: "Conteo de auditoría",
}

const COLOR_TIPO: Record<TipoMovimiento, string> = {
    entrada: "var(--status-success-text)",
    salida: "var(--status-error-text)",
    ajuste: "var(--status-warning-text)",
}

// Etiquetas legibles para las llaves del JSONB `detalle` (062).
const ETIQUETAS_CAMPO: Record<string, string> = {
    nombre: "Nombre", descripcion: "Descripción", imagen: "Foto",
    estado: "Estado", precio: "Precio", foto: "Foto",
    codigo_interno: "Código interno", codigo_barras: "Código de barras",
    ubicacion: "Ubicación", visible_en_catalogo: "Visible en catálogo",
    sufijo_precio: "Sufijo de precio", fraccionable: "Fraccionable",
    tamano_cm: "Tamaño (cm)", tipo_producto: "Tipo", tipo: "Tipo",
    costo_servicio: "Costo servicio", precio_servicio: "Precio servicio",
    costo: "Costo", costo_lote: "Costo (lotes)", precio_venta: "Precio de venta",
    stock: "Stock inicial", categoria: "Categorías", categorias: "Categorías",
    color: "Color", email: "Email", telefono: "Teléfono", notas: "Notas",
    cumpleanos: "Cumpleaños", origen: "Origen", activo: "Activo", pin: "PIN",
    concepto: "Concepto", monto: "Monto", vencimiento: "Vencimiento",
    programa: "Plan de pagos", dia_cobro: "Día de cobro", cliente: "Cliente",
    frecuencia: "Frecuencia", dia_semana: "Día de la semana",
    monto_meta: "Meta total", programado_meta: "Programado", abonado_meta: "Abonado",
    puntos: "Puntos", stock_inicial: "Stock inicial",
    cantidad: "Cantidad", precio_real: "Precio real",
    asignadas: "Etiquetas asignadas", desasignadas: "Etiquetas quitadas",
    saldo_despues: "Saldo después", estado_despues: "Estado después",
    quitar: "Abono quitado", omitidos: "Ya existían", metodo: "Método",
    fecha: "Fecha", cuotas: "Cuotas activas", variaciones: "Variaciones",
}

const fmtCantidad = (n: number) => {
    const limpio = Math.round(Number(n) * 1000) / 1000
    return `${limpio > 0 ? "+" : ""}${fmtNumero(limpio)}`
}

const fmtStock = (n: number | null) =>
    n === null || n === undefined
        ? "—"
        : fmtNumero(Math.round(Number(n) * 1000) / 1000)

/** Corta textos largos (URLs de foto, notas) para la UI. */
const cortar = (t: string) => (t.length > 60 ? `${t.slice(0, 57)}…` : t)

/** Representa un valor del JSONB detalle en texto compacto. */
const fmtValor = (v: unknown): string => {
    if (v === null || v === undefined) return "—"
    if (typeof v === "boolean") return v ? "Sí" : "No"
    if (typeof v === "number") return fmtNumero(v)
    if (typeof v === "string") return cortar(v)
    if (Array.isArray(v)) return v.map(x => fmtValor(x)).join(", ")
    if (typeof v === "object") {
        const partes = Object.entries(v as Record<string, unknown>).map(
            ([k, val]) => `${ETIQUETAS_CAMPO[k] ?? k}: ${fmtValor(val)}`
        )
        return cortar(partes.join("; "))
    }
    return String(v)
}

// ── Paginación (compartida por ambas vistas) ────────────────────────────────

function Paginacion(props: {
    total: number
    totalPaginas: number
    pagina: number
    visibles: number
    onPrev: () => void
    onNext: () => void
}) {
    const { total, totalPaginas, pagina, visibles, onPrev, onNext } = props
    if (total <= ELEMENTOS_POR_PAGINA) return null
    return (
        <div style={{ padding: "12px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <span style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                Mostrando {Math.min((pagina - 1) * ELEMENTOS_POR_PAGINA + visibles, total)} de {total} registros
            </span>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <button
                    onClick={onPrev}
                    disabled={pagina <= 1}
                    style={{
                        padding: "6px 14px", borderRadius: 8, border: "1px solid var(--border-default)",
                        background: pagina <= 1 ? "var(--surface-sunken)" : "var(--surface-card)",
                        color: pagina <= 1 ? "var(--text-secondary)" : "var(--text-primary)",
                        cursor: pagina <= 1 ? "not-allowed" : "pointer",
                        fontWeight: 600, fontSize: "0.8rem", opacity: pagina <= 1 ? 0.5 : 1,
                    }}
                >
                    Anterior
                </button>
                <span style={{ fontSize: "0.8rem", color: "var(--text-secondary)", fontWeight: 700 }}>Página {pagina} de {totalPaginas}</span>
                <button
                    onClick={onNext}
                    disabled={pagina >= totalPaginas}
                    style={{
                        padding: "6px 14px", borderRadius: 8, border: "1px solid var(--border-default)",
                        background: pagina >= totalPaginas ? "var(--surface-sunken)" : "var(--surface-card)",
                        color: pagina >= totalPaginas ? "var(--text-secondary)" : "var(--text-primary)",
                        cursor: pagina >= totalPaginas ? "not-allowed" : "pointer",
                        fontWeight: 600, fontSize: "0.8rem", opacity: pagina >= totalPaginas ? 0.5 : 1,
                    }}
                >
                    Siguiente
                </button>
            </div>
        </div>
    )
}

// ══════════════════════════════════════════════════════════════════════════════

export default function TabHistorialCambios() {
    const { tenant } = useTenant()
    const zona = tenant?.zona_horaria
    const tenantId = tenant?.tenant_id

    // ── Vista sincronizada con ?sub= ──
    const [vista, setVista] = useSubTabUrl<Vista>(VISTAS, "actividad")

    // ── Ventana de fechas compartida (default: 90 días atrás; vacío = hoy) ──
    const [desde, setDesde] = useState(fechaHace90Dias)
    const [hasta, setHasta] = useState("")

    // ── Paginación y fila expandida ──
    const [pagina, setPagina] = useState(1)
    const [expandido, setExpandido] = useState<string | null>(null)

    // ── Inventario (ledger 040) ──
    const [tipoFiltro, setTipoFiltro] = useState<"" | TipoMovimiento>("")
    const [origenFiltro, setOrigenFiltro] = useState<"" | OrigenMovimiento>("")

    // Al cambiar cualquier filtro, volver a la primera página (colapsada).
    useEffect(() => { setPagina(1); setExpandido(null) }, [vista, desde, hasta, tipoFiltro, origenFiltro])

    // ── ACTIVIDAD (062: todo lo que NO es stock) ──
    const dominioActivo =
        vista === "clientes" ? "cliente" :
        vista === "cobros" ? "cobro" : undefined
    const { eventos, total: totalActividad, cargando, error: errorActividad, refetch: reintentarActividad } = useActividad({
        pagina,
        limit: ELEMENTOS_POR_PAGINA,
        dominio: dominioActivo,
        desde: desde || undefined,
        hasta: hasta || undefined,
    })

    const movimientosQuery = useQuery({
        queryKey: ["movimientos-inventario", tenantId, pagina, tipoFiltro, origenFiltro, desde, hasta],
        queryFn: () =>
            api.getMovimientos({
                limit: ELEMENTOS_POR_PAGINA,
                offset: (pagina - 1) * ELEMENTOS_POR_PAGINA,
                tipo: tipoFiltro || undefined,
                origen: origenFiltro || undefined,
                desde: desde || undefined,
                hasta: hasta || undefined,
            }),
        enabled: Boolean(tenantId) && vista === "inventario",
    })
    const movimientos: MovimientoInventario[] = movimientosQuery.data?.movimientos ?? []
    const totalInventario = movimientosQuery.data?.total ?? 0

    const esInventario = vista === "inventario"
    const total = esInventario ? totalInventario : totalActividad
    const totalPaginas = Math.max(1, Math.ceil(total / ELEMENTOS_POR_PAGINA))

    /** Enter/Espacio sobre una fila expandible (evita depender del ratón). */
    function alternarConTeclado(e: KeyboardEvent<HTMLTableRowElement>, id: string) {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            setExpandido(prev => (prev === id ? null : id))
        }
    }

    const estilosInput = {
        padding: "8px 12px", borderRadius: 10, border: "1px solid var(--border-default)",
        background: "var(--surface-sunken)", color: "var(--text-primary)", fontSize: "0.8rem",
        fontWeight: 600, outline: "none",
    } as const

    return (
        <div>
            {/* ── Vistas: Actividad / Inventario (Tabs); el dominio es un filtro ── */}
            <Tabs
                small
                items={[
                    { id: "actividad", label: "Actividad", icon: "Activity" },
                    { id: "inventario", label: "Inventario", icon: "Package" },
                ]}
                value={esInventario ? "inventario" : "actividad"}
                onChange={v => setVista(v)}
                ariaLabel="Vistas del registro"
                style={{ marginBottom: 12 }}
            />

            {/* ── Encabezado + filtros + ventana propia del registro ── */}
            <div className="card" style={{ padding: "16px 20px", marginBottom: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <Icon name="History" size={16} color="var(--text-accent-alt)" />
                        <h3 style={{ margin: 0, fontSize: "0.95rem", fontWeight: 800 }}>Registro de cambios</h3>
                    </div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.75rem", fontWeight: 700, color: "var(--text-secondary)" }}>
                            Desde
                            <input
                                type="date"
                                value={desde}
                                onChange={e => setDesde(e.target.value)}
                                style={estilosInput}
                                aria-label="Desde (ventana del registro)"
                            />
                        </label>
                        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.75rem", fontWeight: 700, color: "var(--text-secondary)" }}>
                            Hasta
                            <input
                                type="date"
                                value={hasta}
                                onChange={e => setHasta(e.target.value)}
                                style={estilosInput}
                                aria-label="Hasta (ventana del registro)"
                            />
                        </label>
                    </div>
                </div>

                {/* Filtros de la vista activa */}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 12 }}>
                    {!esInventario && (
                        <>
                            <span style={{ fontSize: "0.75rem", fontWeight: 800, color: "var(--text-secondary)" }}>Mostrar</span>
                            <SlidingPills
                                items={[
                                    { value: "actividad", label: "Todo" },
                                    { value: "clientes", label: "Clientes" },
                                    { value: "cobros", label: "Cobros" },
                                ]}
                                value={vista}
                                onChange={v => setVista(v as Vista)}
                                ariaLabel="Filtrar actividad por dominio"
                                activeBackground="var(--accent-fill)"
                                activeColor="var(--text-on-brand)"
                                radius={10}
                                padding="6px 12px"
                                gap={4}
                                fontSize="0.76rem"
                            />
                        </>
                    )}
                    {esInventario && (
                        <>
                            <select
                                value={tipoFiltro}
                                onChange={e => setTipoFiltro(e.target.value as "" | TipoMovimiento)}
                                aria-label="Filtrar movimientos por tipo"
                                style={{ ...estilosInput, cursor: "pointer" }}
                            >
                                <option value="">Todos los tipos</option>
                                <option value="entrada">Entradas</option>
                                <option value="salida">Salidas</option>
                                <option value="ajuste">Ajustes</option>
                            </select>
                            <select
                                value={origenFiltro}
                                onChange={e => setOrigenFiltro(e.target.value as "" | OrigenMovimiento)}
                                aria-label="Filtrar movimientos por origen"
                                style={{ ...estilosInput, cursor: "pointer" }}
                            >
                                <option value="">Todos los orígenes</option>
                                {(Object.keys(ETIQUETAS_ORIGEN) as OrigenMovimiento[]).map(o => (
                                    <option key={o} value={o}>{ETIQUETAS_ORIGEN[o]}</option>
                                ))}
                            </select>
                        </>
                    )}
                </div>

                <p style={{ margin: "8px 0 0", fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)" }}>
                    {esInventario
                        ? "Cada entrada, salida o ajuste de stock, con su origen y el stock que queda en el lote. Abre una fila para ver el detalle."
                        : "Lo que se creó, editó o eliminó en el negocio: productos, clientes, cobros y puntos. Abre una fila para ver qué cambió."}
                    {" "}Ventana por defecto: últimos 90 días.
                </p>
            </div>

            {esInventario ? (
                /* ── INVENTARIO (040): detalle fiscal ── */
                <div className="card" style={{ padding: 0, overflow: "hidden" }}>
                    <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8rem", minWidth: 720 }}>
                            <thead>
                                <tr style={{ background: "var(--surface-sunken)" }}>
                                    {["Fecha", "Producto", "Movimiento", "Cantidad", "Stock en lote", "Concepto", ""].map(h => (
                                        <th key={h} style={{ textAlign: "left", padding: "10px 14px", fontSize: "0.75rem", fontWeight: 800, color: "var(--text-secondary)", textTransform: "uppercase", whiteSpace: "nowrap" }}>
                                            {h}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {movimientosQuery.isError && (
                                    <tr>
                                        <td colSpan={7} style={{ padding: 8 }}>
                                            <EstadoError
                                                mensaje="No pudimos cargar los movimientos de inventario."
                                                onReintentar={() => movimientosQuery.refetch()}
                                            />
                                        </td>
                                    </tr>
                                )}
                                {movimientosQuery.isPending && (
                                    <tr><td colSpan={7} style={{ padding: 0 }}><CargandoBloque mensaje="Cargando historial…" compacto style={{ padding: 28 }} /></td></tr>
                                )}
                                {!movimientosQuery.isPending && !movimientosQuery.isError && movimientos.length === 0 && (
                                    <tr>
                                        <td colSpan={7} style={{ padding: 28, textAlign: "center", color: "var(--text-secondary)" }}>
                                            {tipoFiltro || origenFiltro
                                                ? "Sin movimientos que coincidan con el filtro."
                                                : "Aún no hay movimientos en la ventana elegida."}
                                        </td>
                                    </tr>
                                )}
                                {movimientos.map(m => {
                                    const abierto = expandido === m.id
                                    return (
                                        <Fragment key={m.id}>
                                            <tr
                                                tabIndex={0}
                                                aria-expanded={abierto}
                                                className="fila-expandible"
                                                style={{ borderTop: "1px solid var(--border-default)" }}
                                                onClick={() => setExpandido(abierto ? null : m.id)}
                                                onKeyDown={e => alternarConTeclado(e, m.id)}
                                            >
                                                <td style={{ padding: "10px 14px", color: "var(--text-secondary)", whiteSpace: "nowrap" }}>{fmtFechaHora(m.fecha, zona)}</td>
                                                <td style={{ padding: "10px 14px", fontWeight: 800 }}>
                                                    {m.producto}
                                                    {m.variacion && <span style={{ color: "var(--text-secondary)", fontWeight: 600 }}> · {m.variacion}</span>}
                                                </td>
                                                <td style={{ padding: "10px 14px", whiteSpace: "nowrap" }}>
                                                    <span style={{ fontWeight: 800, color: COLOR_TIPO[m.tipo] }}>
                                                        {m.tipo === "entrada" ? "Entrada" : m.tipo === "salida" ? "Salida" : "Ajuste"}
                                                    </span>
                                                    <span style={{ color: "var(--text-secondary)", fontWeight: 600, marginLeft: 8 }}>
                                                        · {ETIQUETAS_ORIGEN[m.origen] ?? m.origen}
                                                    </span>
                                                </td>
                                                <td style={{ padding: "10px 14px", fontWeight: 800, color: COLOR_TIPO[m.tipo], whiteSpace: "nowrap" }}>
                                                    {fmtCantidad(Number(m.cantidad))}
                                                </td>
                                                <td style={{ padding: "10px 14px", whiteSpace: "nowrap" }}>{fmtStock(m.stock_resultante === null ? null : Number(m.stock_resultante))}</td>
                                                <td style={{ padding: "10px 14px", color: "var(--text-secondary)", fontWeight: 600 }}>
                                                    {m.concepto || "—"}
                                                </td>
                                                <td style={{ padding: "10px 14px", whiteSpace: "nowrap", color: "var(--text-secondary)" }}>
                                                    <Icon name={abierto ? "ChevronUp" : "ChevronDown"} size={15} />
                                                </td>
                                            </tr>
                                            {abierto && (
                                                <tr style={{ background: "var(--surface-sunken)" }}>
                                                    <td colSpan={7} style={{ padding: "8px 18px" }}>
                                                        <details>
                                                            <summary style={{ cursor: "pointer", fontSize: "0.75rem", fontWeight: 700, color: "var(--text-secondary)" }}>
                                                                Ver detalle técnico
                                                            </summary>
                                                            <p style={{ margin: "6px 0 0", fontSize: "0.75rem", color: "var(--text-secondary)", fontFamily: "monospace" }}>
                                                                producto_id: {String(m.producto_id ?? "—")}
                                                                {m.id_lote ? ` · id_lote: ${m.id_lote}` : ""}
                                                                {m.referencia_id ? ` · referencia_id: ${m.referencia_id}` : ""}
                                                                {m.variacion ? ` · variación: ${m.variacion}` : ""}
                                                            </p>
                                                        </details>
                                                    </td>
                                                </tr>
                                            )}
                                        </Fragment>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                    <Paginacion
                        total={total} totalPaginas={totalPaginas} pagina={pagina}
                        visibles={movimientos.length}
                        onPrev={() => setPagina(p => Math.max(1, p - 1))}
                        onNext={() => setPagina(p => Math.min(totalPaginas, p + 1))}
                    />
                </div>
            ) : (
                /* ── ACTIVIDAD (062) ── */
                <div className="card" style={{ padding: 0, overflow: "hidden" }}>
                    <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8rem", minWidth: 640 }}>
                            <thead>
                                <tr style={{ background: "var(--surface-sunken)" }}>
                                    {["Fecha", "Dominio", "Acción", "Detalle"].map(h => (
                                        <th key={h} style={{ textAlign: "left", padding: "10px 14px", fontSize: "0.75rem", fontWeight: 800, color: "var(--text-secondary)", textTransform: "uppercase", whiteSpace: "nowrap" }}>
                                            {h}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {errorActividad && (
                                    <tr>
                                        <td colSpan={4} style={{ padding: 8 }}>
                                            <EstadoError
                                                mensaje="No pudimos cargar la actividad del negocio."
                                                onReintentar={() => reintentarActividad()}
                                            />
                                        </td>
                                    </tr>
                                )}
                                {cargando && (
                                    <tr><td colSpan={4} style={{ padding: 0 }}><CargandoBloque mensaje="Cargando actividad…" compacto style={{ padding: 28 }} /></td></tr>
                                )}
                                {!cargando && !errorActividad && eventos.length === 0 && (
                                    <tr>
                                        <td colSpan={4} style={{ padding: 28, textAlign: "center", color: "var(--text-secondary)" }}>
                                            Sin actividad en la ventana elegida: aparecerá al editar productos, clientes y cobros.
                                        </td>
                                    </tr>
                                )}
                                {eventos.map(ev => {
                                    const abierto = expandido === ev.id
                                    const campos = ev.detalle ? Object.entries(ev.detalle as Record<string, unknown>) : []
                                    return (
                                        <Fragment key={ev.id}>
                                            <tr
                                                tabIndex={0}
                                                aria-expanded={abierto}
                                                className="fila-expandible"
                                                style={{ borderTop: "1px solid var(--border-default)" }}
                                                onClick={() => setExpandido(abierto ? null : ev.id)}
                                                onKeyDown={e => alternarConTeclado(e, ev.id)}
                                            >
                                                <td style={{ padding: "10px 14px", color: "var(--text-secondary)", whiteSpace: "nowrap" }}>
                                                    {fmtFechaHora(ev.fecha, zona)}
                                                </td>
                                                <td style={{ padding: "10px 14px", whiteSpace: "nowrap" }}>
                                                    <span style={{
                                                        padding: "3px 10px", borderRadius: 999, fontWeight: 800, fontSize: "0.75rem",
                                                        background: `color-mix(in srgb, ${COLOR_DOMINIO[ev.dominio]} 14%, transparent)`, color: COLOR_DOMINIO[ev.dominio],
                                                    }}>
                                                        {ETIQUETAS_DOMINIO[ev.dominio]}
                                                    </span>
                                                </td>
                                                <td style={{ padding: "10px 14px", whiteSpace: "nowrap" }}>
                                                    <span style={{ fontWeight: 800, color: COLOR_ACCION[ev.accion] }}>
                                                        {ETIQUETAS_ACCION[ev.accion] ?? ev.accion}
                                                    </span>
                                                </td>
                                                <td style={{ padding: "10px 14px" }}>
                                                    <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                                                        <span style={{ fontWeight: 700, flex: 1, minWidth: 0 }}>
                                                            {ev.resumen}
                                                            {campos.length > 0 && !abierto && (
                                                                <span style={{ color: "var(--text-secondary)", fontWeight: 700, marginLeft: 6 }}>
                                                                    · {campos.length} campo{campos.length > 1 ? "s" : ""}
                                                                </span>
                                                            )}
                                                        </span>
                                                        <Icon name={abierto ? "ChevronUp" : "ChevronDown"} size={15} />
                                                    </div>
                                                </td>
                                            </tr>
                                            {abierto && (
                                                <tr style={{ background: "var(--surface-sunken)" }}>
                                                    <td colSpan={4} style={{ padding: "10px 18px" }}>
                                                        {campos.length > 0 ? (
                                                            <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
                                                                {campos.map(([campo, valor]) => (
                                                                    <li key={campo} style={{ padding: "3px 0", fontSize: "0.78rem" }}>
                                                                        <span style={{ color: "var(--text-secondary)", fontWeight: 800 }}>{ETIQUETAS_CAMPO[campo] ?? campo}:</span>{" "}
                                                                        {Array.isArray(valor) && valor.length === 2 ? (
                                                                            <>
                                                                                <span style={{ color: "var(--status-error-text)", textDecoration: "line-through" }}>{fmtValor(valor[0])}</span>
                                                                                <Icon name="ArrowRight" size={12} color="var(--text-secondary)" />
                                                                                <span style={{ color: "var(--status-success-text)", fontWeight: 700 }}>{fmtValor(valor[1])}</span>
                                                                            </>
                                                                        ) : (
                                                                            <span style={{ fontWeight: 700 }}>{fmtValor(valor)}</span>
                                                                        )}
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        ) : (
                                                            <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Sin detalle adicional.</span>
                                                        )}
                                                        <details style={{ marginTop: 8 }}>
                                                            <summary style={{ cursor: "pointer", fontSize: "0.75rem", fontWeight: 700, color: "var(--text-secondary)" }}>
                                                                Ver detalle técnico
                                                            </summary>
                                                            <p style={{ margin: "4px 0 0", fontSize: "0.75rem", color: "var(--text-secondary)", fontFamily: "monospace" }}>
                                                                {ev.entidad && ev.entidad.length > 4 ? `${ev.dominio}/${ev.entidad}` : ev.dominio}
                                                                {ev.entidad_id ? ` · id: ${ev.entidad_id}` : ""}
                                                            </p>
                                                        </details>
                                                    </td>
                                                </tr>
                                            )}
                                        </Fragment>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                    <Paginacion
                        total={total} totalPaginas={totalPaginas} pagina={pagina}
                        visibles={eventos.length}
                        onPrev={() => setPagina(p => Math.max(1, p - 1))}
                        onNext={() => setPagina(p => Math.min(totalPaginas, p + 1))}
                    />
                </div>
            )}
        </div>
    )
}
