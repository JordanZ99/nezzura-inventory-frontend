// ==============================================================================
// src/components/mesas/VistaCocina.tsx
// Fase 3 — Vista de cocina (READ-ONLY): renglones de TODAS las órdenes
// abiertas agrupados por mesa, con hora de cada pedido. Solo se muestran los
// renglones YA ORDENADOS (enviado_en): lo que el mesero aún no manda con
// "Ordenar" sigue siendo borrador en su cuenta y no debe verse en cocina.
// Sin acciones, sin roles y sin push todavía — solo consulta. Se mantiene
// fresca con el auto-refresco de la query de useMesas (30s) + botón de
// Actualizar manual. Los renglones pedidos hace menos de 5 min se resaltan
// (lo nuevo se ve solo).
// ==============================================================================

import Icon from "@/components/ui/Icon"
import { CargandoBloque } from "@/components/ui/Loader"
import { NOMBRE_VENTA_LIBRE } from "@/lib/ventaLibre"
import { etiquetaEstadoMesa } from "@/lib/estadoMesa"
import type { Mesa, ItemMesa } from "@/lib/api"
import { useTenant } from "@/contexts/TenantContext"
import { fmtHora } from "@/lib/formato"

interface Props {
    mesas: Mesa[]
    cargando: boolean
    actualizando: boolean
    onActualizar: () => void
}

// Umbral para resaltar renglones recientes ("lo nuevo entra por los ojos")
const MS_RENGLON_RECIENTE = 5 * 60 * 1000

const ESTILO_ESTADO: Record<Mesa["estado"], { color: string; bg: string }> = {
    "Libre": { color: "#2e7d32", bg: "#e8f5e9" },
    "Ocupada": { color: "#b45309", bg: "#fef3c7" },
    "Cuenta": { color: "#6d28d9", bg: "#ede9fe" },
}

function horaDe(iso: string | null | undefined, zona?: string): string {
    if (!iso) return ""
    return fmtHora(iso, zona)
}

function minutosDesde(iso: string | null | undefined): number {
    if (!iso) return 0
    return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000))
}

function RenglonCocina({ it, zona }: { it: ItemMesa; zona?: string }) {
    const reciente = Date.now() - new Date(it.creado_en).getTime() < MS_RENGLON_RECIENTE
    return (
        <div style={{
            display: "flex", alignItems: "flex-start", gap: 8,
            padding: "7px 10px", borderRadius: 8, marginBottom: 4,
            background: reciente ? "#fff8e1" : "var(--surface-sunken)",
            border: reciente ? "1px solid #fcd34d" : "1px solid transparent",
        }}>
            <span style={{ fontWeight: 800, fontSize: "0.95rem", color: "var(--text-brand)", minWidth: 34 }}>
                {Number(it.cantidad) % 1 === 0 ? Number(it.cantidad) : Number(it.cantidad).toFixed(2)}×
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, fontWeight: 700, fontSize: "0.9rem", color: "var(--text-primary)", lineHeight: 1.3 }}>
                    {it.descripcion || it.producto}
                    {it.variacion ? ` · ${it.variacion}` : ""}
                </p>
                {it.notas && (
                    <p style={{ margin: 0, fontSize: "0.75rem", color: "#b45309", fontWeight: 600 }}>
                        Nota: {it.notas}
                    </p>
                )}
                {it.producto === NOMBRE_VENTA_LIBRE && (
                    <p style={{ margin: 0, fontSize: "0.7rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                        {it.categoria ? `(venta libre · ${it.categoria})` : "(venta libre)"}
                    </p>
                )}
            </div>
            <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--text-secondary)", whiteSpace: "nowrap", paddingTop: 2 }}>
                {horaDe(it.creado_en, zona)}
            </span>
        </div>
    )
}

