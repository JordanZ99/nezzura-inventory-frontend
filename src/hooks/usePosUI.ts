// ==============================================================================
// src/hooks/usePosUI.ts
// Estado de interfaz del Punto de Venta: búsqueda, categoría seleccionada,
// ordenamiento, apertura del drawer móvil y los derivados categorias /
// productosFiltrados (búsqueda + categoría + switch de 6 ordenamientos).
// Recibe productos desde usePosDatos vía props.
// ==============================================================================

import { useState } from "react"
import type { Producto } from "@/lib/api"
import { categoriasUnicas, compararProductos, esProductoIngrediente, filtrarProductos, ordenarCategoriasPos } from "@/lib/ordenamiento"

interface Args {
    productos: Producto[]
}

export function usePosUI({ productos }: Args) {
    const [busqueda, setBusqueda] = useState("")
    const [categoriaSeleccionada, setCategoriaSeleccionada] = useState<string>("Todas")
    // Por defecto el POS/Mesas respeta el mismo orden que el menú público
    // (secciones → subsecciones → orden manual/alfabético).
    const [ordenamiento, setOrdenamiento] = useState<string>("menu")
    const [carritoAbierto, setCarritoAbierto] = useState(false)

    const categorias = ordenarCategoriasPos(categoriasUnicas(productos), productos)

    // Filtrado (búsqueda + categoría) y ordenamiento compartidos con Inventario
    // y Estadísticas (src/lib/ordenamiento.ts). En el POS la búsqueda SÍ cubre
    // código interno y código de barras (el placeholder lo promete y en caja es
    // la forma más rápida de agregar un producto).
    const productosOrdenados = filtrarProductos(productos, busqueda, categoriaSeleccionada, true)
        .sort((a, b) => compararProductos(a, b, ordenamiento))
    // En "Todas" (o al buscar) los insumos van al final: primero los platillos
    // vendibles y luego los ingredientes, conservando el orden elegido en cada
    // grupo. Con una categoría de insumos seleccionada no cambia nada.
    const productosFiltrados = [
        ...productosOrdenados.filter(p => !esProductoIngrediente(p)),
        ...productosOrdenados.filter(esProductoIngrediente),
    ]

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
        productosFiltrados,
    }
}
