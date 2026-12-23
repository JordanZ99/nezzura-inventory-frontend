// ==============================================================================
// src/hooks/useNombreCatalogo.ts
// Hook para componentes del gestor: devuelve "Menú"/"menú" en restaurante y
// "Catálogo"/"catálogo" en tienda/servicios.
// ==============================================================================

import { useTenant } from "@/contexts/TenantContext"
import { esGiroRestaurante, nombreCatalogo, nombreCatalogoMin } from "@/lib/nombre-catalogo"

export function useNombreCatalogo() {
    const { tenant } = useTenant()
    return {
        esRestaurante: esGiroRestaurante(tenant?.giro),
        /** "Menú" | "Catálogo" */
        Nombre: nombreCatalogo(tenant?.giro),
        /** "menú" | "catálogo" */
        nombreMin: nombreCatalogoMin(tenant?.giro),
    }
}
