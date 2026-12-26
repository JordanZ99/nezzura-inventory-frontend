// ==============================================================================
// src/components/mesas/PanelMesa.tsx
// Panel de UNA mesa: su cuenta abierta (renglones con quitar y estados),
// acciones secundarias mínimas (Pedir cuenta / Cancelar), barra fija
// "Ver cuenta" + CTA contextual (Ordenar → Cobrar), su bottom sheet y el MENÚ
// debajo (GridProductos reutilizado) para ir agregando platillos.
//
// Los platillos se guardan como renglones de la mesa (no en el carrito local).
// "Ordenar" manda a cocina (marca enviado_en) solo lo pendiente; cuando todo
// está ordenado el mismo botón se convierte en "Cobrar".
// ==============================================================================

import { useId, useState, type CSSProperties, type Dispatch, type SetStateAction } from "react"
import Icon from "@/components/ui/Icon"
import ModalConfirmacion from "@/components/ui/ModalConfirmacion"
import { Modal } from "@/components/ui/Modal"
import { ModalVariacion } from "@/components/pos/ModalVariacion"
import { ModalVentaLibre } from "@/components/pos/ModalVentaLibre"
import { GridProductos } from "@/components/pos/GridProductos"
import { NOMBRE_VENTA_LIBRE } from "@/lib/ventaLibre"
import { etiquetaEstadoMesa } from "@/lib/estadoMesa"
import { fmtMoneda } from "@/lib/formato"
import type { Mesa, ItemMesa, Producto } from "@/lib/api"

interface Props {
    mesa: Mesa
    // Props del menú (GridProductos) venían de usePosUI / usePosDatos
    categorias: string[]
    categoriaSeleccionada: string
    setCategoriaSeleccionada: (cat: string) => void
    busqueda: string
    setBusqueda: (b: string) => void
    ordenamiento: string
    setOrdenamiento: Dispatch<SetStateAction<string>>
    cargandoMenu: boolean
    productosFiltrados: Producto[]
    relacionImagen: string
    // Acciones (useMesas)
    agregarItems: (mesaId: string, items: {
        producto: string
        cantidad: number
        precio_unitario: number
        descripcion?: string
        variacion?: string
        costo?: number
        categoria?: string
    }[]) => Promise<void>
    quitarItem: (mesaId: string, itemId: string) => Promise<void>
    editarNotas: (mesaId: string, itemId: string, notas: string) => Promise<void>
    pedirCuenta: (mesaId: string) => Promise<void>
    regresarAOcupada: (mesaId: string) => Promise<void>
    cancelarOrden: (mesaId: string) => Promise<void>
    /** Marca los pendientes en el servidor como enviados a cocina. */
    onEnviarCocina: () => Promise<void> | void
    /** El mesero no puede cancelar órdenes completas; el gerente sí. */
    puedeCancelar: boolean
    onCobrar: () => void | Promise<void>
    onVolver: () => void
}

/** Los renglones optimistas llevan id temporal hasta que el servidor los guarda. */
const esTemporal = (id: string) => id.startsWith("tmp-")

// Chips discretos para las acciones secundarias del encabezado.
const estiloChip: CSSProperties = {
    display: "inline-flex", alignItems: "center", gap: 5,
    padding: "6px 11px", borderRadius: 999,
    border: "1px solid var(--border-primary)", background: "var(--bg-card2)",
    color: "var(--text-main)", fontWeight: 700, fontSize: "0.72rem", cursor: "pointer",
}

const estiloPeligro: CSSProperties = {
    ...estiloChip,
    border: "1px solid #f2b8b5", background: "#fdecea", color: "#b71c1c",
}

const estiloCuenta: CSSProperties = {
    ...estiloChip,
    border: "1px solid #c4b5fd", background: "#ede9fe", color: "#6d28d9",
}

const estiloPrimario: CSSProperties = {
    padding: "8px 18px", borderRadius: 10, border: "none",
    background: "var(--primary-mid)", color: "var(--on-primary)",
    fontWeight: 800, fontSize: "0.82rem", cursor: "pointer",
}

const estiloOrdenar: CSSProperties = {
    marginTop: 12, width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
    minHeight: 48, padding: "10px 16px", borderRadius: 12, border: "none",
    background: "linear-gradient(135deg, var(--primary-mid), var(--primary-dark))",
    color: "var(--on-primary)", fontWeight: 800, fontSize: "0.92rem", cursor: "pointer",
}

