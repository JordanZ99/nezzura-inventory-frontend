"use client"
// ==============================================================================
// src/components/personalizacion/CardControlInventario.tsx
// Modo sin inventario (migración 109): apaga el rastro de stock en el POS,
// tarjetas de producto, alertas al cobrar y catálogo público. Pensado para
// negocios de menú que no registran existencias (p. ej. restaurantes).
// La config vive en tenants.controlar_inventario (default TRUE).
// ==============================================================================

import { useEffect, useState } from "react"
import Icon from "@/components/ui/Icon"
import Switch from "@/components/ui/Switch"
import { useTenant } from "@/contexts/TenantContext"
import { useToast } from "@/components/ui/Toast"

interface Props {
    cargandoTenant: boolean
}

export function CardControlInventario({ cargandoTenant }: Props) {
    const { tenant, actualizar } = useTenant()
    const { mostrarMsg } = useToast()
    const [controlar, setControlar] = useState(true)
    const [guardando, setGuardando] = useState(false)

    useEffect(() => {
        if (tenant) setControlar(tenant.controlar_inventario !== false)
    }, [tenant])

    async function cambiar() {
        if (guardando || cargandoTenant) return
        const nuevo = !controlar
        setGuardando(true)
        // Optimista: el interruptor responde de inmediato; si falla, vuelve.
        setControlar(nuevo)
        try {
            await actualizar({ controlar_inventario: nuevo })
            mostrarMsg(
                true,
                nuevo
                    ? "Control de inventario activado"
                    : "Modo sin inventario activado: se oculta el stock",
            )
        } catch (e: unknown) {
            setControlar(!nuevo)
            mostrarMsg(false, e instanceof Error ? e.message : "Error al guardar")
        } finally {
            setGuardando(false)
        }
    }

    return (
        <div className="card fade-up" style={{ padding: "24px 28px", flex: "1 1 320px", maxWidth: 460 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <Icon name="Package" size={20} color="var(--primary-mid)" />
                <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>Control de inventario</h2>
            </div>
            <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", margin: "0 0 16px", lineHeight: 1.5 }}>
                Si solo usas el menú y no registras existencias, desactívalo: se ocultan “Agotado”,
                “Quedan X” y los avisos de stock al cobrar, también en el catálogo público.
            </p>

            <div style={{
                display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12,
                padding: "10px 14px", borderRadius: 10,
                background: "var(--bg-card2)", border: "1px solid var(--border-primary)",
            }}>
                <div style={{ minWidth: 0 }}>
                    <p style={{ margin: 0, fontSize: "0.82rem", fontWeight: 700 }}>
                        Controlar inventario
                    </p>
                    <p style={{ margin: "2px 0 0", fontSize: "0.7rem", color: "var(--text-muted)", fontWeight: 600 }}>
                        {controlar
                            ? "Encendido: se muestra el stock y se avisa si falta"
                            : "Apagado: el menú no muestra stock ni agotados"}
                    </p>
                </div>
                <Switch
                    checked={controlar}
                    onChange={() => void cambiar()}
                    disabled={guardando || cargandoTenant}
                    ariaLabel="Controlar inventario"
                />
            </div>
        </div>
    )
}
