"use client"
// ==============================================================================
// src/app/personalizacion/ventas/puntos/page.tsx
// Ajustes → Puntos de fidelidad:
//   - Valor del punto (1 punto = $X al canjear).
//   - Regla de ganancia: X puntos por cada $Y de compra o puntos fijos por venta.
//   - Preview en vivo de una venta de ejemplo.
// Todos los cambios se autoguardan con debounce (texto) o al instante (toggle/
// modo); los valores inválidos no se envían y se marcan bajo el campo.
// ==============================================================================

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useTenant } from "@/contexts/TenantContext"
import { useAutoguardado } from "@/hooks/useAutoguardado"
import { useToast } from "@/components/ui/Toast"
import AjustesPagina from "@/components/ajustes/AjustesPagina"
import Icon from "@/components/ui/Icon"
import Switch from "@/components/ui/Switch"
import type { ModoPuntos } from "@/types"

const VENTA_PREVIEW = 300

interface CamposPuntos extends Record<string, unknown> {
    puntos_activos: boolean
    puntos_valor_punto: number
    puntos_modo: ModoPuntos
    puntos_gasto_monto: number
    puntos_gasto_pts: number
    puntos_fijos: number | null
}

function chip(seleccionado: boolean): React.CSSProperties {
    return {
        display: "inline-flex", alignItems: "center", gap: 6,
        padding: "9px 14px", borderRadius: 10, fontSize: "0.82rem", fontWeight: 700, cursor: "pointer",
        border: seleccionado ? "1.5px solid var(--border-accent)" : "1px solid var(--border-default)",
        background: seleccionado ? "var(--accent-fill)" : "var(--surface-sunken)",
        color: seleccionado ? "var(--text-on-brand)" : "var(--text-secondary)",
    }
}

const inputNumero: React.CSSProperties = {
    width: 110, padding: "9px 12px", textAlign: "right", fontWeight: 700,
}