const soloLector: CSSProperties = {
    position: "absolute", width: 1, height: 1, padding: 0, margin: -1,
    overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap", border: 0,
}

function haceCuanto(abiertaEn: string | null | undefined): string {
    if (!abiertaEn) return ""
    const mins = Math.max(0, Math.floor((Date.now() - new Date(abiertaEn).getTime()) / 60000))
    if (mins < 60) return `abierta hace ${mins} min`
    return `abierta hace ${Math.floor(mins / 60)} h ${mins % 60} min`
}

/** Un renglón de la cuenta, con su estado, nota y botones de nota/quitar. */
function RenglonOrden({ it, onQuitar, onNota }: {
    it: ItemMesa
    onQuitar: (it: ItemMesa) => void
    onNota: (it: ItemMesa) => void
}) {
    const guardando = esTemporal(it.id)
    const nombre = it.descripcion || it.producto
    // El encabezado de la cuenta ya dice cuántos faltan por ordenar: aquí solo
    // se marca lo que realmente aporta (guardando o ya en cocina).
    const estado = guardando ? "Guardando…" : "En cocina"
    const colorEstado = guardando ? "var(--text-muted)" : "#2e7d32"

    return (
        <li style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 0", borderBottom: "1px solid var(--border-light)", listStyle: "none" }}>
            <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, fontWeight: 700, fontSize: "0.9rem", color: "var(--text-main)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {nombre}
                </p>
                <p style={{ margin: 0, fontSize: "0.72rem", color: "var(--text-muted)", fontWeight: 600 }}>
                    {Number(it.cantidad)} × {fmtMoneda(Number(it.precio_unitario))}
                    {it.variacion ? ` · ${it.variacion}` : ""}
                    {it.producto === NOMBRE_VENTA_LIBRE ? (it.categoria ? ` · ${it.categoria}` : " · venta libre") : ""}
                    {(guardando || it.enviado_en) && (
                        <>
                            {" · "}
                            <span style={{ color: colorEstado, fontWeight: 700 }}>{estado}</span>
                        </>
                    )}
                </p>
                {it.notas?.trim() && (
                    <p style={{ margin: "2px 0 0", fontSize: "0.72rem", fontWeight: 700, color: "#b45309" }}>
                        Nota: {it.notas.trim()}
                    </p>
                )}
            </div>
            <span style={{ fontWeight: 800, fontSize: "0.92rem", color: "var(--primary-dark)", whiteSpace: "nowrap" }}>
                {fmtMoneda(Number(it.cantidad) * Number(it.precio_unitario))}
            </span>
            {/* Nota para cocina ("sin cebolla", "extra queso"...). */}
            <button
                type="button"
                onClick={() => onNota(it)}
                disabled={guardando}
                aria-label={it.notas?.trim() ? `Editar nota de ${nombre}` : `Agregar nota a ${nombre}`}
                title={guardando ? "Guardando platillo…" : it.notas?.trim() ? "Editar nota" : "Agregar nota"}
                style={{
                    width: 40, height: 40, flexShrink: 0,
                    display: "grid", placeItems: "center",
                    borderRadius: 10,
                    border: it.notas?.trim() ? "1px solid var(--primary-mid)" : "1px solid var(--border-light)",
                    background: it.notas?.trim() ? "var(--primary-soft)" : "var(--bg-card2)",
                    color: it.notas?.trim() ? "var(--primary-dark)" : "var(--text-muted)",
                    cursor: guardando ? "default" : "pointer",
                    opacity: guardando ? 0.4 : 1,
                }}
            >
                <Icon name="Pencil" size={16} />
            </button>
            {/* Área táctil amplia (40px) para no fallar con el dedo. */}
            <button
                type="button"
                onClick={() => onQuitar(it)}
                disabled={guardando}
                aria-label={`Quitar ${nombre}`}
                title={guardando ? "Guardando platillo…" : `Quitar ${nombre}`}
                style={{
                    width: 40, height: 40, flexShrink: 0,
                    display: "grid", placeItems: "center",
                    borderRadius: 10, border: "1px solid var(--border-light)",
                    background: "var(--bg-card2)",
                    color: guardando ? "var(--text-muted)" : "#b71c1c",
                    cursor: guardando ? "default" : "pointer",
                    opacity: guardando ? 0.4 : 1,
                }}
            >
                <Icon name="Trash2" size={17} />
            </button>
        </li>
    )
}

