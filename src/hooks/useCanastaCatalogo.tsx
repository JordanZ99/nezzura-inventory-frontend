"use client"
// ==============================================================================
// src/hooks/useCanastaCatalogo.tsx
// Canasta de compras del catálogo público (migración 083, fases 1-2 del
// flujo "pedidos"): cualquier visitante puede guardar productos favoritos
// y pedirlos por WhatsApp o Instagram.
//
// Persistencia: localStorage con clave `catalogo_canasta:{slug}` — aislada
// POR CATÁLOGO (cada slug pertenece a un tenant), para que llenar la canasta
// en un negocio nunca contamine la de otro. Sobrevive al cierre de la
// pestaña. Los items guardan SNAPSHOT (nombre, variación, precio al agregar)
// para que un cambio posterior de precio o stock no rompa la canasta guardada.
//
// El checkout NO descuenta inventario ni crea registros: solo redacta el
// mensaje del pedido y dirige al chat elegido por el tenant
// (canasta_destino: 'whatsapp' | 'instagram').
// ==============================================================================

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"

export interface ItemCanasta {
    producto: string
    /** Nombre de la variación elegida (los precios viven en producto_variaciones) */
    variacion?: string
    /** Precio unitario al momento de agregar (snapshot) */
    precio: number
    cantidad: number
    imagen?: string
    sufijo_precio?: string
}

interface CanastaApi {
    /** false = el tenant no activó la canasta: los componentes no dibujan botones */
    habilitada: boolean
    items: ItemCanasta[]
    abierta: boolean
    setAbierta: (v: boolean) => void
    agregar: (item: Omit<ItemCanasta, "cantidad">, cantidad?: number) => void
    cambiarCantidad: (clave: string, cantidad: number) => void
    /** Cambia la variación de una línea (ej. de "Sencilla" a "Doble"): si ya
     *  existe una línea con esa variación, se FUSIONA sumando cantidades. */
    cambiarVariacion: (clave: string, nueva: { nombre: string; precio: number }) => void
    quitar: (clave: string) => void
    vaciar: () => void
    totalItems: number
    totalPrecio: number
}

const CanastaContext = createContext<CanastaApi | null>(null)

/** Clave única de una línea: producto + variación (mismo criterio que el POS:
 * permite tener varias presentaciones del mismo producto como líneas distintas). */
function claveItem(item: Pick<ItemCanasta, "producto" | "variacion">): string {
    return item.variacion ? `${item.producto}::${item.variacion}` : item.producto
}

interface ProviderProps {
    slug: string
    habilitada: boolean
    children: ReactNode
}

export function CanastaCatalogoProvider({ slug, habilitada, children }: ProviderProps) {
    const [items, setItems] = useState<ItemCanasta[]>([])
    const [abierta, setAbierta] = useState(false)
    // Solo se persiste DESPUÉS de cargar lo guardado: sin este flag, el efecto
    // de persistencia correría en el montaje con el estado vacío y borraría
    // la canasta guardada antes de leerla.
    const [cargada, setCargada] = useState(false)

    const clave = `catalogo_canasta:${slug}`

    // Cargar la canasta guardada de ESTE catálogo (el slug llega como prop del
    // servidor, así que la clave es estable; se carga en efecto para no romper SSR).
    useEffect(() => {
        try {
            const guardada = localStorage.getItem(clave)
            setItems(guardada ? JSON.parse(guardada) : [])
        } catch {
            // JSON corrupto o localStorage deshabilitado: canasta vacía, nada más
            setItems([])
        } finally {
            setCargada(true)
        }
    }, [clave])

    // Persistir en cada cambio (sobrevive al cierre de la página)
    useEffect(() => {
        if (!cargada) return
        try { localStorage.setItem(clave, JSON.stringify(items)) } catch { /* lleno/deshabilitado: la canasta vive solo en memoria */ }
    }, [items, clave, cargada])

    const agregar = useCallback((item: Omit<ItemCanasta, "cantidad">, cantidad = 1) => {
        setItems(prev => {
            const claveNueva = claveItem(item)
            const idx = prev.findIndex(i => claveItem(i) === claveNueva)
            if (idx >= 0) {
                const nuevo = [...prev]
                nuevo[idx] = { ...nuevo[idx], cantidad: nuevo[idx].cantidad + cantidad }
                return nuevo
            }
            return [...prev, { ...item, cantidad }]
        })
    }, [])

    const cambiarCantidad = useCallback((clave: string, cantidad: number) => {
        setItems(prev => cantidad <= 0
            ? prev.filter(i => claveItem(i) !== clave)
            : prev.map(i => claveItem(i) === clave ? { ...i, cantidad } : i)
        )
    }, [])

    // Cambiar la variación de una línea desde el drawer (misma mecánica que
    // cambiarVariacionCarrito del POS): si la variación destino ya tiene su
    // propia línea, se FUSIONA sumando cantidades; si no, se renombra la línea.
    const cambiarVariacion = useCallback((clave: string, nueva: { nombre: string; precio: number }) => {
        setItems(prev => {
            const item = prev.find(i => claveItem(i) === clave)
            if (!item) return prev
            const claveNueva = claveItem({ producto: item.producto, variacion: nueva.nombre })
            if (claveNueva === clave) return prev
            const destino = prev.find(i => claveItem(i) === claveNueva)
            if (destino) {
                return prev
                    .filter(i => claveItem(i) !== clave)
                    .map(i => claveItem(i) === claveNueva
                        ? { ...i, cantidad: i.cantidad + item.cantidad, precio: nueva.precio }
                        : i
                    )
            }
            return prev.map(i => claveItem(i) === clave
                ? { ...i, variacion: nueva.nombre, precio: nueva.precio }
                : i
            )
        })
    }, [])

    const quitar = useCallback((clave: string) => {
        setItems(prev => prev.filter(i => claveItem(i) !== clave))
    }, [])

    const vaciar = useCallback(() => setItems([]), [])

    const totalItems = useMemo(() => items.reduce((acc, i) => acc + i.cantidad, 0), [items])
    const totalPrecio = useMemo(() => items.reduce((acc, i) => acc + i.cantidad * i.precio, 0), [items])

    const api: CanastaApi = {
        habilitada,
        items,
        abierta,
        setAbierta,
        agregar,
        cambiarCantidad,
        cambiarVariacion,
        quitar,
        vaciar,
        totalItems,
        totalPrecio,
    }

    return <CanastaContext.Provider value={api}>{children}</CanastaContext.Provider>
}

/** Acceso a la canasta desde cards, modal y drawer. Fuera del provider devuelve
 *  una canasta deshabilitada (y NO lanza): el catálogo debe renderizar siempre,
 *  con o sin canasta. */
export function useCanasta(): CanastaApi {
    const ctx = useContext(CanastaContext)
    return ctx || {
        habilitada: false,
        items: [],
        abierta: false,
        setAbierta: () => {},
        agregar: () => {},
        cambiarCantidad: () => {},
        cambiarVariacion: () => {},
        quitar: () => {},
        vaciar: () => {},
        totalItems: 0,
        totalPrecio: 0,
    }
}

export { claveItem }
