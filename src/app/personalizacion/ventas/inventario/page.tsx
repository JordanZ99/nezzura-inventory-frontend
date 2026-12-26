"use client"
// ==============================================================================
// src/app/personalizacion/ventas/inventario/page.tsx
// Ajustes → Control de inventario: modo sin inventario (migración 109).
// Un solo interruptor con guardado inmediato y estado visible en cabecera.
// ==============================================================================

import { useTenant } from "@/contexts/TenantContext"
import { useAutoguardado } from "@/hooks/useAutoguardado"
import { useToast } from "@/components/ui/Toast"
import AjustesPagina from "@/components/ajustes/AjustesPagina"
import Switch from "@/components/ui/Switch"

interface CamposInventario extends Record<string, unknown> {
    controlar_inventario: boolean
}

export default function InventarioAjustesPage() {
    const { tenant, actualizar } = useTenant()
    const { mostrarMsg } = useToast()

    const { estado, programar } = useAutoguardado<CamposInventario>(
        async cambios => { await actualizar(cambios) },
        { onError: err => mostrarMsg(false, err instanceof Error ? err.message : "Error al guardar") },
    )

    const controlar = tenant?.controlar_inventario !== false

    return (
        <AjustesPagina
            titulo="Control de inventario"
            descripcion="Decide si tu negocio lleva existencias o si trabajas solo con un menú sin stock."
            estado={estado}
        >
            <div className="ajustes-seccion">
                <div className="ajustes-fila-control" style={{ flexWrap: "wrap" }}>
                    <div className="ajustes-fila-control-texto" style={{ flex: "1 1 240px" }}>
                        <p className="ajustes-fila-control-titulo">Controlar inventario</p>
                        <p className="ajustes-fila-control-sub">
                            {controlar
                                ? "Encendido: se muestra el stock y se avisa cuando falta."
                                : "Apagado: el menú no muestra stock ni productos agotados."}
                        </p>
                    </div>
                    <Switch
                        checked={controlar}
                        onChange={() => programar({ controlar_inventario: !controlar }, true)}
                        ariaLabel="Controlar inventario"
                    />
                </div>
                <p className="ajustes-ayuda">
                    Si solo usas el menú y no registras existencias, desactívalo: se ocultan “Agotado”,
                    “Quedan X” y los avisos de stock al cobrar, también en el catálogo público. Las ventas
                    y los productos siguen funcionando igual; solo dejan de mover lotes.
                </p>
            </div>
        </AjustesPagina>
    )
}
