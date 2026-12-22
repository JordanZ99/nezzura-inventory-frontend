// ==============================================================================
// src/components/estadisticas/TabCRM.tsx
// Tab CRM del panel estadístico — una sola vista:
//  - Cartera de clientes (3 KPIs, buscador, segmentos y tabla/tarjetas).
//  - "Fidelización y valor del cliente" (puntos, canjes, LTV y mejores
//    clientes) vive como tarjeta desplegable debajo, con enlace propio
//    ?tab=crm&sub=fidelizacion. Se eliminaron las sub-pestañas y la vista
//    "Valor LTV" casi vacía: el LTV por cliente ya está en la cartera y en la ficha.
//  - Mantiene queries, mutaciones y estado; la UI vive en componentes de crm/.
//  - La ficha del cliente abre en un panel lateral con navegación anterior/siguiente.
// El saldo de puntos SIEMPRE viene del ledger (puntos_movimientos).
// ==============================================================================

import { useEffect, useMemo, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"
import type {
    Cliente, ClienteCampos, ResumenClientes,
    Etiqueta, TipoInteraccion,
} from "@/types"
import { useTenant } from "@/contexts/TenantContext"
import { useToast } from "@/components/ui/Toast"
import { useEsMovil } from "@/hooks/useEsMovil"
import type { RangoFechas } from "@/lib/api"
import CarteraView from "./crm/CarteraView"
import FidelizacionView from "./crm/FidelizacionView"
import FichaClientePanel from "./crm/FichaClientePanel"
import ModalCliente from "./crm/ModalCliente"
import ModalPuntos from "./crm/ModalPuntos"
import { FORM_VACIO, type FormCliente } from "./crm/tipos"

interface Props {
    rango: RangoFechas
    todo: boolean
}

export default function TabCRM({ rango, todo }: Props) {
    const { tenant } = useTenant()
    const zona = tenant?.zona_horaria
    const tenantId = tenant?.tenant_id
    const { mostrarMsg } = useToast()
    const queryClient = useQueryClient()
    const esMovil = useEsMovil()

    const campos: ClienteCampos = tenant?.cliente_campos ?? {
        email: { activo: true, requerido: true },
        telefono: { activo: true, requerido: true },
        pin: { activo: false, requerido: false },
    }
    const valorPunto = tenant?.puntos_valor_punto ?? 1

    // ── Fidelización plegable: enlace propio ?tab=crm&sub=fidelizacion ──
    // (se acepta también el antiguo ?sub=valor, que era la vista LTV).
    const [fidelidadAbierta, setFidelidadAbierta] = useState(false)
    useEffect(() => {
        const s = new URLSearchParams(window.location.search).get("sub")
        if (s === "fidelizacion" || s === "valor") setFidelidadAbierta(true)
    }, [])

    function alternarFidelidad(abierta: boolean) {
        setFidelidadAbierta(abierta)
        const url = new URL(window.location.href)
        if (abierta) url.searchParams.set("sub", "fidelizacion")
        else url.searchParams.delete("sub")
        window.history.replaceState(null, "", url.toString())
    }

    // ── Búsqueda (debounce) + filtros de la cartera ──
    const [busqueda, setBusqueda] = useState("")
    const [busquedaDebounced, setBusquedaDebounced] = useState("")
    useEffect(() => {
        const t = setTimeout(() => setBusquedaDebounced(busqueda), 350)
        return () => clearTimeout(t)
    }, [busqueda])
    const [incluirInactivos, setIncluirInactivos] = useState(false)

    // ── Datos (respuestas de la BDD) ──
    // El rango se comparte con la tab "Ventas": cada período se cachea aparte.
    const rangoKey = `${rango.desde ?? ""}|${rango.hasta ?? ""}|${todo ? "todo" : ""}`
    const clientesQuery = useQuery({
        queryKey: ["clientes", tenantId, busquedaDebounced, incluirInactivos],
        queryFn: () => api.getClientes({ q: busquedaDebounced || undefined, incluir_inactivos: incluirInactivos }),
        enabled: Boolean(tenantId),
    })
    const statsQuery = useQuery({
        queryKey: ["stats-clientes", tenantId, rangoKey],
        queryFn: () => api.getStatsClientes({ desde: rango.desde, hasta: rango.hasta, todo }),
        enabled: Boolean(tenantId),
    })

    // ── CRM: etiquetas, segmentos dinámicos y LTV (calculated on-demand) ──
    const etiquetasQuery = useQuery({
        queryKey: ["crm-etiquetas", tenantId],
        queryFn: () => api.getEtiquetas(),
        enabled: Boolean(tenantId),
    })
    const segmentosQuery = useQuery({
        queryKey: ["crm-segmentos", tenantId],
        queryFn: () => api.getSegmentos(),
        enabled: Boolean(tenantId),
    })
    const ltvQuery = useQuery({
        queryKey: ["crm-ltv", tenantId],
        queryFn: () => api.getLtv(12),
        enabled: Boolean(tenantId),
    })

    const clientes: Cliente[] = clientesQuery.data ?? []
    const stats: ResumenClientes | null = statsQuery.data ?? null
    const etiquetas: Etiqueta[] = etiquetasQuery.data ?? []
    const segmentos = segmentosQuery.data ?? []
    const ltv = ltvQuery.data ?? null
    const ltvMap = useMemo(
        () => new Map((ltv?.clientes ?? []).map(f => [f.cliente_id, f])),
        [ltv],
    )

    function invalidar() {
        if (!tenantId) return
        queryClient.invalidateQueries({ queryKey: ["clientes", tenantId] })
        queryClient.invalidateQueries({ queryKey: ["stats-clientes", tenantId] })
        queryClient.invalidateQueries({ queryKey: ["crm-etiquetas", tenantId] })
        queryClient.invalidateQueries({ queryKey: ["crm-segmentos", tenantId] })
        queryClient.invalidateQueries({ queryKey: ["crm-ltv", tenantId] })
        queryClient.invalidateQueries({ queryKey: ["cliente-detalle", tenantId] })
    }

    // ── Filtro por segmento dinámico (ids censados en el backend) ──
    const [segmentoSel, setSegmentoSel] = useState<string | null>(null)
    const segmentoActual = segmentos.find(s => s.id === segmentoSel)
    const clientesFiltrados = useMemo(
        () => (segmentoActual
            ? clientes.filter(c => segmentoActual.ids.includes(c.id))
            : clientes),
        [clientes, segmentoActual],
    )

    // ── Modal alta/edición de cliente ──
    const [modalAbierto, setModalAbierto] = useState(false)
    const [editandoId, setEditandoId] = useState<string | null>(null)
    const [editandoNombre, setEditandoNombre] = useState("")
    const [form, setForm] = useState<FormCliente>(FORM_VACIO)
    const [guardando, setGuardando] = useState(false)
    // true tras el primer intento de guardado fallido: los bordes rojos y la
    // línea "Falta: ..." solo aparecen cuando el usuario ya lo intentó.
    const [intentoGuardar, setIntentoGuardar] = useState(false)

    function abrirNuevo() {
        setEditandoId(null)
        setForm(FORM_VACIO)
        setIntentoGuardar(false)
        setModalAbierto(true)
    }
    function abrirEdicion(c: Cliente) {
        setEditandoId(c.id)
        setEditandoNombre(c.nombre)
        setForm({
            nombre: c.nombre,
            email: c.email || "",
            telefono: c.telefono || "",
            pin: "",
            notas: c.notas || "",
            cumpleanos: c.cumpleanos || "",
            origen: c.origen || "",
        })
        setIntentoGuardar(false)
        setModalAbierto(true)
    }

    const faltantesObligatorios = useMemo(() => {
        const f: string[] = []
        if (!form.nombre.trim()) f.push("nombre")
        if (campos.email.requerido && !form.email.trim()) f.push("correo")
        if (campos.telefono.requerido && !form.telefono.trim()) f.push("número")
        if (campos.pin.requerido && editandoId && !form.pin.trim()) f.push("contraseña")
        return f
    }, [form, campos, editandoId])

    /** ¿El campo falta (y ya se intentó guardar)? — para resaltarlo en rojo. */
    const falta = (campo: string) => intentoGuardar && faltantesObligatorios.includes(campo)

    async function guardarCliente() {
        if (faltantesObligatorios.length > 0) {
            setIntentoGuardar(true)
            mostrarMsg(false, `Campos obligatorios: ${faltantesObligatorios.join(", ")}`)
            return
        }
        setIntentoGuardar(false)
        setGuardando(true)
        try {
            if (editandoId) {
                await api.actualizarCliente(editandoId, {
                    nombre: form.nombre.trim(),
                    email: form.email.trim(),
                    telefono: form.telefono.trim(),
                    ...(campos.pin.activo ? { pin: form.pin.trim() } : {}),
                    notas: form.notas.trim(),
                    // CRM: se mandan siempre; "" borra (semántica del backend).
                    cumpleanos: form.cumpleanos,
                    origen: form.origen.trim(),
                })
                mostrarMsg(true, "Cliente actualizado")
            } else {
                await api.crearCliente({
                    nombre: form.nombre.trim(),
                    email: form.email.trim() || undefined,
                    telefono: form.telefono.trim() || undefined,
                    pin: campos.pin.activo && form.pin.trim() ? form.pin.trim() : undefined,
                    notas: form.notas.trim() || undefined,
                    cumpleanos: form.cumpleanos || undefined,
                    origen: form.origen.trim() || undefined,
                })
                mostrarMsg(true, `Cliente "${form.nombre.trim()}" agregado a la cartera`)
            }
            setModalAbierto(false)
            invalidar()
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error al guardar"}`)
        } finally {
            setGuardando(false)
        }
    }

    async function darDeBaja(c: Cliente) {
        if (!confirm(`¿Dar de baja a "${c.nombre}"? Conserva su historial y puntos.`)) return
        try {
            await api.eliminarCliente(c.id)
            mostrarMsg(true, "Cliente dado de baja")
            invalidar()
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`)
        }
    }

    async function reactivar(c: Cliente) {
        try {
            await api.actualizarCliente(c.id, { activo: true })
            mostrarMsg(true, "Cliente reactivado")
            invalidar()
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`)
        }
    }

    // ── Ficha 360° del cliente (CRM) ──
    const [fichaId, setFichaId] = useState<string | null>(null)
    const fichaQuery = useQuery({
        queryKey: ["cliente-detalle", tenantId, fichaId],
        queryFn: () => api.getCliente(fichaId as string),
        enabled: Boolean(tenantId && fichaId),
    })
    const ficha = fichaQuery.data ?? null

    const [guardandoFicha, setGuardandoFicha] = useState(false)

    async function setEtiquetasFicha(nuevoSet: string[]) {
        if (!fichaId) return
        setGuardandoFicha(true)
        try {
            await api.setEtiquetasCliente(fichaId, nuevoSet)
            invalidar()
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error al etiquetar"}`)
        } finally {
            setGuardandoFicha(false)
        }
    }

    // Crear etiqueta nueva desde la ficha y asignarla de inmediato.
    const [nuevaEtiquetaNombre, setNuevaEtiquetaNombre] = useState("")
    const [nuevaEtiquetaColor, setNuevaEtiquetaColor] = useState("#6366f1")
    const [guardandoEtiqueta, setGuardandoEtiqueta] = useState(false)

    async function crearEtiquetaDesdeFicha() {
        if (!fichaId || !nuevaEtiquetaNombre.trim()) return
        setGuardandoEtiqueta(true)
        try {
            const r = await api.crearEtiqueta(nuevaEtiquetaNombre.trim(), nuevaEtiquetaColor)
            const vigentes = ficha?.etiquetas.map(e => e.id) ?? []
            await api.setEtiquetasCliente(fichaId, [...vigentes, r.etiqueta.id])
            setNuevaEtiquetaNombre("")
            mostrarMsg(true, `Etiqueta "${r.etiqueta.nombre}" creada y asignada`)
            invalidar()
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error al crear etiqueta"}`)
        } finally {
            setGuardandoEtiqueta(false)
        }
    }

    // ── Timeline de seguimiento ──
    const [tipoInteraccion, setTipoInteraccion] = useState<TipoInteraccion>("nota")
    const [textoInteraccion, setTextoInteraccion] = useState("")
    const [guardandoInteraccion, setGuardandoInteraccion] = useState(false)

    async function registrarInteraccion() {
        if (!fichaId) return
        if (!textoInteraccion.trim()) {
            mostrarMsg(false, "Escribe qué pasó / qué se acordó")
            return
        }
        setGuardandoInteraccion(true)
        try {
            await api.addInteraccion(fichaId, tipoInteraccion, textoInteraccion.trim())
            setTextoInteraccion("")
            mostrarMsg(true, "Interacción registrada")
            invalidar()
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error al registrar"}`)
        } finally {
            setGuardandoInteraccion(false)
        }
    }

    // ── Modal de ajuste manual de puntos (ledger tipo 'ajuste') ──
    const [modalPuntosId, setModalPuntosId] = useState<string | null>(null)
    const [modalPuntosNombre, setModalPuntosNombre] = useState("")
    const [puntosInput, setPuntosInput] = useState("")
    const [conceptoInput, setConceptoInput] = useState("")
    const [guardandoPuntos, setGuardandoPuntos] = useState(false)
    const puntosDetalleQuery = useQuery({
        queryKey: ["cliente-detalle", tenantId, modalPuntosId],
        queryFn: () => api.getCliente(modalPuntosId as string),
        enabled: Boolean(tenantId && modalPuntosId),
    })
    const saldoVigente = puntosDetalleQuery.data?.saldo_puntos ?? 0
    const movimientos = puntosDetalleQuery.data?.movimientos ?? []
    const puntosNum = parseInt(puntosInput, 10) || 0
    const saldoProyectado = saldoVigente + puntosNum

    function abrirAjustePuntos(id: string, nombre: string) {
        setModalPuntosId(id)
        setModalPuntosNombre(nombre)
        setPuntosInput("")
        setConceptoInput("")
    }

    async function aplicarAjuste() {
        if (!modalPuntosId) return
        if (!puntosNum) {
            mostrarMsg(false, "Indica cuántos puntos dar o quitar")
            return
        }
        if (!conceptoInput.trim()) {
            mostrarMsg(false, "Describe el motivo del ajuste")
            return
        }
        setGuardandoPuntos(true)
        try {
            const r = await api.ajustarPuntos(modalPuntosId, puntosNum, conceptoInput.trim())
            mostrarMsg(true, `${r.cliente}: saldo ${r.saldo_anterior} → ${r.saldo_nuevo} pts`)
            setModalPuntosId(null)
            invalidar()
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error en el ajuste"}`)
        } finally {
            setGuardandoPuntos(false)
        }
    }

    /** Copia la lista de contactos de la cartera filtrada (pega en Excel o
     *  en una campaña de WhatsApp): Nombre \t Teléfono/Correo. */
    async function copiarContactos() {
        const conContacto = clientesFiltrados.filter(c => c.telefono || c.email)
        if (!conContacto.length) {
            mostrarMsg(false, "La lista filtrada no tiene contactos para copiar")
            return
        }
        const texto = conContacto.map(c => `${c.nombre}\t${c.telefono || c.email}`).join("\n")
        try {
            await navigator.clipboard.writeText(texto)
            mostrarMsg(true, `${conContacto.length} contactos copiados — pégalos donde quieras`)
        } catch {
            mostrarMsg(false, "El navegador bloqueó el portapapeles")
        }
    }

    function editarDesdeFicha() {
        if (!ficha) return
        const c = clientes.find(x => x.id === ficha.id)
        if (!c) {
            mostrarMsg(false, "No se encontró el cliente en la cartera actual")
            return
        }
        abrirEdicion(c)
    }

    return (
        <div style={{ marginTop: 0 }}>
            <CarteraView
                clientes={clientes}
                clientesFiltrados={clientesFiltrados}
                cargando={clientesQuery.isPending}
                error={clientesQuery.isError}
                onReintentar={() => clientesQuery.refetch()}
                stats={stats}
                segmentos={segmentos}
                segmentoSel={segmentoSel}
                setSegmentoSel={setSegmentoSel}
                segmentoActual={segmentoActual}
                busqueda={busqueda}
                setBusqueda={setBusqueda}
                incluirInactivos={incluirInactivos}
                setIncluirInactivos={setIncluirInactivos}
                copiarContactos={copiarContactos}
                abrirNuevo={abrirNuevo}
                onAbrirFicha={setFichaId}
                onAbrirPuntos={(c) => abrirAjustePuntos(c.id, c.nombre)}
                ltvMap={ltvMap}
                valorPunto={valorPunto}
                zona={zona}
                esMovil={esMovil}
            />

            {/* Fidelización y valor del cliente: plegable para no enterrar la cartera */}
            <details
                className="est-detalle"
                open={fidelidadAbierta}
                onToggle={e => {
                    const abierta = e.currentTarget.open
                    if (abierta !== fidelidadAbierta) alternarFidelidad(abierta)
                }}
                style={{ marginTop: 16 }}
            >
                <summary>
                    <span>Fidelización y valor del cliente</span>
                    <span className="est-detalle-sub">Puntos, canjes, LTV y mejores clientes</span>
                </summary>
                <div>
                    {fidelidadAbierta && <FidelizacionView stats={stats} ltv={ltv} zona={zona} />}
                </div>
            </details>

            {/* Ficha lateral del cliente */}
            {fichaId && (
                <FichaClientePanel
                    ficha={ficha}
                    cargando={fichaQuery.isPending}
                    clientesFiltrados={clientesFiltrados}
                    onNavegar={setFichaId}
                    onCerrar={() => setFichaId(null)}
                    etiquetas={etiquetas}
                    etiquetasCargando={etiquetasQuery.isPending}
                    guardandoFicha={guardandoFicha}
                    onSetEtiquetas={setEtiquetasFicha}
                    nuevaEtiquetaNombre={nuevaEtiquetaNombre}
                    setNuevaEtiquetaNombre={setNuevaEtiquetaNombre}
                    nuevaEtiquetaColor={nuevaEtiquetaColor}
                    setNuevaEtiquetaColor={setNuevaEtiquetaColor}
                    guardandoEtiqueta={guardandoEtiqueta}
                    onCrearEtiqueta={crearEtiquetaDesdeFicha}
                    tipoInteraccion={tipoInteraccion}
                    setTipoInteraccion={setTipoInteraccion}
                    textoInteraccion={textoInteraccion}
                    setTextoInteraccion={setTextoInteraccion}
                    guardandoInteraccion={guardandoInteraccion}
                    onRegistrarInteraccion={registrarInteraccion}
                    zona={zona}
                    ltvProyectado={ltvMap.get(fichaId)?.ltv_proyectado}
                    onEditar={editarDesdeFicha}
                    onPuntos={() => ficha && abrirAjustePuntos(ficha.id, ficha.nombre)}
                    onDarDeBaja={() => ficha && darDeBaja(ficha)}
                    onReactivar={() => ficha && reactivar(ficha)}
                />
            )}

            {/* Modal alta / edición de cliente */}
            {modalAbierto && (
                <ModalCliente
                    editandoId={editandoId}
                    editandoNombre={editandoNombre}
                    form={form}
                    setForm={setForm}
                    campos={campos}
                    faltantesObligatorios={faltantesObligatorios}
                    falta={falta}
                    intentoGuardar={intentoGuardar}
                    guardando={guardando}
                    onCerrar={() => setModalAbierto(false)}
                    onGuardar={guardarCliente}
                />
            )}

            {/* Modal ajuste de puntos + ledger */}
            {modalPuntosId && (
                <ModalPuntos
                    nombre={modalPuntosNombre}
                    saldoVigente={saldoVigente}
                    movimientos={movimientos}
                    puntosInput={puntosInput}
                    setPuntosInput={setPuntosInput}
                    conceptoInput={conceptoInput}
                    setConceptoInput={setConceptoInput}
                    puntosNum={puntosNum}
                    saldoProyectado={saldoProyectado}
                    valorPunto={valorPunto}
                    zona={zona}
                    guardando={guardandoPuntos}
                    onCerrar={() => setModalPuntosId(null)}
                    onAplicar={aplicarAjuste}
                />
            )}
        </div>
    )
}
