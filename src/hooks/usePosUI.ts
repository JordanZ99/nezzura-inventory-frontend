// ==============================================================================
// src/hooks/usePosUI.ts
// Estado de interfaz del Punto de Venta: búsqueda, categoría seleccionada,
// ordenamiento, apertura del drawer móvil y los derivados categorias /
// productosFiltrados (búsqueda + categoría + switch de 6 ordenamientos).
// Recibe productos desde usePosDatos vía props.
// ==============================================================================

import { useState } from "react"
import type { Producto } from "@/lib/api"
import { categoriasUnicas, compararProductos, filtrarProductos } from "@/lib/ordenamiento"

interface Args {
    productos: Producto[]
}

export function usePosUI({ productos }: Args) {
    const [busqueda, setBusqueda] = useState("")
    const [categoriaSeleccionada, setCategoriaSeleccionada] = useState<string>("Todas")
    // Estado para el tipo de ordenamiento de los productos
    const [ordenamiento, setOrdenamiento] = useState<string>("alfabetico")
    const [carritoAbierto, setCarritoAbierto] = useState(false)

    const categorias = categoriasUnicas(productos)

    // Filtrado (búsqueda + categoría) y ordenamiento compartidos con Inventario
    // y Estadísticas (src/lib/ordenamiento.ts). En el POS la búsqueda SÍ cubre
    // código interno y código de barras (el placeholder lo promete y en caja es
    // la forma más rápida de agregar un producto).
    const productosFiltrados = filtrarProductos(productos, busqueda, categoriaSeleccionada, true)
        .sort((a, b) => compararProductos(a, b, ordenamiento))

    // Conteo por categoría para las pills del POS: respeta la búsqueda actual
    // pero no la categoría seleccionada, para que el número de cada pill no
    // cambie al cambiar de filtro y el cajero pueda comparar de un vistazo.
    const productosPorBusqueda = filtrarProductos(productos, busqueda, "Todas", true)
    const conteosCategoria: Record<string, number> = { Todas: productosPorBusqueda.length }
    for (const cat of categorias) {
        if (cat === "Todas") continue
        conteosCategoria[cat] = productosPorBusqueda.filter(p => (p.categoria || ["General"]).includes(cat)).length
    }

    return {
        busqueda,
        setBusqueda,
        categoriaSeleccionada,
        setCategoriaSeleccionada,
        ordenamiento,
        setOrdenamiento,
        carritoAbierto,
        setCarritoAbierto,
        categorias,
        conteosCategoria,
        productosFiltrados,
    }
}
