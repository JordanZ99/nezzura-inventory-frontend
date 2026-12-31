"use client"
// ==============================================================================
// src/app/personalizacion/negocio/horario/page.tsx
// Ajustes → Horario y descanso: zona horaria IANA del negocio (día contable de
// ventas, gastos y cortes) y días en que NO abre (los descuenta el análisis
// inteligente). Ambos se autoguardan al instante.
// ==============================================================================

import { useEffect, useMemo, useRef, useState } from "react"
import { useTenant } from "@/contexts/TenantContext"
import { useAutoguardado } from "@/hooks/useAutoguardado"
import { useToast } from "@/components/ui/Toast"
import AjustesPagina from "@/components/ajustes/AjustesPagina"
import Icon from "@/components/ui/Icon"

/** Días de la semana en orden natural; sin acento (mismas claves del backend). */
const DIAS_SEMANA: { valor: string; etiqueta: string }[] = [
    { valor: "lunes", etiqueta: "Lun" },
    { valor: "martes", etiqueta: "Mar" },
    { valor: "miercoles", etiqueta: "Mié" },
    { valor: "jueves", etiqueta: "Jue" },
    { valor: "viernes", etiqueta: "Vie" },
    { valor: "sabado", etiqueta: "Sáb" },
    { valor: "domingo", etiqueta: "Dom" },
]

// Zonas IANA curadas (las más relevantes para negocios de LATAM + referencia).
const GRUPOS_ZONAS: { grupo: string; zonas: string[] }[] = [
    {
        grupo: "México",
        zonas: [
            "America/Cancun", "America/Mexico_City", "America/Merida", "America/Monterrey",
            "America/Matamoros", "America/Reynosa", "America/Tijuana", "America/Mazatlan",
            "America/Chihuahua", "America/Ojinaga", "America/Ciudad_Juarez", "America/Hermosillo",
            "America/Bahia_Banderas",
        ],
    },
    {
        grupo: "Centroamérica y Caribe",
        zonas: [
            "America/Guatemala", "America/Belize", "America/El_Salvador", "America/Tegucigalpa",
            "America/Managua", "America/Costa_Rica", "America/Panama", "America/Havana",
            "America/Jamaica", "America/Santo_Domingo", "America/Puerto_Rico",
        ],
    },
    {
        grupo: "Sudamérica",
        zonas: [
            "America/Bogota", "America/Caracas", "America/Guayaquil", "America/Lima",
            "America/La_Paz", "America/Santiago", "America/Asuncion", "America/Montevideo",
            "America/Argentina/Buenos_Aires", "America/Sao_Paulo",
        ],
    },
    {
        grupo: "Norteamérica",
        zonas: [
            "America/New_York", "America/Chicago", "America/Denver", "America/Phoenix",
            "America/Los_Angeles", "America/Anchorage", "America/Toronto", "America/Vancouver",
        ],
    },
    { grupo: "Europa", zonas: ["Europe/Madrid", "Europe/Canary"] },
    { grupo: "Otro", zonas: ["UTC"] },
]

/** Etiqueta de UTC offset de una zona IANA (ej. "GMT-5"). "" si el navegador no soporta. */
function etiquetaOffset(zona: string): string {
    try {
        const partes = new Intl.DateTimeFormat("en-US", { timeZone: zona, timeZoneName: "shortOffset" })
            .formatToParts(new Date())
        return partes.find(p => p.type === "timeZoneName")?.value ?? ""
    } catch {
        return ""
    }
}

/** Hora actual formateada en la zona indicada (es-MX, 12h). */
function horaEnZona(zona: string): string {
    try {
        return new Intl.DateTimeFormat("es-MX", {
            timeZone: zona, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true,
        }).format(new Date())
    } catch {
        return "—"
    }
}

function ordenarDias(dias: string[]): string[] {
    const orden = DIAS_SEMANA.map(d => d.valor)
    return [...dias].sort((a, b) => orden.indexOf(a) - orden.indexOf(b))
}

interface CamposHorario extends Record<string, unknown> {
    zona_horaria: string
    dias_cerrados: string[]
}

