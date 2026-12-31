"use client"
// ==============================================================================
// src/app/personalizacion/respaldo/page.tsx
// Ajustes → Almacenamiento y respaldo: medidor de cuota (nube), acceso al
// gestor de espacio y descarga del respaldo de datos. El Tenant ID queda en
// "Información técnica" (details) para soporte, fuera del flujo normal.
// ==============================================================================

import Link from "next/link"
import { useTenant } from "@/contexts/TenantContext"
import { useAlmacenamiento } from "@/hooks/useAlmacenamiento"
import { useRespaldo } from "@/hooks/useRespaldo"
import { useModoApp } from "@/hooks/useModoApp"
import { fmtPeso } from "@/lib/api/almacenamiento"
import AjustesPagina from "@/components/ajustes/AjustesPagina"
import Icon from "@/components/ui/Icon"

export default function RespaldoAjustesPage() {
    const { tenant } = useTenant()
    const { cargando: cargandoModo, modoLocal } = useModoApp()
    const { data: uso } = useAlmacenamiento()
    const { descargando, descargarJson, descargarExcel } = useRespaldo()

    const pct = uso ? Math.min(100, Math.max(0, uso.porcentaje)) : 0
    const colorBarra = uso
        ? (uso.excedido || pct >= 95 ? "var(--status-error-main)" : pct >= 80 ? "var(--status-warning-main)" : "var(--status-success-main)")
        : "var(--status-success-main)"

    return (
        <AjustesPagina
            titulo="Almacenamiento y respaldo"
            descripcion="Consulta tu espacio, gestiona tus imágenes y descarga una copia de tus datos."
        >
            {uso && (
                <div className="ajustes-seccion">
                    <h2 className="ajustes-seccion-titulo">Espacio de almacenamiento</h2>
                    <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, marginBottom: 8 }}>
                            <span style={{ fontSize: "0.9rem", fontWeight: 700, color: "var(--text-primary)" }}>
                                {fmtPeso(uso.bytes_usados)}{" "}
                                <span style={{ fontWeight: 500, color: "var(--text-secondary)" }}>
                                    de {fmtPeso(uso.limite_bytes)} · plan {uso.nombre}
                                </span>
                            </span>
                            <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--text-secondary)" }}>{Math.round(pct)}%</span>
                        </div>
                        <div
                            role="progressbar"
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={Math.round(pct)}
                            aria-label="Uso de almacenamiento"
                            style={{ height: 8, borderRadius: 4, background: "var(--border-subtle)", overflow: "hidden" }}
                        >
                            <div style={{ width: `${pct}%`, height: "100%", borderRadius: 4, background: colorBarra, transition: "width 0.4s ease" }} />
                        </div>
                        {uso.excedido && (
                            <p className="ajustes-error" style={{ marginTop: 8 }}>
                                Tu espacio está lleno: libera imágenes desde el gestor de espacio o mejora a Plus.
                            </p>
                        )}
                    </div>
                    <Link
                        href="/almacenamiento"
                        className="btn-primary"
                        style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, textDecoration: "none" }}
                    >
                        Gestionar espacio
                        <Icon name="ChevronRight" size={16} color="var(--text-on-brand)" />
                    </Link>
                </div>
            )}

            <div className="ajustes-seccion">
                <h2 className="ajustes-seccion-titulo">Descargar tus datos</h2>
                <p className="ajustes-ayuda">
                    Descarga una copia completa de tu negocio. El respaldo JSON sirve para conservar o migrar
                    tus datos; el archivo de Excel te permite revisarlos en una hoja de cálculo.
                </p>
                <div className="ajustes-grid ajustes-grid--2">
                    <button
                        type="button"
                        className="btn-primary"
                        onClick={() => void descargarJson()}
                        disabled={descargando !== null}
                        style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "11px 16px" }}
                    >
                        <Icon name="Download" size={16} color="var(--text-on-brand)" />
                        {descargando === "json" ? "Descargando…" : "Descargar respaldo (JSON)"}
                    </button>
                    <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => void descargarExcel()}
                        disabled={descargando !== null}
                        style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "11px 16px" }}
                    >
                        <Icon name="FileSpreadsheet" size={16} />
                        {descargando === "xlsx"
                            ? "Descargando…"
                            : `Descargar Excel (${!cargandoModo && modoLocal ? "CSV" : "XLSX"})`}
                    </button>
                </div>
                {!cargandoModo && modoLocal && (
                    <p className="ajustes-ayuda">
                        En este modo los respaldos se generan desde los datos guardados en este dispositivo.
                    </p>
                )}
            </div>

            {tenant?.tenant_id && (
                <div className="ajustes-seccion" style={{ marginBottom: 0 }}>
                    <details>
                        <summary style={{ cursor: "pointer", fontSize: "0.84rem", fontWeight: 700, color: "var(--text-secondary)" }}>
                            Información técnica
                        </summary>
                        <div className="ajustes-campo" style={{ marginTop: 12 }}>
                            <span className="ajustes-etiqueta">Identificador del negocio (Tenant ID)</span>
                            <code style={{ fontFamily: "monospace", fontSize: "0.78rem", color: "var(--text-primary)", wordBreak: "break-all" }}>
                                {tenant.tenant_id}
                            </code>
                            <p className="ajustes-ayuda">Úsalo si soporte te pide identificar tu cuenta.</p>
                        </div>
                    </details>
                </div>
            )}
        </AjustesPagina>
    )
}
