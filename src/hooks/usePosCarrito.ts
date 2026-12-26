// ==============================================================================
// src/hooks/usePosCarrito.ts
// El corazón del Punto de Venta: carrito + precios custom con lazy init y
// persistencia en localStorage, agregar (directo / con variación), fusión de
// líneas al cambiar variación, selección de lote con precio sugerido PEPS,
// pasos de cantidad (fraccionables), modo descuento, cobro con advertencia de
// stock (por tipo de producto y por variación) y los modales de variación y de
// advertencia. Recibe productos/lotes/recargar desde usePosDatos y
// setCarritoAbierto desde usePosUI vía props (flujo unidireccional, sin
// dependencias circulares).
// ==============================================================================

import { useEffect, useRef, useState } from "react"
import { api, type Producto, type Lote, type ItemCarrito, type Terminal, type EstadoPagoTerminal, type RespuestaCobro } from "@/lib/api"
import { fmtMoneda, fmtFecha } from "@/lib/formato"
import { NOMBRE_VENTA_LIBRE } from "@/lib/ventaLibre"
import { useToast } from "@/components/ui/Toast"
import { useTenant } from "@/contexts/TenantContext"

/** Estado visible del modal de espera del cobro en terminal física. */
export interface PagoTerminalUI {
    id: string
    monto: number
    terminalNombre: string
    estado: EstadoPagoTerminal | "finalizando"
    mensaje?: string | null
    error?: string | null
    cancelando?: boolean
}

/** Cliente de la cartera ligado al ticket del POS (Fase B del sistema de puntos). */
export interface ClientePos {
    id: string
    nombre: string
    saldo: number
}

interface Args {
    productos: Producto[]
    lotes: Lote[]
    terminales: Terminal[]
    recargar: () => Promise<void>
    setCarritoAbierto: (abierto: boolean) => void
    metodoPagoInicial?: string
}

export type MetodoCobro = "efectivo" | "tarjeta_debito" | "tarjeta_credito" | "mixto"
export type MetodoPagoSimple = "efectivo" | "tarjeta_debito" | "tarjeta_credito"
export interface LineaPagoMixto {
    metodo: MetodoPagoSimple
    monto: string
    terminal_id: string
}

function aNumero(texto: string): number {
    const n = parseFloat(texto.replace(",", "."))
    return isNaN(n) ? 0 : n
}