export function VistaCocina({ mesas, cargando, actualizando, onActualizar }: Props) {
    const { tenant } = useTenant()
    const zona = tenant?.zona_horaria
    // Solo mesas con algo ya ordenado; las más antiguas primero (prioridad
    // de cocina). Los renglones pendientes de "Ordenar" no entran.
    const abiertas = mesas
        .filter(m => m.estado !== "Libre")
        .map(m => ({ ...m, items: (m.items ?? []).filter(it => Boolean(it.enviado_en)) }))
        .filter(m => m.items.length > 0)
        .sort((a, b) => new Date(a.abierta_en ?? 0).getTime() - new Date(b.abierta_en ?? 0).getTime())

    const totalPlatillos = abiertas.reduce(
        (a, m) => a + m.items.reduce((b, it) => b + Number(it.cantidad), 0),
        0
    )

    if (cargando) {
        return <CargandoBloque mensaje="Cargando órdenes…" tamano="lg" style={{ padding: 40 }} />
    }

    return (
        <div>
            {/* ── Encabezado: resumen + refresco manual ── */}
            <div className="card fade-up" style={{ padding: "12px 16px", marginBottom: 14, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <Icon name="ChefHat" size={20} color="var(--text-accent)" />
                <span style={{ fontWeight: 800, fontSize: "0.92rem" }}>
                    {abiertas.length === 0
                        ? "Sin órdenes abiertas"
                        : `${abiertas.length} mesa(s) · ${totalPlatillos} platillo(s) en cocina`}
                </span>
                <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                    Se actualiza solo cada 30 s
                </span>
                <button
                    onClick={onActualizar}
                    disabled={actualizando}
                    title="Actualizar ahora"
                    style={{
                        marginLeft: "auto", display: "flex", alignItems: "center", gap: 6,
                        padding: "7px 14px", borderRadius: 10, border: "1px solid var(--border-default)",
                        background: "var(--surface-sunken)", color: "var(--text-primary)",
                        fontWeight: 700, fontSize: "0.78rem",
                        cursor: actualizando ? "wait" : "pointer", opacity: actualizando ? 0.6 : 1,
                    }}
                >
                    <Icon name="RefreshCw" size={14} /> Actualizar
                </button>
            </div>

            {abiertas.length === 0 ? (
                <div style={{ textAlign: "center", padding: "60px 20px", background: "var(--surface-card)", borderRadius: 16, border: "2px dashed var(--border-subtle)" }}>
                    <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}>
                        <Icon name="ChefHat" size={56} color="var(--text-accent-alt)" />
                    </div>
                    <h2 style={{ fontSize: "1.4rem", color: "var(--text-brand)", fontWeight: 800, margin: 0 }}>
                        Todo tranquilo
                    </h2>
                    <p style={{ fontSize: "0.95rem", color: "var(--text-secondary)", fontWeight: 600, margin: "8px 0 0" }}>
                        No hay órdenes abiertas en este momento.
                    </p>
                </div>
            ) : (
                <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
                    gap: 12,
                    alignItems: "start",
                }}>
                    {abiertas.map(mesa => {
                        const estilo = ESTILO_ESTADO[mesa.estado] ?? ESTILO_ESTADO["Ocupada"]
                        const mins = minutosDesde(mesa.abierta_en)
                        return (
                            <div
                                key={mesa.id}
                                className="card fade-up"
                                style={{
                                    padding: 14,
                                    borderTop: `4px solid ${estilo.color}`,
                                    opacity: mesa.estado === "Cuenta" ? 0.75 : 1,
                                }}
                            >
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 2 }}>
                                    <p style={{ margin: 0, fontWeight: 800, fontSize: "1.05rem", color: "var(--text-primary)" }}>
                                        {mesa.nombre}
                                    </p>
                                    <span style={{
                                        fontSize: "0.6rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.5,
                                        color: estilo.color, background: estilo.bg, borderRadius: 6, padding: "2px 8px",
                                    }}>
                                        {etiquetaEstadoMesa(mesa.estado)}
                                    </span>
                                </div>
                                <p style={{
                                    margin: "0 0 10px", fontSize: "0.72rem", fontWeight: 700,
                                    color: mins >= 20 ? "#b71c1c" : "var(--text-secondary)",
                                }}>
                                    Abierta {horaDe(mesa.abierta_en, zona)} · hace {mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`}
                                </p>
                                {(mesa.items || []).map(it => (
                                    <RenglonCocina key={it.id} it={it} zona={zona} />
                                ))}
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
