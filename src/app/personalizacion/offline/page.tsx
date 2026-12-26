"use client"
// ==============================================================================
// src/app/personalizacion/offline/page.tsx
// Ajustes → Modo offline: estado de la copia local de este dispositivo,
// activación, sincronización y vuelta a la nube. La lógica vive en
// CardModoOffline (ya no como tarjeta dentro del grid de Negocio).
// ==============================================================================

import AjustesPagina from "@/components/ajustes/AjustesPagina"
import { CardModoOffline } from "@/components/personalizacion/CardModoOffline"
import { CargandoBloque } from "@/components/ui/Loader"
import { useModoApp } from "@/hooks/useModoApp"

export default function OfflineAjustesPage() {
    const { cargando, esDemo } = useModoApp()

    return (
        <AjustesPagina
            titulo="Modo offline"
            descripcion="Estado de la copia local y la sincronización con la nube en este dispositivo."
        >
            {cargando ? (
                <div className="ajustes-seccion">
                    <CargandoBloque mensaje="Revisando este dispositivo…" tamano="md" />
                </div>
            ) : esDemo ? (
                <div className="ajustes-seccion" style={{ marginBottom: 0 }}>
                    <p className="ajustes-ayuda">
                        La cuenta demo ya funciona de forma local; el modo offline híbrido no aplica aquí.
                    </p>
                </div>
            ) : (
                <CardModoOffline />
            )}
        </AjustesPagina>
    )
}
