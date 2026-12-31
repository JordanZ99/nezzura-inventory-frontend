"use client"
// ==============================================================================
// src/components/personalizacion/CardModoOffline.tsx
// Contenido de Ajustes → Modo offline (híbrido) — para planes básico/plus con
// sesión. Ya no es una tarjeta dentro del grid de Negocio: es la subpágina.
//
// Dos estados:
//   * Modo nube   → oferta de activación: la app pasará a operar contra la
//     DB local del dispositivo; al reconectar la sync sube ventas/gastos y
//     baja los cambios de la web.
//   * Modo híbrido → estado: pendientes de subir, última sync, botón
//     "Sincronizar ahora" y "Volver a modo nube".
//
// La decisión sobre datos locales previos usa ModalConfirmacion con verbos
// explícitos (antes era un window.confirm con Aceptar=borrar / Cancelar=subir,
// donde "Cancelar" en realidad continuaba la activación).
// ==============================================================================

import { useCallback, useEffect, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import Icon from "@/components/ui/Icon"
import ModalConfirmacion from "@/components/ui/ModalConfirmacion"
import { useToast } from "@/components/ui/Toast"
import { useTenant } from "@/contexts/TenantContext"
import { obtenerModo } from "@/lib/local/modo"
import {
    activarModoOffline, obtenerTenantIdHibrido, salirModoOffline,
} from "@/lib/local/hibrido"
import { abrirDB } from "@/lib/local/db"
import { ejecutarSync, estadoSync } from "@/lib/local/repos/sync"

function haceCuando(iso: string | null): string | null {
    if (!iso) return null
    const t = new Date(iso).getTime()
    if (Number.isNaN(t)) return null
    const min = Math.max(0, Math.floor((Date.now() - t) / 60000))
    if (min < 1) return "hace un momento"
    if (min < 60) return `hace ${min} min`
    const horas = Math.floor(min / 60)
    if (horas < 24) return `hace ${horas} h`
    return `hace ${Math.floor(horas / 24)} días`
}

export function CardModoOffline() {
    const { tenant } = useTenant()
    const { mostrarMsg } = useToast()
    const queryClient = useQueryClient()
    const [hibrido, setHibrido] = useState(false)
    const [pendientes, setPendientes] = useState<number | null>(null)
    const [ultima, setUltima] = useState<string | null>(null)
    const [productos, setProductos] = useState<number | null>(null)
    const [lotes, setLotes] = useState<number | null>(null)
    const [errorSync, setErrorSync] = useState<string | null>(null)
    const [enLinea, setEnLinea] = useState(true)
    const [ocupado, setOcupado] = useState(false)
    // Datos locales de una sesión anterior: si hay, se pide decisión explícita.
    const [datosPrevios, setDatosPrevios] = useState<number | null>(null)

    const refrescarEstado = useCallback(async () => {
        const activo = obtenerModo() === "local" && Boolean(obtenerTenantIdHibrido())
        setHibrido(activo)
        if (!activo) return
        try {
            const e = await estadoSync()
            setPendientes(e.pendientes)
            setUltima(e.ultima_sync)
            setProductos(e.productos)
            setLotes(e.lotes)
        } catch { /* sin DB aún: queda en null */ }
    }, [])

    useEffect(() => { refrescarEstado() }, [refrescarEstado])

    // Estado de conexión visible: "Todo al día" sin internet también engaña.
    useEffect(() => {
        const actualizar = () => setEnLinea(navigator.onLine)
        actualizar()
        window.addEventListener("online", actualizar)
        window.addEventListener("offline", actualizar)
        return () => {
            window.removeEventListener("online", actualizar)
            window.removeEventListener("offline", actualizar)
        }
    }, [])

    // Auto-sync al montar si hay conexión (el ciclo de sincronizar es barato
    // cuando no hay nada pendiente: una bajada con cursor + delta vacío).
    useEffect(() => {
        if (!hibrido || !navigator.onLine) return
        void (async () => {
            try {
                await ejecutarSync()
                setErrorSync(null)
                queryClient.invalidateQueries()
                // Refrescar SIEMPRE: los conteos de productos/lotes y los
                // pendientes cambian aunque no hubiera nada que subir.
                await refrescarEstado()
            } catch (e) {
                // No tragamos el error: el dueño debe saber, antes de salir
                // sin señal, que este dispositivo no quedó con los datos al día.
                setErrorSync(e instanceof Error ? e.message : "No se pudo sincronizar.")
            }
        })()
    }, [hibrido, queryClient, refrescarEstado])

    /** Aplica la activación (con o sin borrado previo) y recarga la app. */
    async function aplicarActivacion(borrarLocal: boolean) {
        if (!tenant?.tenant_id) return
        setDatosPrevios(null)
        if (borrarLocal) {
            const { borrarDBLocal } = await import("@/lib/local/db")
            await borrarDBLocal()
        }
        activarModoOffline(tenant.tenant_id, tenant.empresa || "", tenant.plan || "basico")
        // Recarga completa: todos los contextos montan ya en modo híbrido.
        window.location.reload()
    }

    async function activar() {
        if (!tenant?.tenant_id) return
        // ¿La DB local ya tiene datos (sesión previa del viejo plan local)?
        let productosLocales = 0
        try {
            const d = abrirDB()
            productosLocales = await d.productos.count()
        } catch { /* sin DB: es primera vez */ }

        if (productosLocales > 0) {
            setDatosPrevios(productosLocales)
            return
        }
        await aplicarActivacion(false)
    }

    async function sincronizar() {
        setOcupado(true)
        setErrorSync(null)
        try {
            const r = await ejecutarSync()
            setPendientes(0)
            setUltima(new Date().toISOString().slice(0, 16))
            queryClient.invalidateQueries()
            const sub = r.subida
            const partes: string[] = []
            if (sub) {
                if (sub.subidas.ventas) partes.push(`${sub.subidas.ventas} venta(s)`)
                if (sub.subidas.gastos) partes.push(`${sub.subidas.gastos} gasto(s)`)
                if (sub.subidas.productos) partes.push(`${sub.subidas.productos} producto(s)`)
                if (sub.subidas.lotes) partes.push(`${sub.subidas.lotes} lote(s)`)
            }
            if (r.bajada) {
                const baj = r.bajada.productos + r.bajada.lotes + r.bajada.variaciones
                if (baj) partes.push(`${baj} cambio(s) recibido(s)`)
            }
            mostrarMsg(true, partes.length
                ? `Sincronizado: ${partes.join(", ")}.`
                : "Todo al día entre tu teléfono y la nube.")
            if (sub?.alertas.length) {
                mostrarMsg(false, `Atención: ${sub.alertas.length} lote(s) quedaron en stock NEGATIVO (se vendieron de fondo en dos lados). Revisa tu inventario.`)
            }
            if (sub?.divergencias.length) {
                mostrarMsg(false, `${sub.divergencias.length} producto(s) tenían cambios tanto en el teléfono como en la web — ganó lo del teléfono (quedó registrado en el log de sincronización).`)
            }
        } catch (e) {
            const texto = e instanceof Error ? e.message : "Error sincronizando"
            setErrorSync(texto)
            mostrarMsg(false, texto)
        } finally {
            setOcupado(false)
            refrescarEstado()
        }
    }

    async function volverNube() {
        salirModoOffline()
        window.location.reload()
    }

    const modalDecision = datosPrevios !== null ? (
        <ModalConfirmacion
            icon="Database"
            iconBg="var(--status-warning-bg)"
            iconColor="var(--status-warning-text)"
            titulo="Ya hay datos offline en este dispositivo"
            mensaje={`Este dispositivo guarda ${datosPrevios} producto(s) de una sesión anterior de modo offline. Elige qué hacer con ellos antes de activar el modo offline.`}
            contenido={
                <button
                    type="button"
                    className="ajustes-btn-peligro"
                    onClick={() => void aplicarActivacion(true)}
                >
                    <Icon name="Trash2" size={16} /> Empezar de cero (borrar los datos del teléfono)
                </button>
            }
            aviso="La nube no se toca en ninguno de los dos casos: «Conservar y subir» los mantiene y los sube en la primera sincronización."
            btnConfirmar="Conservar y subir"
            btnCancelar="Cancelar"
            btnColor="var(--text-brand)"
            onCancelar={() => setDatosPrevios(null)}
            onConfirmar={() => void aplicarActivacion(false)}
        />
    ) : null

    // ── MODO NUBE: oferta de activación ──
    if (!hibrido) {
        return (
            <>
                <div className="ajustes-seccion" style={{ marginBottom: 0 }}>
                    <p className="ajustes-ayuda" style={{ color: "var(--text-primary)" }}>
                        Trabaja <strong>sin internet</strong>: cobra, restockea y edita con los datos guardados en tu
                        teléfono. Al reconectar, tus ventas y gastos suben solos a la nube y los cambios hechos en la
                        web bajan al teléfono. <strong>Nunca pierdes una venta por falta de señal.</strong>
                    </p>
                    <button
                        type="button"
                        onClick={() => void activar()}
                        disabled={!tenant?.tenant_id}
                        className="btn btn-primary"
                        style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
                    >
                        <Icon name="Download" size={16} color="var(--text-on-brand)" /> Activar Modo Offline
                    </button>
                </div>
                {modalDecision}
            </>
        )
    }

    // ── MODO HÍBRIDO: estado + sincronizar ──
    return (
        <>
            <div className="ajustes-seccion" style={{ marginBottom: 0 }}>
                <p className="ajustes-ayuda" style={{ color: "var(--text-primary)" }}>
                    Tus datos viven en este teléfono y se sincronizan con la nube cuando hay internet.
                </p>
                <div style={{
                    padding: "12px 14px", borderRadius: 12,
                    border: "1px solid var(--border-subtle)", background: "var(--surface-sunken)",
                    fontSize: "0.8rem", display: "flex", flexDirection: "column", gap: 5,
                }}>
                    <span style={{ fontWeight: 700, color: pendientes ? "var(--text-primary)" : "var(--text-secondary)" }}>
                        {pendientes === null
                            ? "Calculando cambios pendientes…"
                            : pendientes === 0
                                ? "No hay cambios pendientes de subir."
                                : `${pendientes} cambio(s) pendiente(s) de subir.`}
                    </span>
                    <span style={{ color: "var(--text-secondary)" }}>
                        {productos === null
                            ? "Revisando los datos guardados en este dispositivo…"
                            : `${productos} producto(s) y ${lotes ?? 0} lote(s) guardados en este dispositivo.`}
                    </span>
                    {/* Sin catálogo local, "todo sincronizado" es una mentira: el
                        POS abriría vacío al quedarse sin internet. Hay que avisar
                        ANTES de que el dueño salga a vender sin señal. */}
                    {productos === 0 && (
                        <span style={{ color: "var(--status-error-text)", fontWeight: 700 }}>
                            No hay datos descargados en este dispositivo. Conéctate a internet y pulsa
                            “Sincronizar ahora” antes de salir a vender sin señal.
                        </span>
                    )}
                    {!enLinea && (
                        <span style={{ color: "var(--text-secondary)" }}>
                            Sin conexión: puedes vender; los cambios subirán al reconectar.
                        </span>
                    )}
                    {errorSync && (
                        <span style={{ color: "var(--status-error-text)", fontWeight: 700 }}>
                            La última sincronización falló: {errorSync} Intenta de nuevo con el botón.
                        </span>
                    )}
                    {ultima && (
                        <span style={{ color: "var(--text-secondary)" }}>Última sincronización: {haceCuando(ultima)}.</span>
                    )}
                </div>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button
                        type="button"
                        onClick={() => void sincronizar()}
                        disabled={ocupado}
                        className="btn btn-primary"
                        style={{ flex: "1 1 200px", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, opacity: ocupado ? 0.6 : 1, cursor: ocupado ? "wait" : "pointer" }}
                    >
                        <Icon name={ocupado ? "Loader" : "RefreshCw"} size={16} color="var(--text-on-brand)" /> {ocupado ? "Sincronizando…" : "Sincronizar ahora"}
                    </button>
                    <button
                        type="button"
                        onClick={() => void volverNube()}
                        disabled={ocupado}
                        className="btn-ghost"
                        style={{ flex: "0 0 auto", padding: "10px 16px" }}
                    >
                        Volver a modo nube
                    </button>
                </div>
                <p className="ajustes-ayuda">
                    «Volver a modo nube» no borra los datos del teléfono: la app deja de usar la copia local y vuelve a leer de la nube.
                </p>
            </div>
            {modalDecision}
        </>
    )
}
