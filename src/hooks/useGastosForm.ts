// ==============================================================================
// src/hooks/useGastosForm.ts
// Dominio "Form + Categorías" de Gastos: formulario de registro, edición de
// movimientos y CRUD completo de categorías. Viven juntos porque comparten
// estado: renombrar/eliminar una categoría actualiza form.categoria y
// editCategoria en vivo. También posee los estados de confirmación de los
// modales (eliminar/descartar gasto y eliminar categoría) junto a las acciones
// que los consumen. Recibe recargar() por props (desde useGastosDatos) para
// refrescar tras cada acción — flujo unidireccional, cero dependencias
// circulares. Usa el toast global.
// ==============================================================================

import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useTenant } from "@/contexts/TenantContext"
import { api, type Gasto } from "@/lib/api"
import { fmtMoneda } from "@/lib/formato"
import { useToast } from "@/components/ui/Toast"
import { hoyNegocio } from "@/lib/fechas"
import { inventarioQueryKeys, obtenerCategoriasGasto } from "@/lib/inventarioQueries"

export interface FormGasto {
    fecha: string
    categoria: string
    descripcion: string
    monto: string
    /** Estado inicial: "pagado" sale de caja; "pendiente" queda por confirmar. */
    estado: "pagado" | "pendiente"
}