export default function PuntosAjustesPage() {
    const { tenant, actualizar } = useTenant()
    const { mostrarMsg } = useToast()

    const [valorPunto, setValorPunto] = useState("1")
    const [modo, setModo] = useState<ModoPuntos>("por_gasto")
    const [gastoMonto, setGastoMonto] = useState("10")
    const [gastoPts, setGastoPts] = useState("1")
    const [fijos, setFijos] = useState("5")
    const inicializadoPara = useRef<string | null>(null)

    const revertirDesdeTenant = () => {
        if (!tenant) return
        setValorPunto(String(tenant.puntos_valor_punto ?? 1))
        setModo(tenant.puntos_modo ?? "por_gasto")
        setGastoMonto(String(tenant.puntos_gasto_monto ?? 10))
        setGastoPts(String(tenant.puntos_gasto_pts ?? 1))
        setFijos(String(tenant.puntos_fijos ?? 5))
    }

    useEffect(() => {
        if (!tenant || inicializadoPara.current === tenant.tenant_id) return
        inicializadoPara.current = tenant.tenant_id
        revertirDesdeTenant()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tenant])

    const { estado, programar, cancelarCampos } = useAutoguardado<CamposPuntos>(
        async cambios => { await actualizar(cambios) },
        {
            onError: err => {
                mostrarMsg(false, err instanceof Error ? err.message : "Error al guardar")
                revertirDesdeTenant()
            },
        },
    )

    // ── Preview de la regla de ganancia (redondeo al entero más cercano) ──
    const previewValorPunto = parseFloat(valorPunto) || 0
    const previewGanancia = modo === "fijo"
        ? Math.round(parseFloat(fijos) || 0)
        : Math.round(((parseFloat(gastoPts) || 0) * VENTA_PREVIEW) / (parseFloat(gastoMonto) || 1))
    const previewValorCanje = Math.round(previewGanancia * previewValorPunto * 100) / 100

    const errores: string[] = []
    if (previewValorPunto <= 0) errores.push("El valor del punto debe ser mayor a 0")
    if (modo === "por_gasto") {
        if ((parseFloat(gastoMonto) || 0) <= 0) errores.push("El monto por gasto debe ser mayor a 0")
        if ((parseInt(gastoPts, 10) || 0) < 1) errores.push("Debes dar al menos 1 punto por gasto")
    }
    if (modo === "fijo" && (parseInt(fijos, 10) || 0) < 0) errores.push("Los puntos fijos no pueden ser negativos")

    const puntosActivo = tenant?.puntos_activos ?? false
    const requiereCartera = !tenant?.clientes_activos && !puntosActivo

    // ── Handlers ──
    function toggleActivo() {
        if (requiereCartera) return
        programar({ puntos_activos: !puntosActivo }, true)
    }

    function cambiarValorPunto(v: string) {
        const limpio = v.replace(/[^0-9.]/g, "")
        setValorPunto(limpio)
        const n = parseFloat(limpio)
        if (n > 0) programar({ puntos_valor_punto: n })
        else cancelarCampos(["puntos_valor_punto"])
    }

    function cambiarModo(m: ModoPuntos) {
        setModo(m)
        programar({ puntos_modo: m }, true)
    }

    function cambiarGastoPts(v: string) {
        const limpio = v.replace(/[^0-9]/g, "")
        setGastoPts(limpio)
        const n = parseInt(limpio, 10)
        if (n >= 1) programar({ puntos_gasto_pts: n })
        else cancelarCampos(["puntos_gasto_pts"])
    }

    function cambiarGastoMonto(v: string) {
        const limpio = v.replace(/[^0-9.]/g, "")
        setGastoMonto(limpio)
        const n = parseFloat(limpio)
        if (n > 0) programar({ puntos_gasto_monto: n })
        else cancelarCampos(["puntos_gasto_monto"])
    }

    function cambiarFijos(v: string) {
        const limpio = v.replace(/[^0-9]/g, "")
        setFijos(limpio)
        const n = parseInt(limpio, 10)
        if (!Number.isNaN(n) && n >= 0) programar({ puntos_fijos: n })
        else cancelarCampos(["puntos_fijos"])
    }

    return (
        <AjustesPagina
            titulo="Puntos de fidelidad"
            descripcion="Recompensa a tus clientes: los puntos que ganan se usan como dinero en el POS."
            estado={estado}
        >
            {!tenant?.clientes_activos && (
                <div className="ajustes-aviso" style={{ marginBottom: 16 }}>
                    <Icon name="Info" size={18} />
                    <span>
                        Los puntos necesitan la cartera de clientes activa.{" "}
                        <Link href="/personalizacion/ventas/clientes" style={{ textDecoration: "underline" }}>
                            Activar cartera de clientes
                        </Link>
                    </span>
                </div>
            )}

            <div className="ajustes-seccion">
                <div className="ajustes-fila-control" style={{ flexWrap: "wrap" }}>
                    <div className="ajustes-fila-control-texto" style={{ flex: "1 1 240px" }}>
                        <p className="ajustes-fila-control-titulo">Activar puntos de fidelidad</p>
                        <p className="ajustes-fila-control-sub">
                            Los clientes ganan puntos al pagar y los canjean como descuento en el POS.
                            {requiereCartera && " Primero activa la cartera de clientes."}
                        </p>
                    </div>
                    <Switch
                        checked={puntosActivo}
                        onChange={toggleActivo}
                        disabled={requiereCartera}
                        ariaLabel="Activar puntos de fidelidad"
                    />
                </div>
            </div>

            <div className="ajustes-seccion">
                <div className="ajustes-campo">
                    <label className="ajustes-etiqueta" htmlFor="puntos-valor">Cuánto vale 1 punto</label>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                        <span style={{ fontSize: "0.86rem", fontWeight: 800 }}>1 punto = $</span>
                        <input
                            id="puntos-valor"
                            className="input-primary"
                            inputMode="decimal"
                            value={valorPunto}
                            onChange={e => cambiarValorPunto(e.target.value)}
                            style={{ ...inputNumero, width: 120 }}
                        />
                    </div>
                    <p className="ajustes-ayuda">
                        ¿Quieres inflar los puntos? Para que 100 puntos valgan $1, escribe 0.01.
                    </p>
                </div>

                <div className="ajustes-campo">
                    <span className="ajustes-etiqueta">Cómo ganan puntos tus clientes</span>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <button type="button" onClick={() => cambiarModo("por_gasto")} style={chip(modo === "por_gasto")} aria-pressed={modo === "por_gasto"}>
                            <Icon name="TrendingUp" size={14} /> Por gasto
                        </button>
                        <button type="button" onClick={() => cambiarModo("fijo")} style={chip(modo === "fijo")} aria-pressed={modo === "fijo"}>
                            <Icon name="Hash" size={14} /> Fijos por venta
                        </button>
                    </div>

                    {modo === "por_gasto" ? (
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            <input
                                className="input-primary"
                                inputMode="numeric"
                                aria-label="Puntos otorgados"
                                value={gastoPts}
                                onChange={e => cambiarGastoPts(e.target.value)}
                                style={{ ...inputNumero, width: 76 }}
                            />
                            <span style={{ fontSize: "0.86rem", fontWeight: 600 }}>puntos por cada $</span>
                            <input
                                className="input-primary"
                                inputMode="decimal"
                                aria-label="Monto de compra"
                                value={gastoMonto}
                                onChange={e => cambiarGastoMonto(e.target.value)}
                                style={inputNumero}
                            />
                            <span style={{ fontSize: "0.86rem", fontWeight: 600 }}>de compra</span>
                        </div>
                    ) : (
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            <input
                                className="input-primary"
                                inputMode="numeric"
                                aria-label="Puntos fijos por venta"
                                value={fijos}
                                onChange={e => cambiarFijos(e.target.value)}
                                style={{ ...inputNumero, width: 90 }}
                            />
                            <span style={{ fontSize: "0.86rem", fontWeight: 600 }}>puntos por cada venta, sin importar el monto</span>
                        </div>
                    )}
                </div>

                <div className="ajustes-fila-control" style={{ flexDirection: "column", alignItems: "flex-start", gap: 6 }}>
                    <p style={{ margin: 0, fontSize: "0.86rem", fontWeight: 700, color: "var(--text-primary)" }}>
                        Ejemplo: una venta de ${VENTA_PREVIEW} daría <strong>{previewGanancia} pts</strong>
                        {previewValorPunto > 0 && <> (valen ≈ <strong>${previewValorCanje}</strong> al canjear)</>}
                    </p>
                    <p className="ajustes-ayuda">
                        Los puntos se ganan sobre el dinero pagado (si paga parte con puntos, gana solo la parte en dinero).
                    </p>
                </div>

                {errores.length > 0 && (
                    <p className="ajustes-error">
                        <Icon name="TriangleAlert" size={14} /> {errores[0]}
                    </p>
                )}
            </div>
        </AjustesPagina>
    )
}