export default function HorarioAjustesPage() {
    const { tenant, actualizar } = useTenant()
    const { mostrarMsg } = useToast()

    const [zona, setZona] = useState("America/Cancun")
    const [diasCerrados, setDiasCerrados] = useState<string[]>([])
    const [reloj, setReloj] = useState(() => horaEnZona("America/Cancun"))
    const inicializadoPara = useRef<string | null>(null)

    useEffect(() => {
        if (!tenant || inicializadoPara.current === tenant.tenant_id) return
        inicializadoPara.current = tenant.tenant_id
        setZona(tenant.zona_horaria || "America/Cancun")
        setDiasCerrados(Array.isArray(tenant.dias_cerrados) ? tenant.dias_cerrados : [])
    }, [tenant])

    const { estado, programar } = useAutoguardado<CamposHorario>(
        async cambios => { await actualizar(cambios) },
        {
            onError: err => {
                mostrarMsg(false, err instanceof Error ? err.message : "Error al guardar")
                // Revertir a lo último persistido en el servidor/local.
                setZona(tenant?.zona_horaria || "America/Cancun")
                setDiasCerrados(Array.isArray(tenant?.dias_cerrados) ? tenant.dias_cerrados : [])
            },
        },
    )

    // Reloj vivo: la hora del NEGOCIO en la zona seleccionada (no la del dispositivo).
    useEffect(() => {
        setReloj(horaEnZona(zona))
        const t = setInterval(() => setReloj(horaEnZona(zona)), 1000)
        return () => clearInterval(t)
    }, [zona])

    const opciones = useMemo(() =>
        GRUPOS_ZONAS.map(g => ({
            grupo: g.grupo,
            zonas: g.zonas.map(z => ({ valor: z, offset: etiquetaOffset(z) })),
        })), [])

    const zonaExtra = !GRUPOS_ZONAS.some(g => g.zonas.includes(zona))

    function cambiarZona(nueva: string) {
        setZona(nueva)
        programar({ zona_horaria: nueva }, true)
    }

    function toggleDia(dia: string) {
        const nuevos = diasCerrados.includes(dia)
            ? diasCerrados.filter(d => d !== dia)
            : ordenarDias([...diasCerrados, dia])
        setDiasCerrados(nuevos)
        programar({ dias_cerrados: nuevos }, true)
    }

    return (
        <AjustesPagina
            titulo="Horario y descanso"
            descripcion="La zona horaria define el día contable de ventas, gastos y cortes de caja, sin importar desde qué dispositivo o país se revise el sistema."
            estado={estado}
        >
            <div className="ajustes-seccion">
                <h2 className="ajustes-seccion-titulo">Zona horaria del negocio</h2>
                <label className="ajustes-campo">
                    <span className="ajustes-etiqueta">Zona horaria</span>
                    <select className="input-primary" value={zona} onChange={e => cambiarZona(e.target.value)}>
                        {zonaExtra && <option value={zona}>{zona}</option>}
                        {opciones.map(g => (
                            <optgroup key={g.grupo} label={g.grupo}>
                                {g.zonas.map(z => (
                                    <option key={z.valor} value={z.valor}>
                                        {z.valor}{z.offset ? ` (${z.offset})` : ""}
                                    </option>
                                ))}
                            </optgroup>
                        ))}
                    </select>
                </label>

                <div className="ajustes-fila-control">
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
                        <Icon name="Clock" size={20} color="var(--text-accent)" />
                        <span>
                            <span className="ajustes-fila-control-titulo" style={{ display: "block" }}>Hora en tu negocio</span>
                            <span className="ajustes-fila-control-sub" style={{ display: "block", fontVariantNumeric: "tabular-nums", fontSize: "1rem", fontWeight: 800, color: "var(--text-primary)" }}>
                                {reloj}
                            </span>
                        </span>
                    </span>
                    <span className="ajustes-ayuda" style={{ textAlign: "right" }}>
                        {zona}<br />{etiquetaOffset(zona)}
                    </span>
                </div>
            </div>

            <div className="ajustes-seccion">
                <div>
                    <h2 className="ajustes-seccion-titulo">Días de descanso</h2>
                    <p className="ajustes-ayuda" style={{ marginTop: 4 }}>
                        Los días en que NO abres. El análisis inteligente los descuenta al buscar tu día más flojo y nunca sugiere promos ahí.
                    </p>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {DIAS_SEMANA.map(d => {
                        const activo = diasCerrados.includes(d.valor)
                        return (
                            <button
                                key={d.valor}
                                type="button"
                                onClick={() => toggleDia(d.valor)}
                                aria-pressed={activo}
                                style={{
                                    padding: "9px 16px", borderRadius: 999, minHeight: 40,
                                    cursor: "pointer",
                                    fontSize: "0.84rem", fontWeight: 800, transition: "all 0.15s",
                                    border: `1.5px solid ${activo ? "var(--border-accent)" : "var(--border-default)"}`,
                                    background: activo ? "var(--primary-soft)" : "var(--surface-sunken)",
                                    color: activo ? "var(--text-brand)" : "var(--text-secondary)",
                                }}
                            >
                                {d.etiqueta}
                            </button>
                        )
                    })}
                </div>
                <p className="ajustes-ayuda">
                    {diasCerrados.length === 0
                        ? "Abre los 7 días — no hay días de descanso marcados."
                        : `Sin abrir: ${DIAS_SEMANA.filter(d => diasCerrados.includes(d.valor)).map(d => d.etiqueta).join(", ")}.`}
                </p>
            </div>
        </AjustesPagina>
    )
}
