"use client"
// ==============================================================================
// src/components/servicios/DashboardServicios.tsx
// HOME del giro 'servicios' (en lugar del POS de productos). Dashboard
// financiero: cobrado del mes, pendiente total, aging del saldo vencido y los
// deudores al frente — lo primero que ves es el dinero que falta entrar.
// El detalle (abonos, altas, cuotas) vive en /cobros.
// ==============================================================================

import { useState } from "react"
import Link from "next/link"
import Icon from "@/components/ui/Icon"
import PageHeader from "@/components/ui/PageHeader"
import { useToast } from "@/components/ui/Toast"
import { periodoActual, useAccionesCobros, useCobrosLista, useCuotas, useResumenCobros } from "@/hooks/useCobros"
import { useTenant } from "@/contexts/TenantContext"
import { abrirWhatsApp, textoRecordatorio } from "@/lib/whatsapp"
import { fmtMoneda } from "@/lib/formato"

const fmt = (n: number) => fmtMoneda(n)

/** Fecha corta para la card de próximos: '12 nov' (vencimiento 'YYYY-MM-DD'). */
const fmtFechaCorta = (v: string | null) => {
    if (!v) return "—"
    const d = new Date(`${v}T00:00:00`)
    return isNaN(d.getTime()) ? "—" : d.toLocaleDateString("es-MX", { day: "numeric", month: "short" })
}

const AGING: { clave: keyof NonNullable<NonNullable<ReturnType<typeof useResumenCobros>["resumen"]>["aging"]>; etiqueta: string; color: string }[] = [
    { clave: "actual", etiqueta: "Por vencer", color: "var(--text-accent-alt)" },
    { clave: "d30", etiqueta: "1–30 días", color: "#f9a825" },
    { clave: "d60", etiqueta: "31–60 días", color: "#fb8c00" },
    { clave: "d90", etiqueta: "61–90 días", color: "#e53935" },
    { clave: "mas90", etiqueta: "+90 días", color: "#b71c1c" },
]