export function useGastosForm(recargar: () => Promise<void>) {
    const { mostrarMsg } = useToast()
    const { tenant } = useTenant()
    const queryClient = useQueryClient()
    const tenantId = tenant?.tenant_id
    const [form, setForm] = useState<FormGasto>({
        // Fecha por default = "hoy" contable del negocio en SU zona horaria.
        // NO usar toISOString().substring(0,10): devuelve la fecha UTC y
        // desplaza un día entre 19:00 y 23:59 locales (UTC-5).
        fecha: hoyNegocio(tenant?.zona_horaria),
        categoria: "Otros",
        descripcion: "",
        monto: "",
        estado: "pagado"
    })
    const [editandoId, setEditandoId] = useState<number | null>(null)
    const [editMonto, setEditMonto] = useState("")
    const [editCategoria, setEditCategoria] = useState("Otros")
    const [editDescripcion, setEditDescripcion] = useState("")

    // ── Estados para modales de confirmación ──
    const [confirmEliminarGastoId, setConfirmEliminarGastoId] = useState<number | null>(null)
    const [confirmDescartarGastoId, setConfirmDescartarGastoId] = useState<number | null>(null)

    // ── Estado para categorías de gasto editables ──
    const categoriasQuery = useQuery({
        queryKey: tenantId ? inventarioQueryKeys.categoriasGasto(tenantId) : ["categorias-gasto", "sin-tenant"],
        queryFn: obtenerCategoriasGasto,
        enabled: Boolean(tenantId),
        staleTime: 5 * 60 * 1000,
    })
    const categoriasGasto = categoriasQuery.data?.map(c => c.nombre) ?? ["Otros"]
    const cargandoCats = categoriasQuery.isPending || categoriasQuery.isFetching
    const [nuevaCatNombre, setNuevaCatNombre] = useState("")
    const [catEditandoNombre, setCatEditandoNombre] = useState<string | null>(null)
    const [catEditandoVal, setCatEditandoVal] = useState("")
    const [guardandoCat, setGuardandoCat] = useState(false)
    const [confirmEliminarCatGasto, setConfirmEliminarCatGasto] = useState<string | null>(null)

    /**
     * Carga la lista de categorías de gasto desde la API.
     * Si el tenant no tiene categorías (primer inicio), siembra las categorías
     * por defecto para que el usuario no vea una lista vacía.
     */
    async function cargarCategoriasGasto() {
        if (!tenantId) return
        await queryClient.invalidateQueries({
            queryKey: inventarioQueryKeys.categoriasGasto(tenantId),
            refetchType: "active",
        })
    }

    async function guardarNuevaCategoriaGasto() {
        const nombre = nuevaCatNombre.trim()
        if (!nombre || guardandoCat) return
        setGuardandoCat(true)
        try {
            await api.crearCategoriaGasto(nombre)
            setNuevaCatNombre("")
            await cargarCategoriasGasto()
            mostrarMsg(true, `Categoría "${nombre}" creada`)
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error al crear categoría"}`)
        } finally {
            setGuardandoCat(false)
        }
    }

    function iniciarEditarCategoriaGasto(nombre: string) {
        setCatEditandoNombre(nombre)
        setCatEditandoVal(nombre)
    }

    async function guardarEditarCategoriaGasto(viejoNombre: string) {
        const nuevo = catEditandoVal.trim()
        if (!nuevo || nuevo === viejoNombre || guardandoCat) {
            cancelarEditarCategoriaGasto()
            return
        }
        setGuardandoCat(true)
        try {
            await api.editarCategoriaGasto(viejoNombre, nuevo)
            cancelarEditarCategoriaGasto()
            await cargarCategoriasGasto()
            // Actualizar también el form y edit si estaban usando el nombre viejo
            if (form.categoria === viejoNombre) setForm(f => ({ ...f, categoria: nuevo }))
            if (editCategoria === viejoNombre) setEditCategoria(nuevo)
            mostrarMsg(true, `Categoría renombrada a "${nuevo}"`)
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error al renombrar"}`)
        } finally {
            setGuardandoCat(false)
        }
    }

    function cancelarEditarCategoriaGasto() {
        setCatEditandoNombre(null)
        setCatEditandoVal("")
    }

    async function confirmarEliminarCategoriaGasto() {
        const nombre = confirmEliminarCatGasto
        if (!nombre) return
        setConfirmEliminarCatGasto(null)
        try {
            await api.eliminarCategoriaGasto(nombre)
            await cargarCategoriasGasto()
            // Si el form o edit usaban esta categoría, reasignar a Otros
            if (form.categoria === nombre) setForm(f => ({ ...f, categoria: "Otros" }))
            if (editCategoria === nombre) setEditCategoria("Otros")
            mostrarMsg(true, `Categoría "${nombre}" eliminada`)
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error al eliminar categoría"}`)
        }
    }

    /** Registra el gasto del formulario. Devuelve true si se guardó (el diálogo decide si cerrar). */
    async function agregar(): Promise<boolean> {
        const monto = parseFloat(form.monto.replace(",", "."))
        const descripcion = form.descripcion.trim()
        if (!descripcion || isNaN(monto) || monto <= 0 || !form.fecha) return false
        try {
            await api.crearGasto({
                fecha: form.fecha + "T12:00:00.000Z",
                categoria: form.categoria,
                descripcion,
                monto,
                estado: form.estado
            })
            mostrarMsg(true, `Gasto registrado: ${fmtMoneda(monto)}`)
            setForm(f => ({ ...f, descripcion: "", monto: "", estado: "pagado" }))
            await recargar()
            return true
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`)
            return false
        }
    }

    async function eliminar(id: number) {
        setConfirmEliminarGastoId(null)
        try {
            await api.eliminarGasto(id)
            mostrarMsg(true, "Gasto eliminado")
            recargar()
        } catch (e: unknown) { mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`) }
    }

    async function confirmar(id: number) {
        try {
            await api.confirmarGasto(id)
            mostrarMsg(true, "Gasto confirmado como pagado")
            recargar()
        } catch (e: unknown) { mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`) }
    }

    async function descartar(id: number) {
        setConfirmDescartarGastoId(null)
        try {
            await api.descartarGasto(id)
            mostrarMsg(true, "Gasto descartado")
            recargar()
        } catch (e: unknown) { mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`) }
    }

    function iniciarEdicion(g: Gasto) {
        setEditandoId(g.id)
        setEditMonto(g.monto.toString())
        setEditCategoria(g.categoria)
        setEditDescripcion(g.descripcion)
    }

    function cancelarEdicion() {
        setEditandoId(null)
        setEditMonto("")
        setEditCategoria("Otros")
        setEditDescripcion("")
    }

    async function guardarEdicion(id: number) {
        const monto = parseFloat(editMonto)
        if (isNaN(monto) || monto <= 0) return
        try {
            await api.actualizarGasto(id, { monto, categoria: editCategoria, descripcion: editDescripcion })
            mostrarMsg(true, "Gasto actualizado")
            cancelarEdicion()
            recargar()
        } catch (e: unknown) { mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`) }
    }

    return {
        form,
        setForm,
        editandoId,
        setEditandoId,
        editMonto,
        setEditMonto,
        editCategoria,
        setEditCategoria,
        editDescripcion,
        setEditDescripcion,
        confirmEliminarGastoId,
        setConfirmEliminarGastoId,
        confirmDescartarGastoId,
        setConfirmDescartarGastoId,
        categoriasGasto,
        cargandoCats,
        nuevaCatNombre,
        setNuevaCatNombre,
        catEditandoNombre,
        setCatEditandoNombre,
        catEditandoVal,
        setCatEditandoVal,
        guardandoCat,
        confirmEliminarCatGasto,
        setConfirmEliminarCatGasto,
        guardarNuevaCategoriaGasto,
        iniciarEditarCategoriaGasto,
        guardarEditarCategoriaGasto,
        cancelarEditarCategoriaGasto,
        confirmarEliminarCategoriaGasto,
        agregar,
        eliminar,
        confirmar,
        descartar,
        iniciarEdicion,
        cancelarEdicion,
        guardarEdicion,
    }
}
