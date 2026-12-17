// ==============================================================================
// src/components/estadisticas/TabCRM.tsx
// Tab CRM del panel estadístico — orquestador tras el rediseño:
//  - Sub-pestañas: Clientes (cartera) | Fidelización (puntos) | Valor (LTV).
//  - Mantiene queries, mutaciones y estado; la UI vive en componentes de crm/.
//  - La cartera es la vista por defecto; la ficha del cliente abre en un
//    panel lateral con navegación anterior/siguiente y pestañas Resumen/Actividad.
// El saldo de puntos SIEMPRE viene del ledger (puntos_movimientos).
// ==============================================================================

import { useEffect, useMemo, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import Icon from "@/components/ui/Icon"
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
import LtvView from "./crm/LtvView"
import FichaClientePanel from "./crm/FichaClientePanel"
import ModalCliente from "./crm/ModalCliente"
import ModalPuntos from "./crm/ModalPuntos"
import { FORM_VACIO, type FormCliente, type SubTabCRM } from "./crm/tipos"

interface Props {
    rango: RangoFechas
    todo: boolean
}

const SUB_TABS: { id: SubTabCRM; label: string; icon: string }[] = [
    { id: "clientes", label: "Clientes", icon: "Users" },
    { id: "fidelizacion", label: "Fidelización", icon: "Coins" },
    { id: "valor", label: "Valor (LTV)", icon: "TrendingUp" },
]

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

    // ── Sub-pestaña activa ──
    const [subTab, setSubTab] = useState<SubTabCRM>("clientes")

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
            {/* Sub-navegación interna del CRM: 3 vistas en vez de una pared de bloques */}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }} role="tablist" aria-label="Vistas del CRM">
                {SUB_TABS.map(t => {
                    const activo = subTab === t.id
                    return (
                        <button
                            key={t.id}
                            type="button"
                            role="tab"
                            aria-selected={activo}
                            onClick={() => setSubTab(t.id)}
                            style={{
                                display: "inline-flex", alignItems: "center", gap: 7,
                                padding: "8px 14px", borderRadius: 999,
                                fontSize: "0.8rem", fontWeight: 700, cursor: "pointer",
                                border: `1px solid ${activo ? "var(--primary-mid)" : "var(--border-primary)"}`,
                                background: activo ? "var(--primary-mid)" : "var(--bg-card)",
                                color: activo ? "#fff" : "var(--text-muted)",
                                transition: "background 0.15s, color 0.15s, border-color 0.15s",
                            }}
                        >
                            <Icon name={t.icon as never} size={15} color={activo ? "#fff" : "var(--text-muted)"} />
                            {t.label}
                        </button>
                    )
                })}
            </div>

            {subTab === "clientes" && (
                <CarteraView
                    clientes={clientes}
                    clientesFiltrados={clientesFiltrados}
                    cargando={clientesQuery.isPending}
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
            )}

            {subTab === "fidelizacion" && <FidelizacionView stats={stats} zona={zona} />}

            {subTab === "valor" && <LtvView ltv={ltv} />}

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