export function usePosCarrito({ productos, lotes, terminales, recargar, setCarritoAbierto, metodoPagoInicial }: Args) {
    // Mensajes globales (toast): reemplaza el estado local mensaje del POS.
    const { mostrarMsg } = useToast()
    // Config del negocio: activación de la cartera, puntos y su regla de ganancia
    const { tenant } = useTenant()

    // ── Claves de localStorage SCOPED POR TENANT ──
    // Antes las claves eran globales ("pos_carrito"), así que al cambiar de
    // cuenta en el mismo navegador el carrito arrastraba productos del otro
    // tenant — grave (se podrían cobrar productos ajenos). Ahora cada clave
    // lleva el tenant_id; y las claves globales viejas NO se migran: su
    // contenido podría ser de otro negocio, así que se descartan.
    const tenantId = tenant?.tenant_id || ""
    const claveCarrito = tenantId ? `pos_carrito:${tenantId}` : null
    const clavePrecios = tenantId ? `pos_precios:${tenantId}` : null
    const claveMesa = tenantId ? `pos_mesa_cobrando:${tenantId}` : null

    // Limpieza única de las claves globales del bug (se descartan, no se
    // migran: no hay forma de saber de qué tenant eran).
    useEffect(() => {
        try {
            localStorage.removeItem("pos_carrito")
            localStorage.removeItem("pos_precios")
            localStorage.removeItem("pos_mesa_cobrando")
        } catch { /* localStorage lleno o deshabilitado: el POS sigue funcionando sin persistencia */ }
    }, [])

    // Cargar el carrito del tenant cuando su id está disponible. Mientras
    // tanto (tenant cargando), el carrito arranca vacío: NUNCA se lee una
    // clave sin saber de quién es.
    const [carrito, setCarrito] = useState<ItemCarrito[]>([])
    const [precios, setPrecios] = useState<Record<string, string>>({})
    useEffect(() => {
        if (!claveCarrito) return
        try {
            const saved = localStorage.getItem(claveCarrito)
            setCarrito(saved ? JSON.parse(saved) : [])
            const savedP = localStorage.getItem(clavePrecios || "")
            setPrecios(savedP ? JSON.parse(savedP) : {})
        } catch { /* JSON corrupto: se pierde el carrito guardado, no el flujo de venta */ }
    }, [claveCarrito, clavePrecios])
    const [cobrando, setCobrando] = useState(false)
    const [modoDescuento, setModoDescuento] = useState(false)
    // ── Panel de cobro (engranaje, Fase A) ──
    const [panelCobro, setPanelCobro] = useState(false)
    const [metodoPago, setMetodoPagoState] = useState<MetodoCobro>(
        metodoPagoInicial === "tarjeta_debito" || metodoPagoInicial === "tarjeta_credito" || metodoPagoInicial === "mixto"
            ? metodoPagoInicial as MetodoCobro
            : "efectivo"
    )
    // Cobro en terminal física (migración 111): modal de espera + polling.
    const [pagoTerminal, setPagoTerminal] = useState<PagoTerminalUI | null>(null)
    const finalizandoPagoRef = useRef<string | null>(null)
    const [propina, setPropina] = useState("0.00")
    const [montoRecibido, setMontoRecibido] = useState("")
    const [pagosMixtos, setPagosMixtos] = useState<LineaPagoMixto[]>([
        { metodo: "efectivo", monto: "", terminal_id: "" },
        { metodo: "tarjeta_credito", monto: "", terminal_id: "" },
    ])
    const [terminalId, setTerminalId] = useState("")  // terminal para método tarjeta simple
    const [subtotalAlAbrir, setSubtotalAlAbrir] = useState(0)
    // Precios unitarios originales del carrito al abrir el cobro (clave →
    // precio_real). El subtotal editable escala desde esta foto, no desde el
    // carrito ya escalado: teclear dígito a dígito no acumula deriva y
    // "Restaurar" devuelve el precio exacto de cada renglón.
    const [preciosCobroOriginales, setPreciosCobroOriginales] = useState<Record<string, number>>({})
    // Estado para el modal de advertencia por stock insuficiente
    const [modalAdvertencia, setModalAdvertencia] = useState<{
        visible: boolean;
        nombres: string;
    }>({ visible: false, nombres: "" })
    // Modal de selección de variación (productos con presentaciones y precio propio)
    const [modalVariacion, setModalVariacion] = useState<{ visible: boolean; prod: Producto | null }>({ visible: false, prod: null })
    // ── Cobro de mesa (Fase 2) ──
    // Id de la mesa cuyo orden abierto está en el carrito para cobrarse. El
    // backend usa mesa_id para convertir el carrito en el ticket de ESA mesa y
    // liberarla en la misma transacción. Persiste en localStorage porque el
    // carrito también persiste.
    const [mesaCobrando, setMesaCobrando] = useState<string | null>(null)
    // ── Cliente de la cartera + puntos (Fase B, migraciones 038/039) ──
    // El cliente seleccionado NO persiste en localStorage: se elige por venta.
    const [clientePos, setClientePos] = useState<ClientePos | null>(null)
    const [modalCliente, setModalCliente] = useState(false)
    const [puntosCanje, setPuntosCanje] = useState("")        // puntos que se usan para pagar
    const [ajustePuntos, setAjustePuntos] = useState("")      // ± puntos manuales (promo especial)
    const [conceptoAjuste, setConceptoAjuste] = useState("")   // motivo obligatorio del ajuste

    function manejarToggleDescuento() {
        if (modoDescuento) {
            // Si lo estamos apagando, reseteamos todos los precios al original de lista.
            // Los ítems CON variación conservan el precio de su variación (no el del lote).
            setCarrito(prev => prev.map(item => {
                if (item.variacion) {
                    const prod = productos.find(p => p.producto === item.producto)
                    const variacion = (prod?.variaciones || []).find(v => v.nombre === item.variacion)
                    return variacion ? { ...item, precio_real: variacion.precio } : item
                }
                const prod = productos.find(p => p.producto === item.producto)
                // Precio sugerido = lote más antiguo con stock (el que PEPS venderá)
                return { ...item, precio_real: prod ? (prod.precio_sugerido ?? prod.precio_venta) : item.precio_real }
            }))
            setPrecios({})
        }
        setModoDescuento(!modoDescuento)
    }

    // Persistir carrito en localStorage al cambiar de sección (clave del tenant)
    useEffect(() => {
        if (!claveCarrito) return
        try { localStorage.setItem(claveCarrito, JSON.stringify(carrito)) } catch { /* sin persistencia: la venta sigue en memoria */ }
    }, [carrito, claveCarrito])

    useEffect(() => {
        if (!clavePrecios) return
        try { localStorage.setItem(clavePrecios, JSON.stringify(precios)) } catch { /* ídem */ }
    }, [precios, clavePrecios])

    // Cargar la mesa en cobro del tenant (misma clave scoped que el carrito)
    useEffect(() => {
        if (!claveMesa) return
        try { setMesaCobrando(localStorage.getItem(claveMesa)) } catch { /* ídem */ }
    }, [claveMesa])

    function lotesParaProducto(producto: string): Lote[] {
        return lotes.filter(l => l.producto === producto && l.stock_lote > 0)
            .sort((a, b) => new Date(a.fecha_entrada).getTime() - new Date(b.fecha_entrada).getTime())
    }

    // Clave única de cada línea del carrito: producto + variación (o producto +
    // descripción en la venta libre). Permite tener VARIAS variaciones del mismo
    // producto en el mismo ticket (ej. Sencilla y Doble como líneas independientes,
    // cada una con su precio y cantidad) y varios artículos libres distintos.
    function keyCarrito(item: { producto: string; variacion?: string; descripcion?: string }): string {
        if (item.variacion) return `${item.producto}::${item.variacion}`
        if (item.descripcion) return `${item.producto}::${item.descripcion}`
        return item.producto
    }

    // Cambia la variación de un ítem ya en el carrito (precio propio de la variación).
    // Si la combinación destino ya existe en otra línea, se FUSIONA sumando cantidades.
    function cambiarVariacionCarrito(key: string, nombre: string) {
        const item = carrito.find(i => keyCarrito(i) === key)
        if (!item) return
        const prod = productos.find(p => p.producto === item.producto)
        const variacion = (prod?.variaciones || []).find(v => v.nombre === nombre)
        if (!variacion) return
        const nuevaKey = keyCarrito({ producto: item.producto, variacion: nombre })
        if (nuevaKey === key) return
        setCarrito(prev => {
            const sinActual = prev.filter(i => keyCarrito(i) !== key)
            const destino = sinActual.find(i => keyCarrito(i) === nuevaKey)
            if (destino) {
                return sinActual.map(i =>
                    keyCarrito(i) === nuevaKey
                        // Al fusionar se descarta el id_lote (de la fuente y del
                        // destino): que PEPS decida de dónde salir el stock.
                        ? { ...i, cantidad: i.cantidad + item.cantidad, id_lote: undefined, variacion: nombre, precio_real: variacion.precio }
                        : i
                )
            }
            return [...sinActual, { ...item, variacion: nombre, precio_real: variacion.precio }]
        })
        setPrecios(prev => {
            const nuevo = { ...prev }
            delete nuevo[key]
            delete nuevo[nuevaKey]
            return nuevo
        })
    }

    function cambiarLoteCarrito(key: string, id_lote: string | undefined) {
        // Si el ítem tiene variación, el PRECIO lo define la variación (no el lote):
        // el lote solo determina de DÓNDE se descuenta el stock.
        const itemActual = carrito.find(i => keyCarrito(i) === key)
        const itemConVariacion = itemActual?.variacion
        if (itemConVariacion) {
            const prod = productos.find(p => p.producto === itemActual?.producto)
            const variacion = (prod?.variaciones || []).find(v => v.nombre === itemConVariacion)
            setCarrito(prev => prev.map(i =>
                keyCarrito(i) === key ? { ...i, id_lote } : i
            ))
            if (variacion) setPrecios(prev => ({ ...prev, [key]: variacion.precio.toFixed(2) }))
            return
        }
        // Propuesta 2: el precio sugerido sigue al lote seleccionado
        // (y "Más antiguo" usa el precio del lote más antiguo con stock).
        let precioSugerido: number | null = null
        if (id_lote) {
            const lote = lotes.find(l => l.id_lote === id_lote)
            precioSugerido = lote ? lote.precio_venta : null
        } else {
            const prod = productos.find(p => p.producto === itemActual?.producto)
            precioSugerido = prod ? (prod.precio_sugerido ?? prod.precio_venta) : null
        }
        setCarrito(prev => prev.map(i => {
            if (keyCarrito(i) !== key) return i
            return precioSugerido !== null ? { ...i, id_lote, precio_real: precioSugerido } : { ...i, id_lote }
        }))
        if (precioSugerido !== null) {
            const precioStr = precioSugerido.toFixed(2)
            setPrecios(prev => ({ ...prev, [key]: precioStr }))
        }
    }

    function agregarAlCarrito(prod: Producto) {
        // Si el producto tiene variaciones, primero se elige cuál (modal)
        if ((prod.variaciones || []).length > 0) {
            setModalVariacion({ visible: true, prod })
            return
        }
        agregarDirecto(prod)
    }

    function agregarDirecto(prod: Producto) {
        const key = keyCarrito({ producto: prod.producto })
        const yaEnCarrito = carrito.some(i => keyCarrito(i) === key)
        setCarrito(prev => {
            const idx = prev.findIndex(i => keyCarrito(i) === key)
            if (idx >= 0) {
                // NOTA: Ya no limitamos por stock_total para permitir
                // vender aunque el inventario esté en 0 o negativo.
                // La advertencia se muestra al momento de cobrar.
                const nuevo = [...prev]
                nuevo[idx] = { ...nuevo[idx], cantidad: nuevo[idx].cantidad + 1 }
                return nuevo
            }
            // Precio sugerido = lote más antiguo con stock (el que PEPS venderá)
            return [...prev, { producto: prod.producto, cantidad: 1, precio_real: (prod.precio_sugerido ?? prod.precio_venta) }]
        })
        // Al añadir un ítem NUEVO, la sugerencia manda: descartamos el precio custom
        // persistido de sesiones anteriores (evita mostrar $30 en el input y cobrar $35).
        if (!yaEnCarrito) {
            setPrecios(prev => {
                const nuevo = { ...prev }
                delete nuevo[key]
                return nuevo
            })
        }
    }

    // Agrega un producto con la variación elegida (precio propio de esa variación).
    // La clave es producto+variación: si ESA combinación ya está, suma cantidad;
    // si es otra variación, crea una línea independiente en el carrito.
    function agregarConVariacion(prod: Producto, nombre: string, precio: number) {
        const key = keyCarrito({ producto: prod.producto, variacion: nombre })
        setCarrito(prev => {
            const idx = prev.findIndex(i => keyCarrito(i) === key)
            if (idx >= 0) {
                const nuevo = [...prev]
                nuevo[idx] = { ...nuevo[idx], cantidad: nuevo[idx].cantidad + 1, variacion: nombre, precio_real: precio }
                return nuevo
            }
            return [...prev, { producto: prod.producto, cantidad: 1, precio_real: precio, variacion: nombre }]
        })
        // La variación define el precio: se descarta el precio custom persistido
        setPrecios(prev => {
            const nuevo = { ...prev }
            delete nuevo[key]
            return nuevo
        })
        setModalVariacion({ visible: false, prod: null })
    }

    // ── Venta libre (migración 036) ──
    // Renglón del producto genérico 'Venta libre' (tile fijo del POS): cobra
    // algo que NO está registrado en inventario con descripción y precio
    // capturados al vuelo; costo opcional (0 = ganancia = precio completo).
    // Dos capturas con la MISMA descripción fusionan cantidad; con otra
    // descripción crean una línea independiente (misma mecánica que variaciones).
    function agregarVentaLibre(descripcion: string, precio: number, costo: number, categoria?: string) {
        const desc = descripcion.trim()
        const cat = (categoria || "").trim()
        const item: ItemCarrito = {
            producto: NOMBRE_VENTA_LIBRE,
            cantidad: 1,
            precio_real: Math.max(0, precio),
            ...(desc ? { descripcion: desc } : {}),
            ...(costo > 0 ? { costo } : {}),
            ...(cat ? { categoria: cat } : {}),
        }
        const key = keyCarrito(item)
        setCarrito(prev => {
            const idx = prev.findIndex(i => keyCarrito(i) === key)
            if (idx >= 0) {
                const nuevo = [...prev]
                // Fusiona cantidad (misma descripción); el renglón ya fusionado
                // conserva SU categoría (la segunda captura no la cambia).
                nuevo[idx] = { ...nuevo[idx], cantidad: nuevo[idx].cantidad + 1, precio_real: item.precio_real, costo: item.costo }
                return nuevo
            }
            return [...prev, item]
        })
    }

    function cambiarCantidad(key: string, cantidad: number) {
        setCarrito(prev => prev.map(i => keyCarrito(i) === key ? { ...i, cantidad } : i))
    }

    // Paso de los botones ± del carrito:
    //  - Productos por UNIDADES (c/u, no fraccionable): paso entero de 1.
    //    Al llegar a 1 y presionar −, el resultado es 0 → el caller ELIMINA la
    //    línea (evita vender 0.1 llaveros por error de dedo).
    //  - Productos FRACCIONABLES (kg/lt/mt): paso 1 mientras sea > 1 y 0.1 al
    //    bajar de la unidad (2 → 1 → 0.9 → … → 0.01). Desde el mínimo (0.01)
    //    el botón − elimina la línea.
    function pasoCantidad(actual: number, dir: 1 | -1, fracc: boolean): number {
        if (!fracc) {
            return Math.max(0, Math.round(actual + dir))
        }
        // Mínimo vendible por fracción: 0.01 (ej. 10 g). Si ya se llegó al
        // mínimo y se presiona −, devolvemos 0 → el caller ELIMINA la línea.
        if (actual <= 0.01 && dir === -1) return 0
        const paso = actual > 1 ? 1 : 0.1
        return Math.max(0.01, +(actual + dir * paso).toFixed(1))
    }

    function cambiarPrecio(key: string, texto: string) {
        setPrecios(prev => ({ ...prev, [key]: texto }))
        const num = parseFloat(texto.replace(",", "."))
        if (!isNaN(num) && num >= 0)
            setCarrito(prev => prev.map(i => keyCarrito(i) === key ? { ...i, precio_real: num } : i))
    }

    function cambiarTotal(key: string, texto: string) {
        const item = carrito.find(i => keyCarrito(i) === key)
        if (!item || item.cantidad === 0) return

        const totalNum = parseFloat(texto.replace(",", "."))
        if (!isNaN(totalNum) && totalNum >= 0) {
            const nuevoPrecio = totalNum / item.cantidad
            setCarrito(prev => prev.map(i => keyCarrito(i) === key ? { ...i, precio_real: nuevoPrecio } : i))
            // Actualizamos también el string del precio para que se vea el cambio
            setPrecios(prev => ({ ...prev, [key]: nuevoPrecio.toFixed(2) }))
        }
    }

    function quitarDelCarrito(key: string) {
        setCarrito(prev => prev.filter(i => keyCarrito(i) !== key))
    }

    /** Vacía el carrito y limpia la persistencia (cierra también el drawer móvil) */
    function vaciarCarrito() {
        setCarrito([]); setPrecios({}); setCarritoAbierto(false);
        setPanelCobro(false); setPropina("0.00"); setMontoRecibido("");
        setPagoTerminal(null); setCobrando(false)
        setSubtotalAlAbrir(0); setPreciosCobroOriginales({})
        setPagosMixtos([
            { metodo: "efectivo", monto: "", terminal_id: "" },
            { metodo: "tarjeta_credito", monto: "", terminal_id: "" },
        ])
        limpiarClientePos()
        if (claveCarrito) localStorage.removeItem(claveCarrito)
        if (clavePrecios) localStorage.removeItem(clavePrecios)
        // Si se estaba cobrando una mesa, el cobro quedó cancelado
        setMesaCobrando(null); if (claveMesa) localStorage.removeItem(claveMesa)
    }

    // ── Cobro de mesa (Fase 2) ──
    // Carga los renglones de la orden abierta de una mesa EN el carrito y abre
    // el panel de cobro: el ticket se cobra con el flujo de cobro EXISTENTE
    // (método, propina, mixto, cambio, terminal, turno). Al cobrar, el backend
    // recibe mesa_id y libera la mesa en la misma transacción del cobro.
    function iniciarCobroMesa(items: ItemCarrito[], mesaId: string) {
        setCarrito(items)
        setPrecios({})
        setCarritoAbierto(false)
        setPanelCobro(true)
        if (metodoPago === "tarjeta_debito" || metodoPago === "tarjeta_credito") {
            preseleccionarTerminalPredeterminada()
        }
        setPropina("0.00")
        setMontoRecibido("")
        setSubtotalAlAbrir(capturarPreciosCobro(items))
        setMesaCobrando(mesaId)
        if (claveMesa) localStorage.setItem(claveMesa, mesaId)
    }

    /** Cancela el cobro de mesa: el carrito se vacía y la orden abierta queda
     *  intacta en el servidor (nada se tocó todavía). */
    function cancelarCobroMesa() {
        vaciarCarrito()
    }

    const totalCarrito = carrito.reduce((acc, i) => acc + i.cantidad * i.precio_real, 0)
    const totalItems = carrito.reduce((acc, i) => acc + i.cantidad, 0)

    // ── Panel de cobro: derivados y handlers ──
    const propinaNum = Math.max(0, aNumero(propina))
    const totalAPagar = totalCarrito + propinaNum

    // ── Cliente + canje de puntos (Fase B, migraciones 038/039) ──
    // Reglas del espejo del backend:
    //  - Tope del canje: min(saldo del cliente, total de productos / valor del punto).
    //  - La propina siempre se paga en dinero.
    //  - Los puntos ganados se calculan sobre el DINERO pagado de productos,
    //    con la regla del tenant y redondeo al entero (más cercano).
    const clientesActivos = tenant?.clientes_activos ?? false
    const puntosActivos = tenant?.puntos_activos ?? false
    const valorPunto = tenant?.puntos_valor_punto ?? 1
    const topeCanje = clientePos
        ? Math.max(0, Math.min(
            Math.floor(clientePos.saldo || 0),
            Math.floor(totalCarrito / ((valorPunto > 0 ? valorPunto : 1)) + 1e-9),
        ))
        : 0
    const puntosCanjeNum = Math.min(Math.max(parseInt(puntosCanje, 10) || 0, 0), topeCanje)
    const valorCanje = +(puntosCanjeNum * (valorPunto > 0 ? valorPunto : 1)).toFixed(2)
    const puntosGanadosEstimados = clientePos && puntosActivos
        ? (tenant?.puntos_modo === "fijo"
            ? Math.max(0, tenant?.puntos_fijos ?? 0)
            : Math.max(0, Math.round(((totalCarrito - valorCanje) / (tenant?.puntos_gasto_monto || 1)) * (tenant?.puntos_gasto_pts ?? 0))))
        : 0
    const saldoTrasCobro = clientePos ? Math.max(0, clientePos.saldo + puntosGanadosEstimados - puntosCanjeNum) : 0
    const ajusteNum = parseInt(ajustePuntos.replace(/[^0-9\-]/g, ""), 10) || 0
    // Lo que queda por pagar en DINERO (el canje cubre productos, no propina)
    const totalAPagarDinero = Math.max(0, +(totalAPagar - valorCanje).toFixed(2))

    // Terminal seleccionada para el cobro con tarjeta simple y si está
    // conectada a Mercado Pago (el monto se manda a la terminal física).
    const terminalSeleccionada = terminales.find(t => t.id === terminalId) || null
    const terminalSeleccionadaEsIntegrada = Boolean(
        terminalSeleccionada?.proveedor === "mercadopago" && terminalSeleccionada?.proveedor_terminal_id
    )
    function esTerminalIntegrada(tid: string): boolean {
        const t = terminales.find(x => x.id === tid)
        return Boolean(t?.proveedor === "mercadopago" && t?.proveedor_terminal_id)
    }
    const debeCobrarEnTerminal = (
        (metodoPago === "tarjeta_debito" || metodoPago === "tarjeta_credito") &&
        terminalSeleccionadaEsIntegrada &&
        Boolean(terminalId)
    )
    /** Preselecciona la terminal integrada predeterminada si aún no hay una
     *  elegida (el cajero siempre puede cambiarla o elegir "Sin terminal"). */
    function preseleccionarTerminalPredeterminada() {
        if (terminalId) return
        const predeterminada = terminales.find(
            t => t.predeterminada && t.proveedor === "mercadopago" && t.proveedor_terminal_id
        )
        if (predeterminada) setTerminalId(predeterminada.id)
    }

    // Al elegir tarjeta, preselecciona la terminal integrada predeterminada.
    function setMetodoPago(m: MetodoCobro) {
        setMetodoPagoState(m)
        if (m === "tarjeta_debito" || m === "tarjeta_credito") {
            preseleccionarTerminalPredeterminada()
        }
    }

    const recibidoNum = aNumero(montoRecibido)
    // Efectivo: si no se capturó "recibió", se asume pago exacto (cambio 0)
    const cambio = metodoPago === "efectivo"
        ? Math.max(0, +((isNaN(parseFloat(montoRecibido.replace(",", "."))) ? totalAPagarDinero : recibidoNum) - totalAPagarDinero).toFixed(2))
        : 0
    const sumaMixta = pagosMixtos.reduce((a, p) => a + aNumero(p.monto), 0)
    const faltanteMixto = metodoPago === "mixto" ? +(totalAPagarDinero - sumaMixta).toFixed(2) : 0

    /** Limpia la selección de cliente y sus inputs de puntos */
    function limpiarClientePos() {
        setClientePos(null)
        setPuntosCanje("")
        setAjustePuntos("")
        setConceptoAjuste("")
    }

    function abrirModalCliente() { setModalCliente(true) }

    function seleccionarClientePos(c: ClientePos) {
        setClientePos(c)
        setModalCliente(false)
        setPuntosCanje("")
        setAjustePuntos("")
        setConceptoAjuste("")
    }

    function quitarClientePos() {
        limpiarClientePos()
    }

    function cambiarPuntosCanje(texto: string) {
        setPuntosCanje(texto.replace(/[^0-9]/g, ""))
    }

    function cambiarAjustePuntos(texto: string) {
        // Solo dígitos y el signo inicial − (para quitar puntos)
        setAjustePuntos(texto.replace(/[^0-9-]/g, "").replace(/(?!^)-/g, ""))
    }

    /** Guarda los precios unitarios originales de `items` como base del
     *  subtotal editable y devuelve el subtotal resultante. */
    function capturarPreciosCobro(items: ItemCarrito[]): number {
        const snapshot: Record<string, number> = {}
        for (const item of items) snapshot[keyCarrito(item)] = item.precio_real
        setPreciosCobroOriginales(snapshot)
        return items.reduce((acc, i) => acc + i.cantidad * i.precio_real, 0)
    }

    /** Entra/sale del panel de cobro; al entrar congela el subtotal original
     *  (para poder restaurarlo después de un descuento). */
    function togglePanelCobro() {
        if (!panelCobro) {
            setSubtotalAlAbrir(capturarPreciosCobro(carrito))
            if (metodoPago === "tarjeta_debito" || metodoPago === "tarjeta_credito") {
                preseleccionarTerminalPredeterminada()
            }
        }
        setPanelCobro(v => !v)
    }

    /** Fija el subtotal del carrito a un monto concreto (descuento directo):
     *  reparte proporcionalmente desde los precios originales del cobro; el
     *  último renglón absorbe el redondeo para que la suma cuadre al centavo. */
    function aplicarSubtotal(texto: string) {
        const nuevo = parseFloat(texto.replace(",", "."))
        if (isNaN(nuevo) || nuevo < 0 || carrito.length === 0) return
        // Base de cálculo: la foto tomada al abrir el panel. Si no existe
        // (llamada fuera del cobro), se usan los precios actuales.
        const base = carrito.map(item => {
            const precioOriginal = preciosCobroOriginales[keyCarrito(item)] ?? item.precio_real
            return { item, precioOriginal, peso: item.cantidad * precioOriginal }
        })
        const totalOriginal = base.reduce((acc, b) => acc + b.peso, 0)
        if (totalOriginal <= 0) return
        // Si el monto coincide con el original, devolvemos el precio unitario
        // exacto (evita que la división/redondeo altere el valor por renglón).
        const restauracion = Math.abs(nuevo - totalOriginal) < 0.005
        const factor = nuevo / totalOriginal
        let acumulado = 0
        const actualizado = base.map(({ item, precioOriginal, peso }, idx) => {
            const esUltimo = idx === base.length - 1
            if (esUltimo) {
                const totalLinea = Math.max(0, +(nuevo - acumulado).toFixed(2))
                const precioReal = restauracion || item.cantidad <= 0
                    ? precioOriginal
                    : totalLinea / item.cantidad
                return { ...item, precio_real: precioReal }
            }
            // Redondeo hacia abajo en los intermedios para que el último
            // reciba el residuo sin quedar negativo cuando el monto es chico.
            const totalLinea = Math.floor(peso * factor * 100 + 1e-6) / 100
            acumulado += totalLinea
            const precioReal = restauracion || item.cantidad <= 0
                ? precioOriginal
                : totalLinea / item.cantidad
            return { ...item, precio_real: precioReal }
        })
        setCarrito(actualizado)
        // Los inputs de precio por renglón se re-derivan del carrito
        setPrecios({})
    }

    function setLineaMixta(idx: number, campo: "metodo" | "monto" | "terminal_id", valor: string) {
        setPagosMixtos(prev => prev.map((l, i) => i === idx
            ? (campo === "metodo" ? { ...l, metodo: valor as MetodoPagoSimple } : { ...l, [campo]: valor })
            : l
        ))
    }

    function agregarLineaMixta() {
        setPagosMixtos(prev => [...prev, { metodo: "tarjeta_debito", monto: "", terminal_id: "" }])
    }

    function quitarLineaMixta(idx: number) {
        setPagosMixtos(prev => prev.length > 2 ? prev.filter((_, i) => i !== idx) : prev)
    }

    /** Comisión estimada de un pago con tarjeta según su terminal (Fase B) */
    function comisionEstimada(metodo: MetodoPagoSimple, monto: number, terminal_id: string): number {
        if (monto <= 0 || (metodo !== "tarjeta_debito" && metodo !== "tarjeta_credito")) return 0
        const t = terminales.find(x => x.id === terminal_id)
        if (!t) return 0
        const pct = metodo === "tarjeta_debito" ? t.comision_debito_pct : t.comision_credito_pct
        return +(monto * pct / 100 + t.comision_fija).toFixed(2)
    }

    /** Construye el payload de pago; devuelve null (con toast) si no cuadra.
     *  El canje de puntos ya se aplicó: todo valida contra el DINERO restante. */
    function construirPago(): { metodo: string; propina: number; pagos?: { metodo: string; monto: number }[]; monto_recibido?: number } | null {
        if (metodoPago === "efectivo") {
            const recibio = montoRecibido.trim() !== ""
            if (recibio && recibidoNum < totalAPagarDinero - 0.005) {
                mostrarMsg(false, `El monto recibido (${fmtMoneda(recibidoNum)}) es menor al total a pagar (${fmtMoneda(totalAPagarDinero)})`)
                return null
            }
            return {
                metodo: "efectivo",
                propina: +propinaNum.toFixed(2),
                ...(recibio ? { monto_recibido: +recibidoNum.toFixed(2) } : {}),
            }
        }
        if (metodoPago === "mixto") {
            const lineas = pagosMixtos
                .map(l => ({ metodo: l.metodo, monto: +aNumero(l.monto).toFixed(2), terminal_id: l.terminal_id || undefined }))
                .filter(l => l.monto > 0)
            if (lineas.length < 2) {
                mostrarMsg(false, "El pago mixto necesita al menos dos montos")
                return null
            }
            if (Math.abs(faltanteMixto) > 0.01) {
                mostrarMsg(false, `Los pagos suman ${fmtMoneda(sumaMixta)} de ${fmtMoneda(totalAPagarDinero)} — ajusta los montos`)
                return null
            }
            return { metodo: "mixto", propina: +propinaNum.toFixed(2), pagos: lineas }
        }
        return {
            metodo: metodoPago,
            propina: +propinaNum.toFixed(2),
            ...(terminalId ? { terminal_id: terminalId } : {}),
        }
    }

    /**
     * Verifica si hay productos con stock insuficiente en el carrito.
     * Si los hay, abre el modal de advertencia en lugar del window.confirm().
     * Si el usuario confirma desde el modal, ejecuta cobrar().
     */
    function cobrarConAdvertencia() {
        if (carrito.length === 0) return

        // Guarda defensiva: ningún ítem puede cobrarse con cantidad 0 o negativa
        // (puede quedar un "0" tipeado si el usuario no salió del campo).
        const invalidos = carrito.filter(item => !(item.cantidad > 0))
        if (invalidos.length > 0) {
            const nombres = invalidos.map(i => i.variacion ? `${i.producto} (${i.variacion})` : i.producto).join(", ")
            mostrarMsg(false, `Corrige la cantidad de: ${nombres} (debe ser mayor a 0)`)
            return
        }

        // Modo sin inventario (migración 109): no hay aviso de stock; se cobra directo.
        if (tenant?.controlar_inventario === false) {
            cobrar()
            return
        }

        // Identificar productos del carrito que no tienen stock suficiente.
        // Los servicios y compuestos (sin stock por diseño) nunca disparan la advertencia.
        const sinStock = carrito.filter(item => {
            // Venta libre: no tiene inventario por diseño (y su producto genérico
            // no viene en la lista de productos, así que sin este guard el
            // `!prod` de abajo la marcaría como "sin stock" siempre).
            if (item.producto === NOMBRE_VENTA_LIBRE) return false
            const prod = productos.find(p => p.producto === item.producto)
            if (prod?.tipo_producto && prod.tipo_producto !== "stock") return false
            // Si el producto tiene variaciones, la comparación es contra el stock
            // de ESA variación (suma de sus lotes), no contra el stock total del
            // producto: así 3 de A + 3 de B con 2 de cada una sí dispara la advertencia.
            if (item.variacion && (prod?.variaciones?.length ?? 0) > 0) {
                const stockVar = (prod?.variaciones || []).find(v => v.nombre === item.variacion)?.stock ?? 0
                return item.cantidad > stockVar
            }
            return !prod || prod.stock_total <= 0 || item.cantidad > prod.stock_total
        })

        if (sinStock.length > 0) {
            // Abrimos el modal personalizado en lugar del window.confirm() nativo
            const nombres = sinStock.map(i => i.variacion ? `${i.producto} (${i.variacion})` : i.producto).join(", ")
            setModalAdvertencia({ visible: true, nombres })
            return
        }

        // Si no hay advertencia, ejecutar cobro directamente
        cobrar()
    }

    /** Callback ejecutado cuando el usuario acepta la advertencia en el modal */
    function confirmarCobroConAdvertencia() {
        setModalAdvertencia({ visible: false, nombres: "" })
        cobrar()
    }

    /** Callback para cancelar desde el modal */
    function cancelarAdvertencia() {
        setModalAdvertencia({ visible: false, nombres: "" })
    }

    // Cerrar los modales con la tecla Escape
    useEffect(() => {
        function manejarEscape(e: KeyboardEvent) {
            if (e.key === "Escape" && modalAdvertencia.visible) {
                cancelarAdvertencia()
            }
            if (e.key === "Escape" && modalVariacion.visible) {
                setModalVariacion({ visible: false, prod: null })
            }
        }
        document.addEventListener("keydown", manejarEscape)
        return () => document.removeEventListener("keydown", manejarEscape)
    }, [modalAdvertencia.visible, modalVariacion.visible])

    /** Único lugar que limpia el ticket y avisa el éxito, tanto en cobro
     *  normal como en cobro con terminal física. */
    async function aplicarCobroExitoso(res: RespuestaCobro) {
        const cambioTxt = res.cambio && res.cambio > 0 ? ` · Cambio: ${fmtMoneda(res.cambio)}` : ""
        const mesaTxt = res.mesa_nombre ? ` · Mesa ${res.mesa_nombre} liberada` : ""
        const ptasTxt: string[] = []
        if (res.puntos_canjeados && res.puntos_canjeados > 0) ptasTxt.push(`canje ${res.puntos_canjeados} pts`)
        if (res.puntos_ganados && res.puntos_ganados > 0 && res.cliente_nombre) ptasTxt.push(`+${res.puntos_ganados} pts para ${res.cliente_nombre}`)
        const puntosTxt = ptasTxt.length > 0 ? ` · ${ptasTxt.join(" · ")}` : ""
        mostrarMsg(true, `Venta registrada — ${fmtMoneda(res.total_cobrado)}${cambioTxt}${mesaTxt}${puntosTxt}`)

        // Recibo del cliente: por ahora NO se abre el diálogo de impresión
        // del navegador en el teléfono de la mesera. Cuando exista la cola
        // de impresión, el backend encolará el recibo para la impresora
        // principal (dispositivo de caja configurado).

        setCarrito([]); setPrecios({}); setCarritoAbierto(false);
        setPanelCobro(false); setPropina("0.00"); setMontoRecibido(""); setTerminalId("")
        setSubtotalAlAbrir(0); setPreciosCobroOriginales({})
        setPagosMixtos([
            { metodo: "efectivo", monto: "", terminal_id: "" },
            { metodo: "tarjeta_credito", monto: "", terminal_id: "" },
        ])
        setPagoTerminal(null)
        limpiarClientePos()
        if (claveCarrito) localStorage.removeItem(claveCarrito)
        if (clavePrecios) localStorage.removeItem(clavePrecios)
        // El cobro de mesa terminó bien: el backend ya liberó la mesa
        setMesaCobrando(null); if (claveMesa) localStorage.removeItem(claveMesa)
        // Refrescar inventario + lotes + ventas/órdenes (ticket nuevo en Estadísticas)
        await recargar()
    }

    /** Valida carrito/puntos antes de cobrar; devuelve mensaje de error o null. */
    function validarAntesDeCobrar(): string | null {
        if (carrito.length === 0) return "El carrito está vacío"
        // Un línea mixta con terminal integrada no puede registrarse sin
        // mandarla a la terminal; el mixto con terminal aún no se soporta.
        if (metodoPago === "mixto") {
            const integradaEnMixto = pagosMixtos.some(l =>
                (l.metodo === "tarjeta_debito" || l.metodo === "tarjeta_credito") &&
                aNumero(l.monto) > 0 && esTerminalIntegrada(l.terminal_id)
            )
            if (integradaEnMixto) {
                return "El pago mixto con una terminal conectada todavía no está disponible. Elige tarjeta o efectivo."
            }
        }
        if (clientePos && ajusteNum !== 0 && !conceptoAjuste.trim()) {
            return "Indica el motivo del ajuste de puntos"
        }
        if (clientePos && ajusteNum !== 0 && (clientePos.saldo + puntosGanadosEstimados - puntosCanjeNum + ajusteNum) < 0) {
            return `No puedes quitar puntos de más: el saldo de ${clientePos.nombre} quedaría negativo`
        }
        return null
    }

    async function cobrar() {
        if (carrito.length === 0) return
        const errorValidacion = validarAntesDeCobrar()
        if (errorValidacion) {
            mostrarMsg(false, errorValidacion)
            return
        }
        const pago = construirPago()
        if (pago === null) return

        // Con terminal conectada a Mercado Pago, la venta NO se registra aquí:
        // primero se manda el monto a la terminal y solo se registra cuando
        // aprueba (ver cobrarEnTerminal + polling/finalización).
        if (debeCobrarEnTerminal) {
            if (valorCanje > 0) {
                mostrarMsg(false, "El cobro en terminal no admite canje de puntos todavía. Quita los puntos o elige una terminal manual.")
                return
            }
            await cobrarEnTerminal(pago)
            return
        }

        setCobrando(true)
        try {
            // Se limpia el id_lote vacío/indefinido antes de enviar.
            const itemsParaCobro = carrito.map(i => ({
                ...i,
                id_lote: i.id_lote || undefined
            }))
            const res = await api.cobrarCarrito(
                itemsParaCobro, pago, mesaCobrando,
                clientePos ? {
                    cliente_id: clientePos.id,
                    puntos_usados: puntosCanjeNum,
                    ...(ajusteNum !== 0 ? { ajuste_puntos: ajusteNum, ajuste_concepto: conceptoAjuste.trim() } : {}),
                } : null
            )
            await aplicarCobroExitoso(res)
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`)
        } finally { setCobrando(false) }
    }

    /** Manda el monto a la terminal física y deja abierto el modal de espera. */
    async function cobrarEnTerminal(pago: { metodo: string; propina: number; terminal_id?: string }) {
        setCobrando(true)
        try {
            const itemsParaCobro = carrito.map(i => ({
                ...i,
                id_lote: i.id_lote || undefined,
            }))
            const res = await api.crearPagoTerminal({
                items: itemsParaCobro,
                pago: {
                    metodo: pago.metodo,
                    propina: Number(pago.propina || 0),
                    terminal_id: terminalId,
                },
                mesa_id: mesaCobrando,
                cliente_id: clientePos?.id ?? null,
                puntos_usados: 0,
                ajuste_puntos: ajusteNum,
                ajuste_concepto: ajusteNum !== 0 ? conceptoAjuste.trim() : null,
            })
            setPagoTerminal({
                id: res.pago.id,
                monto: res.pago.monto,
                terminalNombre: terminalSeleccionada?.nombre || "terminal",
                estado: res.pago.estado,
                mensaje: res.pago.mensaje,
                error: null,
            })
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "No se pudo iniciar el cobro en la terminal"}`)
            setCobrando(false)
        }
    }

    /** Finaliza la venta cuando el proveedor ya aprobó el pago. Idempotente. */
    async function finalizarPagoTerminal(id: string) {
        if (finalizandoPagoRef.current === id) return
        finalizandoPagoRef.current = id
        setPagoTerminal(prev => prev && prev.id === id ? { ...prev, estado: "finalizando", error: null } : prev)
        try {
            const res = await api.finalizarPagoTerminal(id)
            finalizandoPagoRef.current = null
            await aplicarCobroExitoso(res)
            setCobrando(false)
        } catch (e: unknown) {
            finalizandoPagoRef.current = null
            const msg = e instanceof Error ? e.message : "No se pudo registrar la venta"
            setPagoTerminal(prev => prev && prev.id === id ? { ...prev, estado: "aprobado", error: msg } : prev)
            setCobrando(false)
        }
    }

    async function cancelarPagoTerminalEnCurso() {
        const actual = pagoTerminal
        if (!actual || actual.cancelando) return
        setPagoTerminal(prev => prev && prev.id === actual.id ? { ...prev, cancelando: true, error: null } : prev)
        try {
            const res = await api.cancelarPagoTerminal(actual.id)
            const p = res.pago
            setPagoTerminal(prev => prev && prev.id === actual.id
                ? { ...prev, estado: p.estado, mensaje: p.mensaje, cancelando: false, error: null }
                : prev)
            if (["rechazado", "cancelado", "expirado", "error"].includes(p.estado)) setCobrando(false)
        } catch (e: unknown) {
            setPagoTerminal(prev => prev && prev.id === actual.id
                ? {
                    ...prev,
                    cancelando: false,
                    error: e instanceof Error ? e.message : "No se pudo cancelar el cobro",
                }
                : prev)
        }
    }

    function reintentarFinalizarPagoTerminal() {
        if (!pagoTerminal) return
        setPagoTerminal(prev => prev ? { ...prev, error: null } : prev)
        void finalizarPagoTerminal(pagoTerminal.id)
    }

    function cerrarModalPagoTerminal() {
        if (!pagoTerminal) return
        // Un pago aprobado (aunque el registro haya fallado) no se puede
        // cerrar y reintentar desde cero: el cliente ya pagó y sería un doble
        // cargo. Solo se cierra cuando el cobro terminó sin pago.
        if (["aprobado", "finalizando"].includes(pagoTerminal.estado)) return
        setPagoTerminal(null)
        setCobrando(false)
    }

    // Polling del estado del pago mientras la terminal espera al cliente.
    useEffect(() => {
        const actual = pagoTerminal
        if (!actual) return
        if (!["enviando", "pendiente", "cancelando", "revisar"].includes(actual.estado)) return
        let cancelado = false
        let timer: ReturnType<typeof setTimeout> | null = null
        const id = actual.id
        async function tick() {
            try {
                const res = await api.consultarPagoTerminal(id)
                if (cancelado) return
                const p = res.pago
                setPagoTerminal(prev => prev && prev.id === id
                    ? { ...prev, estado: p.estado, mensaje: p.mensaje, error: null }
                    : prev)
                if (["rechazado", "cancelado", "expirado", "error"].includes(p.estado)) {
                    setCobrando(false)
                    return
                }
            } catch {
                // Error transitorio de red: se reintenta en el siguiente tick.
            }
            if (!cancelado) timer = setTimeout(tick, 2000)
        }
        timer = setTimeout(tick, 1500)
        return () => {
            cancelado = true
            if (timer) clearTimeout(timer)
        }
    }, [pagoTerminal?.id, pagoTerminal?.estado]) // eslint-disable-line react-hooks/exhaustive-deps

    // En cuanto el pago queda aprobado, registra la venta (una sola vez).
    useEffect(() => {
        if (!pagoTerminal) return
        if (pagoTerminal.estado !== "aprobado" || pagoTerminal.error) return
        if (finalizandoPagoRef.current === pagoTerminal.id) return
        void finalizarPagoTerminal(pagoTerminal.id)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pagoTerminal?.id, pagoTerminal?.estado, pagoTerminal?.error])

    function nombreLote(lote: Lote): string {
        const fecha = fmtFecha(lote.fecha_entrada, tenant?.zona_horaria)
        // Si el lote tiene etiqueta de presentación (20cm, Premium...), es lo más útil para distinguirlo
        const etiqueta = lote.etiqueta?.trim()
        if (etiqueta) {
            return `${etiqueta} — ${fmtMoneda(lote.costo)} — ${lote.stock_lote}uds`
        }
        return `${fecha} — ${fmtMoneda(lote.costo)} — ${lote.stock_lote}uds`
    }

    function lotePorId(id: string): Lote | undefined {
        return lotes.find(l => l.id_lote === id)
    }

    return {
        // Estado
        carrito,
        precios,
        cobrando,
        modoDescuento,
        modalAdvertencia,
        modalVariacion,
        setModalVariacion,
        // Cobro de mesa (Fase 2)
        mesaCobrando,
        iniciarCobroMesa,
        cancelarCobroMesa,
        // Panel de cobro (Fase A)
        panelCobro,
        togglePanelCobro,
        metodoPago,
        setMetodoPago,
        propina,
        setPropina,
        montoRecibido,
        setMontoRecibido,
        pagosMixtos,
        setLineaMixta,
        agregarLineaMixta,
        quitarLineaMixta,
        terminalId,
        setTerminalId,
        terminalSeleccionada,
        terminalSeleccionadaEsIntegrada,
        debeCobrarEnTerminal,
        comisionEstimada,
        // Cobro en terminal física (Mercado Pago Point)
        pagoTerminal,
        cancelarPagoTerminalEnCurso,
        reintentarFinalizarPagoTerminal,
        cerrarModalPagoTerminal,
        subtotalAlAbrir,
        aplicarSubtotal,
        totalAPagar,
        cambio,
        sumaMixta,
        faltanteMixto,
        // ── Cliente + puntos (Fase B del sistema de puntos) ──
        clientesActivos,
        puntosActivos,
        valorPunto,
        clientePos,
        modalCliente,
        setOpenModalCliente: setModalCliente,
        abrirModalCliente,
        seleccionarClientePos,
        quitarClientePos,
        cambiarPuntosCanje,
        puntosCanjeNum,
        valorCanje,
        topeCanje,
        puntosGanadosEstimados,
        saldoTrasCobro,
        ajusteNum,
        cambiarAjustePuntos,
        conceptoAjuste,
        setConceptoAjuste,
        totalAPagarDinero,
        // Handlers del carrito
        manejarToggleDescuento,
        agregarAlCarrito,
        agregarDirecto,
        agregarConVariacion,
        agregarVentaLibre,
        cambiarVariacionCarrito,
        cambiarLoteCarrito,
        cambiarCantidad,
        pasoCantidad,
        cambiarPrecio,
        cambiarTotal,
        quitarDelCarrito,
        vaciarCarrito,
        // Cobro
        cobrarConAdvertencia,
        confirmarCobroConAdvertencia,
        cancelarAdvertencia,
        cobrar,
        // Helpers
        keyCarrito,
        lotesParaProducto,
        nombreLote,
        lotePorId,
        // Derivados
        totalCarrito,
        totalItems,
    }
}