function ListaRenglones({ items, onQuitar, onNota }: {
    items: ItemMesa[]
    onQuitar: (it: ItemMesa) => void
    onNota: (it: ItemMesa) => void
}) {
    return (
        <ul style={{ display: "flex", flexDirection: "column", margin: 0, padding: 0 }}>
            {items.map(it => (
                <RenglonOrden key={it.id} it={it} onQuitar={onQuitar} onNota={onNota} />
            ))}
        </ul>
    )
}

export function PanelMesa({
    mesa, categorias, categoriaSeleccionada, setCategoriaSeleccionada, busqueda, setBusqueda,
    ordenamiento, setOrdenamiento, cargandoMenu, productosFiltrados, relacionImagen,
    agregarItems, quitarItem, editarNotas, pedirCuenta, regresarAOcupada, cancelarOrden,
    onEnviarCocina, puedeCancelar, onCobrar, onVolver,
}: Props) {
    const [modalVariacion, setModalVariacion] = useState<{ visible: boolean; prod: Producto | null }>({ visible: false, prod: null })
    const [modalLibre, setModalLibre] = useState(false)
    const [confirmarCancelar, setConfirmarCancelar] = useState(false)
    const [itemAQuitar, setItemAQuitar] = useState<ItemMesa | null>(null)
    const [notaEditando, setNotaEditando] = useState<{ item: ItemMesa; texto: string } | null>(null)
    const [enviandoCocina, setEnviandoCocina] = useState(false)
    const [cuentaAbierta, setCuentaAbierta] = useState(false)
    const idTituloCuenta = useId()
    const idTituloNota = useId()
    const idInputNota = useId()
    const idAyudaNota = useId()

    const items = mesa.items || []
    const total = items.reduce((a, it) => a + Number(it.cantidad) * Number(it.precio_unitario), 0)
    // Conteos en unidades (no en renglones) para que "Ordenar (2)" y "Ver
    // cuenta (3)" coincidan con lo que la mesera ve en pantalla.
    const totalArticulos = items.reduce((a, it) => a + Number(it.cantidad), 0)
    const porOrdenar = items.filter(it => !it.enviado_en).reduce((a, it) => a + Number(it.cantidad), 0)
    const enCocina = items.filter(it => it.enviado_en).reduce((a, it) => a + Number(it.cantidad), 0)
    const enCuenta = mesa.estado === "Cuenta"

    async function manejarOrdenar() {
        if (enviandoCocina || porOrdenar === 0) return
        setEnviandoCocina(true)
        try {
            await onEnviarCocina()
        } finally {
            setEnviandoCocina(false)
        }
    }

    function manejarQuitar(it: ItemMesa) {
        if (esTemporal(it.id)) return
        // Lo ya ordenado a cocina pide confirmación; lo pendiente se va al instante.
        if (it.enviado_en) {
            // La confirmación es un overlay normal (no <dialog>); si venimos del
            // bottom sheet (top layer) hay que cerrarlo para que se vea encima.
            setCuentaAbierta(false)
            setItemAQuitar(it)
            return
        }
        void quitarItem(mesa.id, it.id)
    }

    function manejarNota(it: ItemMesa) {
        if (esTemporal(it.id)) return
        // Si venimos del sheet, se cierra para que el modal de nota quede encima
        // (ambos son <dialog> nativos en top layer).
        setCuentaAbierta(false)
        setNotaEditando({ item: it, texto: it.notas ?? "" })
    }

    function guardarNota() {
        if (!notaEditando) return
        const { item, texto } = notaEditando
        setNotaEditando(null)
        void editarNotas(mesa.id, item.id, texto)
    }

    function solicitarCobrar() {
        if (items.length === 0) return
        // La UI solo muestra Cobrar cuando ya no hay pendientes por ordenar;
        // este guard evita cualquier cobro accidental si llegara el caso.
        if (porOrdenar > 0) return
        setCuentaAbierta(false)
        void onCobrar()
    }

    // Agregar producto del menú como renglón de la mesa (1 unidad; desde el
    // carrito local NO se puede tocar la mesa).
    async function agregarRenglon(prod: Producto, variacion?: string, precio?: number) {
        const precioUnit = precio ?? prod.precio_sugerido ?? prod.precio_venta ?? 0
        await agregarItems(mesa.id, [{
            producto: prod.producto,
            cantidad: 1,
            precio_unitario: precioUnit,
            ...(variacion ? { variacion } : {}),
        }])
    }

    function manejarAgregar(prod: Producto) {
        // Con variaciones: primero se elige cuál (misma mecánica que el POS clásico)
        if ((prod.variaciones || []).length > 0) {
            setModalVariacion({ visible: true, prod })
            return
        }
        void agregarRenglon(prod)
    }

    return (
        <div>
            {/* ── Encabezado de la mesa ── */}
            <div className="card fade-up" style={{ padding: "14px 18px", marginBottom: 14 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                    <button
                        type="button"
                        onClick={onVolver}
                        title="Volver a las mesas"
                        style={{ background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", color: "var(--primary-dark)", fontWeight: 800, fontSize: "0.85rem", gap: 4 }}
                    >
                        <Icon name="ArrowLeft" size={18} /> Mesas
                    </button>
                    <h2 style={{ margin: 0, fontSize: "1.25rem", fontWeight: 800, color: "var(--text-main)" }}>
                        {mesa.nombre}
                    </h2>
                    <span style={{
                        fontSize: "0.62rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.5,
                        color: mesa.estado === "Ocupada" ? "#b45309" : mesa.estado === "Cuenta" ? "#6d28d9" : "#2e7d32",
                        background: mesa.estado === "Ocupada" ? "#fef3c7" : mesa.estado === "Cuenta" ? "#ede9fe" : "#e8f5e9",
                        borderRadius: 6, padding: "2px 8px",
                    }}>
                        {etiquetaEstadoMesa(mesa.estado)}
                    </span>
                    {mesa.abierta_en && (
                        <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--text-muted)" }}>
                            {haceCuanto(mesa.abierta_en)}
                        </span>
                    )}
                    {mesa.mesero_nombre && (
                        <span style={{
                            display: "inline-flex", alignItems: "center", gap: 4,
                            fontSize: "0.7rem", fontWeight: 700, color: "var(--primary-dark)",
                            background: "var(--primary-soft)", borderRadius: 6, padding: "2px 8px",
                        }}>
                            <Icon name="UserRound" size={12} /> {mesa.mesero_nombre}
                        </span>
                    )}

                    <div style={{ marginLeft: "auto", display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                        {/* Acciones secundarias discretas. El CTA principal
                            (Ordenar / Cobrar) vive en la barra fija móvil o en
                            la tarjeta de la cuenta en escritorio: nunca aquí. */}
                        {mesa.estado === "Ocupada" && items.length > 0 && (
                            <button type="button" onClick={() => void pedirCuenta(mesa.id)} style={estiloChip}>
                                <Icon name="Receipt" size={13} /> Pedir cuenta
                            </button>
                        )}
                        {mesa.estado === "Cuenta" && (
                            <button type="button" onClick={() => void regresarAOcupada(mesa.id)} style={estiloCuenta}>
                                Regresar a Ocupada
                            </button>
                        )}
                        {puedeCancelar && items.length > 0 && (
                            <button type="button" onClick={() => setConfirmarCancelar(true)} style={estiloPeligro}>
                                Cancelar orden
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* ── Cuenta abierta de la mesa ── */}
            <div className="card fade-up" style={{ padding: "14px 18px", marginBottom: 14 }}>
                <h3 style={{ margin: "0 0 10px", fontSize: "0.95rem", fontWeight: 800 }}>
                    Cuenta de la mesa {items.length > 0 && <span style={{ color: "var(--text-muted)", fontWeight: 600 }}>· {totalArticulos} artículo(s)</span>}
                    {items.length > 0 && (
                        <span style={{ marginLeft: 8, fontSize: "0.7rem", fontWeight: 700, color: porOrdenar > 0 ? "#b45309" : "#2e7d32" }}>
                            {porOrdenar > 0 ? `${porOrdenar} por ordenar` : `${enCocina} en cocina`}
                        </span>
                    )}
                </h3>
                {items.length === 0 ? (
                    <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--text-muted)" }}>
                        Nada pedido todavía — toca los platillos del menú de abajo para agregarlos a la cuenta.
                    </p>
                ) : (
                    <>
                        <ListaRenglones items={items} onQuitar={manejarQuitar} onNota={manejarNota} />
                        <div style={{ display: "flex", justifyContent: "flex-end", paddingTop: 10 }}>
                            <span style={{ fontWeight: 800, fontSize: "1.05rem", color: "var(--primary-dark)" }}>
                                Total: {fmtMoneda(total)}
                            </span>
                        </div>

                        {/* En escritorio (sin barra fija) el CTA contextual vive
                            aquí, al final de la cuenta. En móvil/tablet está en
                            la barra fija de abajo para no duplicarlo. */}
                        <div className="pm-cta-escritorio">
                            {porOrdenar > 0 ? (
                                <button
                                    type="button"
                                    onClick={() => void manejarOrdenar()}
                                    disabled={enviandoCocina}
                                    style={{ ...estiloOrdenar, marginTop: 0, cursor: enviandoCocina ? "wait" : "pointer", opacity: enviandoCocina ? 0.7 : 1 }}
                                >
                                    <Icon name="Send" size={16} color="var(--on-primary)" />
                                    {enviandoCocina ? "Ordenando…" : `Ordenar (${porOrdenar})`}
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={solicitarCobrar}
                                    style={{ ...estiloOrdenar, marginTop: 0 }}
                                >
                                    <Icon name="CreditCard" size={16} color="var(--on-primary)" />
                                    Cobrar · {fmtMoneda(total)}
                                </button>
                            )}
                        </div>
                    </>
                )}
            </div>

            {/* ── Menú para agregar o bloqueo si la mesa ya pidió cuenta ── */}
            {enCuenta ? (
                <div className="card fade-up" style={{ padding: "22px 18px", textAlign: "center" }}>
                    <Icon name="Receipt" size={30} color="#6d28d9" />
                    <p style={{ margin: "8px 0 0", fontWeight: 800, color: "var(--text-main)" }}>
                        La mesa está en cuenta
                    </p>
                    <p style={{ margin: "4px 0 12px", fontSize: "0.82rem", color: "var(--text-muted)", fontWeight: 600 }}>
                        Ya se pidió la cuenta. Regrésala a Ocupada si van a pedir algo más.
                    </p>
                    <button type="button" onClick={() => void regresarAOcupada(mesa.id)} style={estiloCuenta}>
                        Regresar a Ocupada
                    </button>
                </div>
            ) : (
                <GridProductos
                    categorias={categorias}
                    categoriaSeleccionada={categoriaSeleccionada}
                    setCategoriaSeleccionada={setCategoriaSeleccionada}
                    busqueda={busqueda}
                    setBusqueda={setBusqueda}
                    ordenamiento={ordenamiento}
                    setOrdenamiento={setOrdenamiento}
                    cargando={cargandoMenu}
                    productosFiltrados={productosFiltrados}
                    relacionImagen={relacionImagen}
                    agregarAlCarrito={manejarAgregar}
                    onVentaLibre={() => setModalLibre(true)}
                />
            )}

            {/* Espacio para que la barra fija no tape el final del menú */}
            {items.length > 0 && <div aria-hidden="true" style={{ height: 76 }} />}

            {/* ── Barra fija de acción única (móvil / tablet) ──
                Izquierda: resumen + "Ver cuenta" (abre el sheet).
                Derecha: el ÚNICO CTA contextual — Ordenar (N) o Cobrar. */}
            {items.length > 0 && (
                <>
                    <span style={soloLector} aria-live="polite" aria-atomic="true">
                        {totalArticulos} artículo{totalArticulos === 1 ? "" : "s"} en la cuenta de {mesa.nombre}
                    </span>
                    <div className="pm-barra-acciones">
                        <button
                            type="button"
                            className="pm-barra-cuenta"
                            onClick={() => setCuentaAbierta(true)}
                            aria-label={`Ver cuenta de ${mesa.nombre}: ${totalArticulos} artículos, ${fmtMoneda(total)}`}
                        >
                            <span className="pm-barra-count">{totalArticulos}</span>
                            <span className="pm-barra-label">Ver cuenta</span>
                            <span className="pm-barra-total">{fmtMoneda(total)}</span>
                        </button>
                        {porOrdenar > 0 ? (
                            <button
                                type="button"
                                className="pm-barra-primaria"
                                onClick={() => void manejarOrdenar()}
                                disabled={enviandoCocina}
                                aria-label={`Ordenar ${porOrdenar} platillo(s) a cocina`}
                            >
                                <Icon name="Send" size={16} />
                                {enviandoCocina ? "…" : `Ordenar (${porOrdenar})`}
                            </button>
                        ) : (
                            <button
                                type="button"
                                className="pm-barra-primaria"
                                onClick={solicitarCobrar}
                                aria-label={`Cobrar ${fmtMoneda(total)}`}
                            >
                                <Icon name="CreditCard" size={16} />
                                Cobrar
                            </button>
                        )}
                    </div>
                </>
            )}

            {/* ── Bottom sheet de la cuenta ── */}
            {cuentaAbierta && (
                <Modal
                    open
                    onClose={() => setCuentaAbierta(false)}
                    labelledBy={idTituloCuenta}
                    sheet
                    maxWidth={520}
                    className="pos-ticket-sheet"
                >
                    <div className="ui-modal-head">
                        <h2 id={idTituloCuenta} className="pos-ticket-title">
                            <Icon name="Receipt" size={18} />
                            {mesa.nombre}
                            {totalArticulos > 0 && <span className="pos-ticket-count">{totalArticulos}</span>}
                        </h2>
                        <button
                            type="button"
                            className="ui-modal-close"
                            onClick={() => setCuentaAbierta(false)}
                            aria-label="Cerrar cuenta"
                        >
                            <Icon name="X" size={18} />
                        </button>
                    </div>

                    <div className="ui-modal-body pos-ticket-body">
                        {items.length === 0 ? (
                            <div className="pos-ticket-empty">
                                <div className="pos-ticket-empty-icon">
                                    <Icon name="Receipt" size={24} />
                                </div>
                                <p style={{ margin: 0 }}>La mesa quedó sin platillos.</p>
                            </div>
                        ) : (
                            <ListaRenglones items={items} onQuitar={manejarQuitar} onNota={manejarNota} />
                        )}
                    </div>

                    {items.length > 0 && (
                        <div className="ui-modal-foot">
                            <div className="pos-ticket-total">
                                <span className="pos-ticket-total-label">Total</span>
                                <span className="pos-ticket-total-value">{fmtMoneda(total)}</span>
                            </div>
                            {/* Un solo botón: primero Ordenar (si hay pendientes)
                                y cuando todo está en cocina recién aparece Cobrar. */}
                            {porOrdenar > 0 ? (
                                <button
                                    type="button"
                                    className="pos-btn-cobrar"
                                    onClick={() => void manejarOrdenar()}
                                    disabled={enviandoCocina}
                                >
                                    <Icon name="Send" size={18} />
                                    {enviandoCocina ? "Ordenando…" : `Ordenar (${porOrdenar})`}
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    className="pos-btn-cobrar"
                                    onClick={solicitarCobrar}
                                >
                                    <Icon name="CreditCard" size={18} />
                                    Cobrar · {fmtMoneda(total)}
                                </button>
                            )}
                        </div>
                    )}
                </Modal>
            )}

            {/* ── Modal de variación (misma mecánica que el POS clásico) ── */}
            {modalVariacion.visible && modalVariacion.prod && (
                <ModalVariacion
                    prod={modalVariacion.prod}
                    onSeleccionar={(prod, nombre, precio) => {
                        setModalVariacion({ visible: false, prod: null })
                        void agregarRenglon(prod, nombre, precio)
                    }}
                    onCancelar={() => setModalVariacion({ visible: false, prod: null })}
                />
            )}

            {/* ── Modal de venta libre hacia la mesa ── */}
            {modalLibre && (
                <ModalVentaLibre
                    categorias={categorias}
                    onAgregar={(descripcion, precio, costo, categoria) => {
                        setModalLibre(false)
                        void agregarItems(mesa.id, [{
                            producto: NOMBRE_VENTA_LIBRE,
                            cantidad: 1,
                            precio_unitario: precio,
                            ...(descripcion.trim() ? { descripcion: descripcion.trim() } : {}),
                            ...(costo > 0 ? { costo } : {}),
                            ...(categoria && categoria.trim() ? { categoria: categoria.trim() } : {}),
                        }])
                    }}
                    onCancelar={() => setModalLibre(false)}
                />
            )}

            {/* ── Modal de nota por platillo (sin cebolla, extra queso...) ── */}
            {notaEditando && (
                <Modal
                    open
                    onClose={() => setNotaEditando(null)}
                    labelledBy={idTituloNota}
                    maxWidth={420}
                >
                    <form onSubmit={e => { e.preventDefault(); guardarNota() }}>
                        <div className="ui-modal-head">
                            <h2 id={idTituloNota} className="pos-ticket-title" style={{ minWidth: 0 }}>
                                <Icon name="Pencil" size={18} />
                                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                    Nota para {notaEditando.item.descripcion || notaEditando.item.producto}
                                </span>
                            </h2>
                            <button
                                type="button"
                                className="ui-modal-close"
                                onClick={() => setNotaEditando(null)}
                                aria-label="Cerrar"
                            >
                                <Icon name="X" size={18} />
                            </button>
                        </div>
                        <div className="ui-modal-body" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                            {notaEditando.item.enviado_en && (
                                <p style={{
                                    margin: 0, padding: "10px 12px", borderRadius: 10,
                                    background: "#fff8e1", border: "1px solid #f3d27a",
                                    color: "#6b4a00", fontSize: "0.78rem", fontWeight: 600, lineHeight: 1.45,
                                }}>
                                    Ya se ordenó a cocina: la nota nueva no saldrá en la comanda impresa hasta que reimprimas la comanda.
                                </p>
                            )}
                            <label htmlFor={idInputNota} style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--text-main)" }}>
                                Instrucción para cocina (opcional)
                            </label>
                            <textarea
                                id={idInputNota}
                                value={notaEditando.texto}
                                onChange={e => setNotaEditando(prev => (prev ? { ...prev, texto: e.target.value } : prev))}
                                rows={3}
                                maxLength={160}
                                autoFocus
                                aria-describedby={idAyudaNota}
                                placeholder="Ej. sin cebolla, extra queso, término medio"
                                style={{
                                    width: "100%", boxSizing: "border-box", resize: "vertical",
                                    padding: "10px 12px", borderRadius: 10,
                                    border: "1.5px solid var(--border-primary)",
                                    background: "var(--bg-card2)", color: "var(--text-main)",
                                    fontFamily: "inherit", fontSize: "0.9rem", lineHeight: 1.4,
                                }}
                            />
                            <p id={idAyudaNota} style={{ margin: 0, fontSize: "0.72rem", color: "var(--text-muted)", fontWeight: 600, lineHeight: 1.4 }}>
                                La nota no cambia el precio ni el inventario: solo le indica a cocina cómo prepararlo. Si el extra se cobra, agrégalo como otro platillo.
                            </p>
                        </div>
                        <div className="ui-modal-foot" style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                            <button type="button" onClick={() => setNotaEditando(null)} style={estiloChip}>
                                Cancelar
                            </button>
                            <button type="submit" style={{ ...estiloPrimario, minHeight: 40, padding: "9px 18px" }}>
                                Guardar nota
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* ── Confirmación para quitar un platillo ya ordenado ── */}
            {itemAQuitar && (
                <ModalConfirmacion
                    icon="Trash2"
                    iconBg="#fff8e1"
                    iconColor="#b45309"
                    titulo="Quitar platillo ya ordenado"
                    mensaje={`"${itemAQuitar.descripcion || itemAQuitar.producto}" ya se ordenó a cocina. Si lo quitas, avisa a cocina que no lo prepare. ¿Quitarlo de la cuenta?`}
                    btnConfirmar="Sí, quitar"
                    btnColor="#b71c1c"
                    onCancelar={() => setItemAQuitar(null)}
                    onConfirmar={() => {
                        const it = itemAQuitar
                        setItemAQuitar(null)
                        if (it) void quitarItem(mesa.id, it.id)
                    }}
                />
            )}

            {/* ── Confirmación para cancelar la orden completa ── */}
            {confirmarCancelar && (
                <ModalConfirmacion
                    icon="Trash2"
                    iconBg="#fdecea"
                    iconColor="#b71c1c"
                    titulo="Cancelar orden"
                    mensaje={`Se borrarán TODOS los renglones de ${mesa.nombre} y la mesa quedará disponible. Nada se cobró, así que no afecta las finanzas.`}
                    btnConfirmar="Cancelar orden"
                    btnColor="#b71c1c"
                    onCancelar={() => setConfirmarCancelar(false)}
                    onConfirmar={() => {
                        setConfirmarCancelar(false)
                        void cancelarOrden(mesa.id)
                    }}
                />
            )}
        </div>
    )
}