export default function DashboardServicios() {
    const { tenant } = useTenant()
    const { mostrarMsg } = useToast()
    const { resumen, cargando } = useResumenCobros() // mes en curso
    const acciones = useAccionesCobros()
    const [generando, setGenerando] = useState(false)
    const [msgGenerar, setMsgGenerar] = useState<string | null>(null)

    // Aviso explícito (sin efectos sorpresa): si hay cuotas activas y el mes en
    // curso todavía no tiene NINGÚN cobro generado, se ofrece el botón.
    // NUNCA se genera solo: si borraste cobros a mano, ellos se quedan borrados.
    const periodo = periodoActual()
    const { cuotas: cuotasActivas } = useCuotas(true)
    const { cobros: cobrosDelMes, cargando: cargandoCobros } = useCobrosLista({ periodo })
    const ofrecerGenerar = !cargandoCobros
        && cuotasActivas.length > 0
        && cobrosDelMes.length === 0

    // ── Agenda del día (mig 080): pendientes vencidos o que vencen HOY, de
    // cualquier periodo (por eso se lista la cartera completa sin periodo). ──
    const { cobros: cartera, cargando: cargandoCartera } = useCobrosLista({ solo_pendientes: true })
    const hoy = new Date().toISOString().slice(0, 10)
    const agendaHoy = (cartera || [])
        .filter(c => (c.vencimiento || "").slice(0, 10) <= hoy)
        .sort((a, b) => (a.vencimiento || "").localeCompare(b.vencimiento || ""))

    async function generarMes() {
        try {
            setGenerando(true)
            const r = await acciones.generar(periodo)
            setMsgGenerar(r.mensaje || "Generación lista")
        } catch {
            setMsgGenerar("No se pudo generar (revisa tu conexión)")
        } finally {
            setGenerando(false)
        }
    }

    const totalVencido = resumen
        ? (resumen.aging.d30 + resumen.aging.d60 + resumen.aging.d90 + resumen.aging.mas90)
        : 0
    const base = Math.max((resumen?.aging.actual ?? 0) + totalVencido, 0.01)

    return (
        <div style={{ minHeight: "100vh" }}>
            <PageHeader
                gradiente="var(--gradient-1)"
                agColor="var(--ag-color-1)"
                subtitulo="PANEL FINANCIERO"
                subtituloStyle={{ color: "rgba(255,255,255,0.7)", fontSize: "0.75rem", fontWeight: 700, letterSpacing: 1.2, marginBottom: 4 }}
                titulo="Mis servicios"
                icono="Wallet"
                iconoEncerrado
                iconoColor="var(--primary-soft)"
                tituloClase="hidden md:flex"
                tituloStyle={{ color: "var(--primary-soft)", fontSize: "1.7rem", fontWeight: 800, margin: "0 0 6px", alignItems: "center", gap: 10 }}
                extra={undefined}
            />

            <div style={{ padding: "0 16px", marginTop: -60, position: "relative", zIndex: 1, paddingBottom: 40 }}>
                {cargando ? (
                    <div style={{ height: 160, borderRadius: 16, background: "var(--surface-card)", boxShadow: "0 2px 10px rgba(0,0,0,0.05)" }} />
                ) : !resumen ? (
                    <div style={{ padding: 30, borderRadius: 16, background: "var(--surface-card)", color: "var(--text-secondary)", fontWeight: 600, textAlign: "center" }}>
                        No se pudo cargar el resumen.
                    </div>
                ) : (
                    <>
                        {/* KPIs */}
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12, marginBottom: 20 }}>
                            <div style={kpiStyle}>
                                <p style={kpiLabel}>Cobrado {resumen.periodo}</p>
                                <p style={{ ...kpiValor, color: "var(--text-accent-alt)" }}>{fmt(resumen.cobrado_periodo)}</p>
                            </div>
                            <div style={kpiStyle}>
                                <p style={kpiLabel}>Clientes con saldo</p>
                                <p style={{ ...kpiValor, color: "var(--text-primary)" }}>{resumen.deudores.length}</p>
                                <p style={{ margin: 0, fontSize: "0.7rem", fontWeight: 600, color: "var(--text-secondary)" }}>
                                    {resumen.num_pendientes} cobro(s) abierto(s)
                                </p>
                            </div>
                        </div>

                        {/* ── Agenda del día (mig 080): a quién cobrar hoy ── */}
                        {!cargandoCartera && agendaHoy.length > 0 && (
                            <div style={{
                                borderRadius: 16, background: "var(--surface-card)", padding: 16,
                                boxShadow: "0 2px 10px rgba(0,0,0,0.05)",
                                border: "1px solid rgba(229,57,53,0.25)", marginBottom: 16,
                            }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
                                    <Icon name="AlarmClock" size={18} color="#c62828" />
                                    <h3 style={{ margin: 0, fontSize: "0.8rem", fontWeight: 800, color: "var(--text-primary)", letterSpacing: 0.4 }}>
                                        A quién cobrar hoy
                                    </h3>
                                    <span style={{
                                        padding: "2px 10px", borderRadius: 20, background: "rgba(229,57,53,0.1)",
                                        color: "#c62828", fontSize: "0.65rem", fontWeight: 800,
                                    }}>
                                        {agendaHoy.length}
                                    </span>
                                    <Link href="/cobros"
                                        style={{ marginLeft: "auto", fontSize: "0.72rem", fontWeight: 800, color: "var(--text-accent)", textDecoration: "none" }}>
                                        Ver todo →
                                    </Link>
                                </div>
                                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                    {agendaHoy.slice(0, 8).map(c => {
                                        const venc = c.vencimiento?.slice(0, 10) || null
                                        const esHoy = venc === hoy
                                        return (
                                            <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                                <span style={{
                                                    minWidth: 56, padding: "4px 8px", borderRadius: 8,
                                                    background: esHoy ? "rgba(249,168,37,0.15)" : "rgba(229,57,53,0.1)",
                                                    color: esHoy ? "#b45309" : "#c62828",
                                                    fontWeight: 800, fontSize: "0.7rem", textAlign: "center", whiteSpace: "nowrap",
                                                }}>
                                                    {esHoy ? "HOY" : `${c.dias_vencido}d`}
                                                </span>
                                                <div style={{ flex: 1, minWidth: 0 }}>
                                                    <p style={{ margin: 0, fontWeight: 700, fontSize: "0.85rem", color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                        {c.cliente_nombre}
                                                    </p>
                                                    <p style={{ margin: 0, fontSize: "0.7rem", fontWeight: 600, color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                        {c.concepto}
                                                        {c.promesa_fecha ? " · prometió pagar" : ""}
                                                    </p>
                                                </div>
                                                <span style={{ fontWeight: 800, fontSize: "0.85rem", color: "var(--text-primary)", whiteSpace: "nowrap" }}>
                                                    {fmt(c.saldo)}
                                                </span>
                                                <button
                                                    title="Recordatorio por WhatsApp"
                                                    onClick={() => {
                                                        const texto = textoRecordatorio(
                                                            c.vencido ? "vencido" : "vence_hoy",
                                                            { nombre: c.cliente_nombre, empresa: tenant?.empresa },
                                                            c.concepto, c.saldo,
                                                            { diasVencido: c.dias_vencido, fecha: venc, moratorios: c.moratorios ?? 0 },
                                                        )
                                                        const ok = abrirWhatsApp(c.cliente_telefono, texto)
                                                        if (!ok) mostrarMsg(false, `${c.cliente_nombre} no tiene teléfono válido guardado`)
                                                    }}
                                                    style={{
                                                        border: "none", background: "none", cursor: "pointer",
                                                        color: "#128C7E", padding: 4, display: "inline-flex",
                                                    }}>
                                                    <Icon name="MessageCircle" size={16} />
                                                </button>
                                            </div>
                                        )
                                    })}
                                    {agendaHoy.length > 8 && (
                                        <p style={{ margin: 0, fontSize: "0.7rem", fontWeight: 700, color: "var(--text-secondary)" }}>
                                            Y {agendaHoy.length - 8} más (ver en Cobros)
                                        </p>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Aviso de generación pendiente (botón explícito, nunca automático) */}
                        {ofrecerGenerar && !cargando && (
                            <div style={{
                                display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap",
                                borderRadius: 14, border: "1px solid rgba(249,168,37,0.4)",
                                background: "rgba(249,168,37,0.08)", padding: "12px 16px", marginBottom: 16,
                            }}>
                                <Icon name="CalendarClock" size={20} color="#b45309" />
                                <p style={{ margin: 0, flex: 1, minWidth: 200, fontSize: "0.8rem", fontWeight: 700, color: "var(--text-primary)" }}>
                                    Tienes {cuotasActivas.length} cuota(s) activa(s) y el {periodo} aún no tiene cobros generados.
                                </p>
                                <button onClick={generarMes} disabled={generando}
                                    style={{
                                        padding: "9px 16px", borderRadius: 10, border: "none", cursor: generando ? "wait" : "pointer",
                                        background: "var(--accent-fill)", color: "var(--text-on-brand)", fontSize: "0.78rem", fontWeight: 800,
                                    }}>
                                    {generando ? "Generando..." : "Generar mes"}
                                </button>
                                {msgGenerar && (
                                    <p style={{ margin: 0, width: "100%", fontSize: "0.72rem", fontWeight: 700, color: "var(--text-secondary)" }}>
                                        {msgGenerar}
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Aging + deudores */}
                        <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
                            <div style={{ flex: "1 1 300px", borderRadius: 16, background: "var(--surface-card)", padding: 16, boxShadow: "0 2px 10px rgba(0,0,0,0.05)", minWidth: 0 }}>
                                <h3 style={{ margin: "0 0 12px", fontSize: "0.8rem", fontWeight: 800, color: "var(--text-primary)", letterSpacing: 0.4 }}>
                                    Antigüedad de lo pendiente
                                </h3>
                                {AGING.map(a => {
                                    const monto = (resumen.aging[a.clave] as number) || 0
                                    return (
                                        <div key={a.clave} style={{ marginBottom: 10 }}>
                                            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                                                <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--text-secondary)" }}>{a.etiqueta}</span>
                                                <span style={{ fontSize: "0.75rem", fontWeight: 800, color: "var(--text-primary)" }}>{fmt(monto)}</span>
                                            </div>
                                            <div style={{ height: 6, borderRadius: 3, background: "var(--surface-sunken)", overflow: "hidden" }}>
                                                <div style={{ height: "100%", width: `${Math.min(100, (monto / base) * 100)}%`, background: a.color, borderRadius: 3, transition: "width 0.3s" }} />
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>

                            {/* Próximos pagos (requiere backend con 'proximos' en resumen) */}
                            {resumen.proximos && (
                                <div style={{ flex: "1 1 300px", borderRadius: 16, background: "var(--surface-card)", padding: 16, boxShadow: "0 2px 10px rgba(0,0,0,0.05)", minWidth: 0 }}>
                                    <h3 style={{ margin: "0 0 12px", fontSize: "0.8rem", fontWeight: 800, color: "var(--text-primary)", letterSpacing: 0.4 }}>
                                        Próximos pagos
                                    </h3>
                                    {resumen.proximos.length === 0 ? (
                                        <div style={{ padding: "18px 0", textAlign: "center", color: "var(--text-secondary)", fontWeight: 600, fontSize: "0.85rem" }}>
                                            <Icon name="CalendarCheck" size={30} color="var(--text-accent-alt)" />
                                            <p style={{ margin: "8px 0 0" }}>Nada por vencer</p>
                                        </div>
                                    ) : (
                                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                            {resumen.proximos.map((p, i) => (
                                                <div key={`${p.cliente_id}-${p.concepto}-${i}`} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                                    <span style={{
                                                        minWidth: 56, padding: "4px 8px", borderRadius: 8,
                                                        background: "var(--surface-sunken)", fontWeight: 800, fontSize: "0.7rem",
                                                        color: "var(--text-primary)", textAlign: "center", whiteSpace: "nowrap",
                                                    }}>
                                                        {fmtFechaCorta(p.vencimiento)}
                                                    </span>
                                                    <div style={{ flex: 1, minWidth: 0 }}>
                                                        <p style={{ margin: 0, fontWeight: 700, fontSize: "0.85rem", color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                            {p.cliente_nombre}
                                                        </p>
                                                        <p style={{ margin: 0, fontSize: "0.7rem", fontWeight: 600, color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                            {p.concepto}
                                                        </p>
                                                    </div>
                                                    <span style={{ fontWeight: 800, fontSize: "0.85rem", color: "var(--text-primary)", whiteSpace: "nowrap" }}>
                                                        {fmt(p.saldo)}
                                                    </span>
                                                </div>
                                            ))}
                                            <Link href="/cobros"
                                                style={{ fontSize: "0.75rem", fontWeight: 800, color: "var(--text-accent)", textDecoration: "none", textAlign: "center" }}>
                                                Ver y abonar en Cobros →
                                            </Link>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Accesos rápidos */}
                        <div style={{ display: "flex", gap: 12, marginTop: 20, flexWrap: "wrap" }}>
                            <Link href="/ordenes" style={linkStyle}>
                                <Icon name="Wrench" size={18} color="#fff" />
                                Ir a Órdenes
                            </Link>
                            <Link href="/cobros" style={{ ...linkStyle, background: "var(--surface-card)", color: "var(--text-primary)" }}>
                                <Icon name="Wallet" size={18} color="var(--text-accent)" />
                                Cobros
                            </Link>
                            <Link href="/estadisticas" style={{ ...linkStyle, background: "var(--surface-card)", color: "var(--text-primary)" }}>
                                <Icon name="Users" size={18} color="var(--text-accent)" />
                                Cartera (CRM)
                            </Link>
                            <Link href="/estadisticas?tab=gastos" style={{ ...linkStyle, background: "var(--surface-card)", color: "var(--text-primary)" }}>
                                <Icon name="Receipt" size={18} color="var(--text-accent)" />
                                Gastos
                            </Link>
                        </div>

                        {tenant && <p style={{ color: "var(--text-secondary)", fontSize: "0.7rem", marginTop: 18, fontWeight: 600 }}>
                            {tenant.empresa} — giro servicios
                        </p>}
                    </>
                )}
            </div>
        </div>
    )
}

const kpiStyle: React.CSSProperties = {
    background: "var(--surface-card)", borderRadius: 16, padding: "16px 18px",
    boxShadow: "0 2px 10px rgba(0,0,0,0.05)",
}

const kpiLabel: React.CSSProperties = {
    margin: 0, fontSize: "0.68rem", fontWeight: 700, letterSpacing: 1,
    textTransform: "uppercase", color: "var(--text-secondary)",
}

const kpiValor: React.CSSProperties = {
    margin: "6px 0 2px", fontSize: "1.5rem", fontWeight: 800,
}

const linkStyle: React.CSSProperties = {
    display: "inline-flex", alignItems: "center", gap: 8,
    background: "var(--accent-fill)", color: "var(--text-on-brand)", fontWeight: 800,
    fontSize: "0.85rem", padding: "12px 20px", borderRadius: 12,
    textDecoration: "none",
}
