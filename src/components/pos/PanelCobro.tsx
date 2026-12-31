// ==============================================================================
// src/components/pos/PanelCobro.tsx
// Contenido del cobro (se muestra dentro de CobroDialog): cliente + puntos,
// subtotal editable (descuento directo), propina, método de pago, terminal,
// cambio y pagos mixtos. Toda la lógica/estado viene de usePosCarrito; solo
// `terminales` llega aparte desde usePosDatos.
// ==============================================================================

import Icon from "@/components/ui/Icon"
import { MontoInput } from "@/components/ui/MontoInput"
import { fmtMoneda, fmtPuntos } from "@/lib/formato"
import type { MetodoCobro, MetodoPagoSimple } from "@/hooks/usePosCarrito"
import type { Terminal } from "@/lib/api"
import type { PosPago } from "./tipos"

interface Props {
    pago: PosPago
    terminales: Terminal[]
}

const ETIQUETAS_METODO: Record<string, string> = {
    efectivo: "Efectivo",
    tarjeta_debito: "Débito",
    tarjeta_credito: "Crédito",
    mixto: "Mixto",
}

export function PanelCobro({ pago, terminales }: Props) {
    const {
        totalCarrito,
        subtotalAlAbrir,
        totalAPagar,
        cambio,
        sumaMixta,
        faltanteMixto,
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
        comisionEstimada,
        aplicarSubtotal,
        modoDescuento,
        manejarToggleDescuento,
        clientesActivos,
        clientePos,
        abrirModalCliente,
        quitarClientePos,
        puntosActivos,
        valorPunto,
        puntosCanjeNum,
        valorCanje,
        cambiarPuntosCanje,
        topeCanje,
        puntosGanadosEstimados,
        saldoTrasCobro,
        ajusteNum,
        cambiarAjustePuntos,
        conceptoAjuste,
        setConceptoAjuste,
        totalAPagarDinero,
    } = pago

    const propinaNum = parseFloat(propina.replace(",", ".")) || 0
    const recibidoNum = parseFloat(montoRecibido.replace(",", "."))
    // Lo que realmente queda por pagar en dinero (el canje de puntos cubre productos)
    const dineroAPagar = totalAPagarDinero ?? totalAPagar
    const efectivoInsuficiente = metodoPago === "efectivo" && montoRecibido.trim() !== "" && recibidoNum < dineroAPagar - 0.005

    /** Selector de terminal + comisión estimada para un pago con tarjeta */
    function bloqueTerminal(metodo: MetodoPagoSimple, monto: number, valor: string, onCambiar: (v: string) => void) {
        const com = comisionEstimada(metodo, monto, valor)
        const tSel = terminales.find(t => t.id === valor)
        const esIntegrada = Boolean(tSel?.proveedor === "mercadopago" && tSel?.proveedor_terminal_id)
        return (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 4 }}>
                <select
                    className="pos-input"
                    aria-label="Terminal de cobro"
                    value={valor}
                    onChange={e => onCambiar(e.target.value)}
                >
                    <option value="">Sin terminal (comisión $0)</option>
                    {terminales.map(t => (
                        <option key={t.id} value={t.id}>
                            {t.nombre}{t.banco ? ` · ${t.banco}` : ""}{t.predeterminada ? " · predeterminada" : ""}
                        </option>
                    ))}
                </select>
                {esIntegrada && (
                    <p className="pos-hint" style={{ fontWeight: 700, color: "var(--text-brand)" }}>
                        Al confirmar, el monto se enviará a la terminal física de Mercado Pago y la venta se registrará cuando apruebe el pago.
                    </p>
                )}
                {esIntegrada && valorCanje > 0 && (
                    <p className="pos-hint pos-hint--error">
                        El cobro en terminal no admite canje de puntos todavía. Quita los puntos o elige una terminal manual.
                    </p>
                )}
                {com > 0 && (
                    <p className="pos-hint">
                        Comisión ≈ {fmtMoneda(com)} — depósito ≈ {fmtMoneda(monto - com)}
                    </p>
                )}
            </div>
        )
    }

    return (
        <div className="pos-cobro-stack">
            {/* ── Cliente + puntos (Fase B, migraciones 038/039) ── */}
            {clientesActivos && (
                <section className="pos-cobro-section">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                        <span className="pos-field-label">Cliente</span>
                        {clientePos && (
                            <span className="pos-hint" style={{ fontWeight: 700 }}>
                                {fmtPuntos(clientePos.saldo)} pts (≈{fmtMoneda(clientePos.saldo * valorPunto)})
                            </span>
                        )}
                    </div>
                    {clientePos ? (
                        <div className="pos-cliente-box">
                            <span className="pos-cliente-name">
                                <Icon name="UserRound" size={16} color="var(--text-accent-alt)" />
                                {clientePos.nombre}
                            </span>
                            <button
                                type="button"
                                className="pos-icon-btn"
                                title="Quitar cliente del ticket"
                                aria-label={`Quitar a ${clientePos.nombre} del ticket`}
                                onClick={quitarClientePos}
                            >
                                <Icon name="X" size={16} />
                            </button>
                        </div>
                    ) : (
                        <button
                            type="button"
                            className="pos-btn-soft"
                            style={{ width: "100%" }}
                            onClick={abrirModalCliente}
                        >
                            <Icon name="UserRoundPlus" size={15} /> Añadir cliente
                        </button>
                    )}

                    {/* Pagar con puntos (canje) + ajuste manual */}
                    {clientePos && puntosActivos && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 4 }}>
                            <label className="pos-field">
                                <span className="pos-field-label">Pagar con puntos (1 pt = {fmtMoneda(valorPunto)})</span>
                                <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                    <input
                                        className="pos-input"
                                        type="number"
                                        inputMode="numeric"
                                        min="0"
                                        max={topeCanje}
                                        step="1"
                                        value={puntosCanjeNum || ""}
                                        onChange={e => cambiarPuntosCanje(e.target.value)}
                                        placeholder="0 pts"
                                        style={{ flex: 1 }}
                                    />
                                    <span
                                        className="pos-hint"
                                        style={{
                                            fontWeight: 800,
                                            whiteSpace: "nowrap",
                                            color: valorCanje > 0 ? "var(--text-brand)" : "var(--text-secondary)",
                                        }}
                                    >
                                        −{fmtMoneda(valorCanje)}
                                    </span>
                                </span>
                                <span className="pos-hint">
                                    Máximo {topeCanje} pts · al cobrar quedará en <strong>{fmtPuntos(Math.max(0, saldoTrasCobro))} pts</strong>
                                </span>
                            </label>
                            <div className="pos-field">
                                <span className="pos-field-label">Ajuste manual (+ dar / − quitar)</span>
                                <div style={{ display: "flex", gap: 6 }}>
                                    <input
                                        className="pos-input"
                                        type="number"
                                        step="1"
                                        aria-label="Ajuste manual de puntos"
                                        value={ajusteNum || ""}
                                        onChange={e => cambiarAjustePuntos(e.target.value)}
                                        placeholder="Ej. −10"
                                        style={{ width: 96, flexShrink: 0 }}
                                    />
                                    <input
                                        className="pos-input"
                                        type="text"
                                        aria-label="Motivo del ajuste de puntos"
                                        value={conceptoAjuste}
                                        onChange={e => setConceptoAjuste(e.target.value)}
                                        placeholder="Motivo (ej. promo 50%)"
                                    />
                                </div>
                                {ajusteNum !== 0 && puntosGanadosEstimados > 0 && (
                                    <p className="pos-hint">
                                        Esta venta generaría {puntosGanadosEstimados} pts por la regla de la casa.
                                    </p>
                                )}
                            </div>
                        </div>
                    )}
                </section>
            )}

            {/* Subtotal editable (descuento directo) */}
            <section className="pos-cobro-section">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <span className="pos-field-label">Subtotal (productos)</span>
                    {Math.abs(totalCarrito - subtotalAlAbrir) > 0.005 && subtotalAlAbrir > 0 && (
                        <button
                            type="button"
                            className="pos-chip-sm"
                            onClick={() => aplicarSubtotal(String(subtotalAlAbrir))}
                        >
                            Restaurar {fmtMoneda(subtotalAlAbrir)}
                        </button>
                    )}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span aria-hidden="true" style={{ fontWeight: 800, color: "var(--text-secondary)" }}>$</span>
                    <MontoInput
                        className="pos-input"
                        aria-label="Subtotal de productos"
                        value={totalCarrito.toFixed(2)}
                        onChange={aplicarSubtotal}
                    />
                </div>
            </section>

            {/* Propina */}
            <section className="pos-cobro-section">
                <span className="pos-field-label">Propina</span>
                <div className="pos-chips" role="group" aria-label="Propina rápida">
                    {["0", "10", "15", "20"].map(pct => {
                        const activo = propina === (totalCarrito * (Number(pct) / 100)).toFixed(2)
                        return (
                            <button
                                key={pct}
                                type="button"
                                className="pos-chip"
                                aria-pressed={activo}
                                onClick={() => setPropina((totalCarrito * (Number(pct) / 100)).toFixed(2))}
                            >
                                {pct === "0" ? "Sin" : `${pct}%`}
                            </button>
                        )
                    })}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span aria-hidden="true" style={{ fontWeight: 800, color: "var(--text-secondary)" }}>$</span>
                    <MontoInput
                        className="pos-input"
                        aria-label="Propina"
                        value={propina}
                        onChange={setPropina}
                    />
                </div>
            </section>

            {/* Método de pago */}
            <section className="pos-cobro-section">
                <span className="pos-field-label">Método de pago</span>
                <div className="pos-methods" role="group" aria-label="Método de pago">
                    {(Object.keys(ETIQUETAS_METODO) as MetodoCobro[]).map(m => (
                        <button
                            key={m}
                            type="button"
                            className="pos-method"
                            aria-pressed={metodoPago === m}
                            onClick={() => setMetodoPago(m)}
                        >
                            <Icon name={m === "efectivo" ? "Banknote" : m === "mixto" ? "Split" : "CreditCard"} size={15} />
                            {ETIQUETAS_METODO[m]}
                        </button>
                    ))}
                </div>

                {/* Específico por método */}
                {metodoPago === "efectivo" && (
                    <div className="pos-field" style={{ marginTop: 4 }}>
                        <span className="pos-field-label">¿Con cuánto pagó?</span>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <span aria-hidden="true" style={{ fontWeight: 800, color: "var(--text-secondary)" }}>$</span>
                            <MontoInput
                                className="pos-input"
                                aria-label="Monto recibido"
                                value={montoRecibido}
                                onChange={setMontoRecibido}
                                placeholder={dineroAPagar.toFixed(2)}
                                allowEmpty
                            />
                        </div>
                        {efectivoInsuficiente ? (
                            <p className="pos-hint pos-hint--error">
                                Faltan {fmtMoneda(dineroAPagar - recibidoNum)}
                            </p>
                        ) : (
                            <p className="pos-hint">
                                Cambio: <strong>{fmtMoneda(cambio)}</strong>
                            </p>
                        )}
                    </div>
                )}

                {metodoPago === "tarjeta_debito" && bloqueTerminal("tarjeta_debito", dineroAPagar, terminalId, setTerminalId)}
                {metodoPago === "tarjeta_credito" && bloqueTerminal("tarjeta_credito", dineroAPagar, terminalId, setTerminalId)}

                {metodoPago === "mixto" && (
                    <div className="pos-field" style={{ marginTop: 4 }}>
                        <span className="pos-field-label">Pagos</span>
                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                            {pagosMixtos.map((linea, idx) => {
                                const montoLinea = parseFloat(linea.monto.replace(",", ".")) || 0
                                return (
                                    <div key={idx} className="pos-mixed-line">
                                        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                                            <select
                                                className="pos-input"
                                                aria-label={`Método del pago ${idx + 1}`}
                                                value={linea.metodo}
                                                onChange={e => setLineaMixta(idx, "metodo", e.target.value)}
                                                style={{ flex: 1 }}
                                            >
                                                <option value="efectivo">Efectivo</option>
                                                <option value="tarjeta_debito">Débito</option>
                                                <option value="tarjeta_credito">Crédito</option>
                                            </select>
                                            <button
                                                type="button"
                                                className="pos-remove-line"
                                                aria-label={`Quitar pago ${idx + 1}`}
                                                disabled={pagosMixtos.length <= 2}
                                                onClick={() => quitarLineaMixta(idx)}
                                            >
                                                <Icon name="X" size={16} />
                                            </button>
                                        </div>
                                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                            <span aria-hidden="true" style={{ fontWeight: 800, color: "var(--text-secondary)" }}>$</span>
                                            <MontoInput
                                                className="pos-input"
                                                aria-label={`Monto del pago ${idx + 1}`}
                                                value={linea.monto}
                                                onChange={valor => setLineaMixta(idx, "monto", valor)}
                                                allowEmpty
                                            />
                                        </div>
                                        {(linea.metodo === "tarjeta_debito" || linea.metodo === "tarjeta_credito") &&
                                            bloqueTerminal(linea.metodo, montoLinea, linea.terminal_id, v => setLineaMixta(idx, "terminal_id", v))}
                                    </div>
                                )
                            })}
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                            <button type="button" className="pos-chip-sm" onClick={agregarLineaMixta}>
                                <Icon name="Plus" size={13} /> Agregar pago
                            </button>
                            <span
                                className="pos-hint"
                                style={{
                                    fontWeight: 700,
                                    color: Math.abs(faltanteMixto) <= 0.01
                                        ? "var(--text-secondary)"
                                        : faltanteMixto > 0
                                            ? "var(--status-error-text)"
                                            : "var(--status-success-text)",
                                }}
                            >
                                {Math.abs(faltanteMixto) <= 0.01
                                    ? "Cuadrado"
                                    : faltanteMixto > 0
                                        ? `Faltan ${fmtMoneda(faltanteMixto)}`
                                        : `Sobran ${fmtMoneda(Math.abs(faltanteMixto))}`}
                            </span>
                        </div>
                        <p className="pos-hint">
                            Suma: {fmtMoneda(sumaMixta)} de {fmtMoneda(dineroAPagar)}{valorCanje > 0 ? ` (${fmtMoneda(totalAPagar)} con canje incluido)` : ""}
                        </p>
                    </div>
                )}
            </section>

            {/* Total a pagar */}
            <div className="pos-total-box">
                <span className="pos-total-box-label">
                    {valorCanje > 0 ? "A pagar en dinero" : "Total a pagar"}{propinaNum > 0 ? " (con propina)" : ""}
                </span>
                <span className="pos-total-box-value">{fmtMoneda(dineroAPagar)}</span>
            </div>
            {valorCanje > 0 && (
                <p className="pos-hint pos-hint--ok" style={{ textAlign: "right", marginTop: -8 }}>
                    {puntosCanjeNum} pts cubren {fmtMoneda(valorCanje)} del ticket
                </p>
            )}

            {/* Extras: edición por renglón (la vieja función de descuento) */}
            <label className="pos-check-line">
                <input type="checkbox" checked={modoDescuento} onChange={manejarToggleDescuento} />
                <Icon name="Tag" size={14} /> Editar precios renglón por renglón
            </label>
        </div>
    )
}
