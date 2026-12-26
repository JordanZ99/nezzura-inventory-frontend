// ==============================================================================
// src/hooks/useMesas.ts
// Dominio "Mesas" del POS restaurante (Fase 2): parrilla con órdenes abiertas,
// CRUD de mesas, agregar/quitar renglones, pedir cuenta, cancelar orden y
// preparación del cobro (convierte los renglones abiertos en carrito vía
// posCarrito.iniciarCobroMesa — el cobro real lo maneja el flujo existente).
//
// ── Por qué optimista y con cola ──
// Cada tap en el menú de una mesa debe verse al instante: el renglón entra a
// la caché de la query antes de que responda el servidor. Las escrituras se
// ejecutan en cola (POST/DELETE) y al vaciarse la cola se hace UN refetch que
// reemplaza los renglones temporales (id "tmp-…") por los reales. Si una
// operación falla se revierte solo esa operación. Quitar un renglón ya no
// manda un segundo DELETE (la fila desaparece del estado al primer tap); si
// otra tablet lo borró antes, el 400 "Renglón no encontrado" se trata como
// éxito.
// ==============================================================================

import { useMemo, useRef, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { api, type Mesa, type ItemCarrito, type ItemMesa } from "@/lib/api"
import { useTenant } from "@/contexts/TenantContext"
import { useEmpleado } from "@/contexts/EmpleadoContext"
import { useToast } from "@/components/ui/Toast"

interface NuevoItemMesa {
    producto: string
    cantidad: number
    precio_unitario: number
    descripcion?: string
    variacion?: string
    costo?: number
    categoria?: string
    notas?: string
}

/** Recalcula agregados y estado de una mesa tras un cambio optimista. */
function normalizarMesa(m: Mesa): Mesa {
    const items = m.items ?? []
    const total = Math.round(items.reduce((a, it) => a + Number(it.cantidad) * Number(it.precio_unitario), 0) * 100) / 100
    if (items.length === 0) {
        // Sin renglones la orden nunca existió: la mesa vuelve a estar libre.
        return { ...m, items, num_items: 0, total: 0, estado: "Libre", abierta_en: null, mesero_nombre: null }
    }
    return {
        ...m,
        items,
        num_items: items.length,
        total,
        // Agregar a una mesa libre (o a una en Cuenta que la UI ya bloquea)
        // la deja ocupada; el resto de estados se conserva.
        estado: m.estado === "Libre" ? "Ocupada" : m.estado,
    }
}

const esTemporal = (id: string) => id.startsWith("tmp-")

export function useMesas() {
    const { tenant } = useTenant()
    const { empleado } = useEmpleado()
    const { mostrarMsg } = useToast()
    const queryClient = useQueryClient()
    const tenantId = tenant?.tenant_id

    const mesasKey = useMemo(() => ["mesas", tenantId ?? "sin-tenant"] as const, [tenantId])

    // Cola global de escrituras: garantiza orden (agregar → quitar → agregar)
    // y permite que "Ordenar" / "Cobrar" esperen a que todo esté guardado.
    const colaRef = useRef<Promise<void>>(Promise.resolve())
    const pendientesRef = useRef(0)

    const mesasQuery = useQuery({
        queryKey: mesasKey,
        queryFn: () => api.getMesas(),
        enabled: Boolean(tenantId),
        // Auto-refresco (Fase 3): la parrilla, el panel y la vista de cocina se
        // mantienen sincronizados entre dispositivos (mesero pide en su tablet,
        // la cocina lo ve sin recargar). Pausa cuando la pestaña no está activa
        // y mientras hay escrituras optimistas en vuelo para no pisarlas.
        refetchInterval: () => (pendientesRef.current > 0 ? false : 30_000),
        refetchOnWindowFocus: () => pendientesRef.current === 0,
    })

    const mesas = mesasQuery.data ?? []
    // Mesa abierta en el panel de detalle (null = parrilla)
    const [mesaId, setMesaId] = useState<string | null>(null)
    const mesa = mesas.find(m => m.id === mesaId) ?? null

    function leerMesa(mesaDestino: string): Mesa | null {
        const lista = queryClient.getQueryData<Mesa[]>(mesasKey) ?? []
        return lista.find(m => m.id === mesaDestino) ?? null
    }

    function parchearMesa(mesaDestino: string, transformar: (m: Mesa) => Mesa) {
        queryClient.setQueryData<Mesa[]>(mesasKey, prev =>
            prev ? prev.map(m => (m.id === mesaDestino ? transformar(m) : m)) : prev
        )
    }

    async function recargar() {
        await queryClient.invalidateQueries({ queryKey: mesasKey })
    }

    /**
     * Encola una escritura. Al vaciarse la cola se invalida la query una sola
     * vez: el refetch trae los ids reales y los estados definitivos.
     */
    function encolar(tarea: () => Promise<void>) {
        pendientesRef.current += 1
        const siguiente = colaRef.current
            .catch(() => {})
            .then(tarea)
            .catch(() => {})
            .finally(() => {
                pendientesRef.current = Math.max(0, pendientesRef.current - 1)
                if (pendientesRef.current === 0) {
                    void queryClient.invalidateQueries({ queryKey: mesasKey })
                }
            })
        colaRef.current = siguiente
    }

    /** Espera a que toda la cola de escrituras termine (incluye nuevas altas). */
    async function esperarGuardado(): Promise<void> {
        // Bucle por si el usuario agregó algo mientras esperábamos.
        for (let i = 0; i < 20; i++) {
            const actual = colaRef.current
            await actual.catch(() => {})
            if (colaRef.current === actual) return
        }
    }

    function mesaPorId(id: string): Mesa | null {
        return leerMesa(id)
    }

    async function crear(nombre: string, capacidad: number | null) {
        try {
            await api.crearMesa({ nombre, capacidad })
            mostrarMsg(true, `Mesa "${nombre}" creada`)
            await recargar()
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`)
        }
    }

    async function actualizar(id: string, nombre: string, capacidad: number | null) {
        try {
            await api.actualizarMesa(id, { nombre, capacidad })
            mostrarMsg(true, "Mesa actualizada")
            await recargar()
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`)
        }
    }

    async function eliminar(mesaAEliminar: string) {
        try {
            await api.eliminarMesa(mesaAEliminar)
            mostrarMsg(true, "Mesa eliminada")
            if (mesaId === mesaAEliminar) setMesaId(null)
            await recargar()
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`)
        }
    }

    async function reordenar(ordenNuevo: { id: string; orden: number }[]) {
        try {
            await api.reordenarMesas(ordenNuevo)
            await recargar()
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`)
        }
    }

    async function agregarItems(mesaDestino: string, items: NuevoItemMesa[]) {
        // Si había un refetch en vuelo, se cancela antes de tocar la caché
        // para que su respuesta vieja no pise el renglón optimista.
        await queryClient.cancelQueries({ queryKey: mesasKey })
        const mesaAntes = leerMesa(mesaDestino)
        const ahora = new Date().toISOString()
        const temporales: ItemMesa[] = items.map((it, i) => ({
            id: `tmp-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
            mesa_id: mesaDestino,
            producto: it.producto,
            descripcion: it.descripcion ?? null,
            categoria: it.categoria ?? null,
            variacion: it.variacion ?? null,
            cantidad: it.cantidad,
            precio_unitario: it.precio_unitario,
            costo: it.costo ?? null,
            notas: it.notas ?? null,
            enviado_en: null,
            creado_en: ahora,
        }))
        const idsTemporales = new Set(temporales.map(t => t.id))

        // Optimista: el platillo aparece de inmediato en la cuenta.
        parchearMesa(mesaDestino, m => normalizarMesa({
            ...m,
            items: [...(m.items ?? []), ...temporales],
            estado: m.estado === "Libre" ? "Ocupada" : m.estado,
            abierta_en: m.abierta_en ?? ahora,
            mesero_nombre: m.mesero_nombre || empleado?.nombre || null,
        }))

        encolar(async () => {
            try {
                // Snapshot del mesero que abre la orden (el backend solo lo guarda
                // si la mesa aún no tenía uno; si no hay empleado queda vacío).
                await api.agregarItems(mesaDestino, items, empleado?.nombre)
                // Los temporales siguen visibles hasta que el refetch final de
                // la cola los reemplace por los renglones reales con su id.
            } catch (e: unknown) {
                // Rollback quirúrgico: quita solo los temporales de ESTA alta.
                parchearMesa(mesaDestino, m => {
                    const restantes = (m.items ?? []).filter(it => !idsTemporales.has(it.id))
                    if (restantes.length === 0 && mesaAntes && mesaAntes.estado !== "Libre") {
                        // La mesa ya estaba en Cuenta/Ocupada antes de este alta
                        // fallida: se restaura su estado original.
                        return {
                            ...m,
                            items: [],
                            num_items: 0,
                            total: 0,
                            estado: mesaAntes.estado,
                            abierta_en: mesaAntes.abierta_en ?? null,
                            mesero_nombre: mesaAntes.mesero_nombre ?? null,
                        }
                    }
                    return normalizarMesa({ ...m, items: restantes })
                })
                mostrarMsg(false, e instanceof Error ? e.message : "Error")
            }
        })
    }

    /**
     * Marca en el servidor los renglones pendientes de la mesa como enviados a
     * cocina y devuelve solo esos (los nuevos de este round) para imprimir la
     * comanda. No imprime aquí: imprimir es responsabilidad de la pantalla.
     * Espera a que terminen las escrituras optimistas antes de llamar a la API.
     */
    async function enviarCocina(mesaDestino: string): Promise<ItemMesa[] | null> {
        await esperarGuardado()
        try {
            const r = await api.enviarCocina(mesaDestino)
            await recargar()
            return r.enviados || []
        } catch (e: unknown) {
            mostrarMsg(false, e instanceof Error ? e.message : "Error al enviar a cocina")
            return null
        }
    }

    async function quitarItem(mesaDestino: string, itemId: string) {
        // Un renglón temporal todavía no tiene id en el servidor; su botón se
        // deshabilita en la UI, pero por si acaso se ignora.
        if (esTemporal(itemId)) return
        await queryClient.cancelQueries({ queryKey: mesasKey })
        const mesaAntes = leerMesa(mesaDestino)
        const respaldo = (mesaAntes?.items ?? []).find(it => it.id === itemId) ?? null
        // Ya no está (segundo tap o el refetch ya lo quitó): no se manda otro
        // DELETE, así nunca aparece "Renglón no encontrado" por doble tap.
        if (!respaldo) return

        // Optimista: desaparece al instante del panel y de la cuenta.
        parchearMesa(mesaDestino, m => normalizarMesa({
            ...m,
            items: (m.items ?? []).filter(it => it.id !== itemId),
        }))

        encolar(async () => {
            try {
                await api.quitarItem(mesaDestino, itemId)
            } catch (e: unknown) {
                const mensaje = e instanceof Error ? e.message : "Error"
                // Idempotente: si el servidor ya no lo tenía (otra tablet, o
                // un request previo), el resultado deseado es el mismo.
                if (/no encontrado/i.test(mensaje)) return
                // Error real (red/servidor): devolver el renglón y su estado.
                parchearMesa(mesaDestino, m => {
                    if ((m.items ?? []).some(it => it.id === itemId)) return m
                    const items = [...(m.items ?? []), respaldo].sort(
                        (a, b) => String(a.creado_en).localeCompare(String(b.creado_en)) || a.id.localeCompare(b.id)
                    )
                    return normalizarMesa({
                        ...m,
                        items,
                        estado: mesaAntes && mesaAntes.estado !== "Libre" ? mesaAntes.estado : "Ocupada",
                        abierta_en: m.abierta_en ?? mesaAntes?.abierta_en ?? null,
                        mesero_nombre: m.mesero_nombre ?? mesaAntes?.mesero_nombre ?? null,
                    })
                })
                mostrarMsg(false, mensaje)
            }
        })
    }

    async function editarNotas(mesaDestino: string, itemId: string, notas: string) {
        if (esTemporal(itemId)) return
        await queryClient.cancelQueries({ queryKey: mesasKey })
        const mesaAntes = leerMesa(mesaDestino)
        const itemAntes = (mesaAntes?.items ?? []).find(it => it.id === itemId) ?? null
        if (!itemAntes) return
        const notaLimpia = notas.trim()

        // Optimista: la nota se ve al instante en la cuenta y en la comanda.
        parchearMesa(mesaDestino, m => ({
            ...m,
            items: (m.items ?? []).map(it => (it.id === itemId ? { ...it, notas: notaLimpia || null } : it)),
        }))

        encolar(async () => {
            try {
                // Se manda "" (no null) para poder BORRAR la nota: el backend
                // usa COALESCE y un null conservaría la nota anterior.
                await api.editarItem(mesaDestino, itemId, { notas: notaLimpia })
            } catch (e: unknown) {
                parchearMesa(mesaDestino, m => ({
                    ...m,
                    items: (m.items ?? []).map(it => (it.id === itemId ? { ...it, notas: itemAntes.notas ?? null } : it)),
                }))
                mostrarMsg(false, e instanceof Error ? e.message : "Error al guardar la nota")
            }
        })
    }

    async function pedirCuenta(mesaDestino: string) {
        await esperarGuardado()
        try {
            await api.pedirCuenta(mesaDestino)
            mostrarMsg(true, "Cuenta pedida")
            await recargar()
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`)
        }
    }

    async function regresarAOcupada(mesaDestino: string) {
        await esperarGuardado()
        try {
            await api.regresarAOcupada(mesaDestino)
            await recargar()
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`)
        }
    }

    async function cancelarOrden(mesaDestino: string) {
        await esperarGuardado()
        try {
            const r = await api.cancelarOrden(mesaDestino)
            mostrarMsg(true, `Orden cancelada (${r.cancelados} renglón/ones)`)
            await recargar()
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`)
        }
    }

    /** Convierte la orden abierta en carrito y abre el panel de cobro EXISTENTE. */
    function prepararCobro(mesaACobrar: Mesa): ItemCarrito[] {
        return (mesaACobrar.items || []).map(it => ({
            producto: it.producto,
            cantidad: Number(it.cantidad),
            precio_real: Number(it.precio_unitario),
            ...(it.variacion ? { variacion: it.variacion } : {}),
            ...(it.descripcion ? { descripcion: it.descripcion } : {}),
            ...(it.costo != null ? { costo: Number(it.costo) } : {}),
            ...(it.categoria ? { categoria: it.categoria } : {}),
        }))
    }

    return {
        mesas,
        cargando: mesasQuery.isPending,
        actualizando: mesasQuery.isFetching,
        mesa,
        mesaId,
        setMesaId,
        recargar,
        crear,
        actualizar,
        eliminar,
        reordenar,
        agregarItems,
        quitarItem,
        editarNotas,
        enviarCocina,
        pedirCuenta,
        regresarAOcupada,
        cancelarOrden,
        prepararCobro,
        esperarGuardado,
        mesaPorId,
    }
}
