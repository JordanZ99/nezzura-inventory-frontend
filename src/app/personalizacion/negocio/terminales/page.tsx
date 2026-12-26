"use client"
// ==============================================================================
// src/app/personalizacion/negocio/terminales/page.tsx
// Ajustes → Terminales y comisiones.
// ==============================================================================

import AjustesPagina from "@/components/ajustes/AjustesPagina"
import { TerminalesConfig } from "@/components/personalizacion/TerminalesConfig"

export default function TerminalesAjustesPage() {
    return (
        <AjustesPagina
            titulo="Terminales y comisiones"
            descripcion="Registra tus terminales bancarias con su tarifa real y decide si las comisiones se registran como gasto."
        >
            <TerminalesConfig />
        </AjustesPagina>
    )
}
