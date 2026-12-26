"use client"
// ==============================================================================
// src/app/personalizacion/ventas/clientes/page.tsx
// Ajustes → Cartera de clientes: interruptor maestro + datos que se piden al
// registrar (Correo, Número, Contraseña). Nombre siempre es obligatorio.
// Todo se autoguarda al instante; sin botón "Guardar configuración".
// ==============================================================================

import { useEffect, useRef, useState } from "react"
import { useTenant } from "@/contexts/TenantContext"
import { useAutoguardado } from "@/hooks/useAutoguardado"
import { useToast } from "@/components/ui/Toast"
import AjustesPagina from "@/components/ajustes/AjustesPagina"
import Switch from "@/components/ui/Switch"
import type { ClienteCampos } from "@/types"

type EstadoCampo = "obligatorio" | "opcional" | "no_pedir"

const ETIQUETAS_CAMPO: { clave: keyof ClienteCampos; label: string; hint: string }[] = [
    { clave: "email", label: "Correo", hint: "Único por cliente cuando se captura" },
    { clave: "telefono", label: "Número", hint: "Único por cliente cuando se captura" },
    { clave: "pin", label: "Contraseña", hint: "El cliente la dice en el POS para identificarse" },
]

function estadoDeCfg(cfg: { activo: boolean; requerido: boolean }): EstadoCampo {
    if (cfg.requerido) return "obligatorio"
    return cfg.activo ? "opcional" : "no_pedir"
}

function cfgDeEstado(e: EstadoCampo): { activo: boolean; requerido: boolean } {
    if (e === "obligatorio") return { activo: true, requerido: true }
    if (e === "opcional") return { activo: true, requerido: false }
    return { activo: false, requerido: false }
}

function camposDeEstados(e: Record<keyof ClienteCampos, EstadoCampo>): ClienteCampos {
    return {
        email: cfgDeEstado(e.email),
        telefono: cfgDeEstado(e.telefono),
        pin: cfgDeEstado(e.pin),
    }
}

interface CamposClientes extends Record<string, unknown> {
    clientes_activos: boolean
    cliente_campos: ClienteCampos
}

const ESTADOS_DEFAULT: Record<keyof ClienteCampos, EstadoCampo> = {
    email: "obligatorio",
    telefono: "obligatorio",
    pin: "no_pedir",
}

export default function ClientesAjustesPage() {
    const { tenant, actualizar } = useTenant()
    const { mostrarMsg } = useToast()

    const [estados, setEstados] = useState<Record<keyof ClienteCampos, EstadoCampo>>(ESTADOS_DEFAULT)
    const inicializadoPara = useRef<string | null>(null)

    useEffect(() => {
        if (!tenant || inicializadoPara.current === tenant.tenant_id) return
        inicializadoPara.current = tenant.tenant_id
        setEstados({
            email: estadoDeCfg(tenant.cliente_campos.email),
            telefono: estadoDeCfg(tenant.cliente_campos.telefono),
            pin: estadoDeCfg(tenant.cliente_campos.pin),
        })
    }, [tenant])

    const { estado, programar } = useAutoguardado<CamposClientes>(
        async cambios => { await actualizar(cambios) },
        {
            onError: err => {
                mostrarMsg(false, err instanceof Error ? err.message : "Error al guardar")
                if (tenant) {
                    setEstados({
                        email: estadoDeCfg(tenant.cliente_campos.email),
                        telefono: estadoDeCfg(tenant.cliente_campos.telefono),
                        pin: estadoDeCfg(tenant.cliente_campos.pin),
                    })
                }
            },
        },
    )

    const activo = tenant?.clientes_activos ?? false

    function toggleActivo() {
        programar({ clientes_activos: !activo }, true)
    }

    function cambiarEstado(clave: keyof ClienteCampos, valor: EstadoCampo) {
        const siguiente = { ...estados, [clave]: valor }
        setEstados(siguiente)
        programar({ cliente_campos: camposDeEstados(siguiente) }, true)
    }

    return (
        <AjustesPagina
            titulo="Cartera de clientes"
            descripcion="Organiza tu clientela, gana y canjea puntos con el POS y mide su impacto en Estadísticas → Clientes."
            estado={estado}
        >
            <div className="ajustes-seccion">
                <div className="ajustes-fila-control" style={{ flexWrap: "wrap" }}>
                    <div className="ajustes-fila-control-texto" style={{ flex: "1 1 240px" }}>
                        <p className="ajustes-fila-control-titulo">Activar cartera de clientes</p>
                        <p className="ajustes-fila-control-sub">
                            Añade el botón «Cliente» en el punto de venta y la pestaña «Clientes» en Estadísticas.
                        </p>
                    </div>
                    <Switch
                        checked={activo}
                        onChange={toggleActivo}
                        ariaLabel="Activar cartera de clientes"
                    />
                </div>
            </div>

            <div className="ajustes-seccion">
                <div>
                    <h2 className="ajustes-seccion-titulo">Datos que se piden al registrar</h2>
                    <p className="ajustes-ayuda" style={{ marginTop: 4 }}>
                        Elige qué pide el POS al crear o identificar a un cliente. El nombre siempre es obligatorio.
                    </p>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <div className="ajustes-fila-control">
                        <div className="ajustes-fila-control-texto">
                            <p className="ajustes-fila-control-titulo">Nombre</p>
                            <p className="ajustes-fila-control-sub">Cómo se muestra y saluda al cliente en el POS</p>
                        </div>
                        <span className="ajustes-ayuda" style={{ fontWeight: 700, flexShrink: 0 }}>Siempre obligatorio</span>
                    </div>

                    {ETIQUETAS_CAMPO.map(c => (
                        <label key={c.clave} className="ajustes-fila-control" style={{ flexWrap: "wrap" }}>
                            <span className="ajustes-fila-control-texto" style={{ flex: "1 1 180px" }}>
                                <span className="ajustes-fila-control-titulo" style={{ display: "block" }}>{c.label}</span>
                                <span className="ajustes-fila-control-sub" style={{ display: "block" }}>{c.hint}</span>
                            </span>
                            <select
                                className="input-primary ajustes-select-compacto"
                                value={estados[c.clave]}
                                onChange={e => cambiarEstado(c.clave, e.target.value as EstadoCampo)}
                                aria-label={`${c.label}: obligatorio, opcional o no pedir`}
                            >
                                <option value="obligatorio">Obligatorio</option>
                                <option value="opcional">Opcional</option>
                                <option value="no_pedir">No pedir</option>
                            </select>
                        </label>
                    ))}
                </div>
            </div>
        </AjustesPagina>
    )
}
