// ==============================================================================
// src/components/estadisticas/crm/tipos.ts
// Tipos y constantes compartidas por las sub-vistas del CRM.
// ==============================================================================

import type { TipoInteraccion } from "@/types"

export interface FormCliente {
    nombre: string
    email: string
    telefono: string
    pin: string
    notas: string
    /** YYYY-MM-DD o "" (sin cumpleaños). Se envía tal cual ("" borra en el backend). */
    cumpleanos: string
    /** Canal/campaña de adquisición. */
    origen: string
}

export const FORM_VACIO: FormCliente = {
    nombre: "",
    email: "",
    telefono: "",
    pin: "",
    notas: "",
    cumpleanos: "",
    origen: "",
}

export const META_INTERACCION: Record<TipoInteraccion, { label: string; icon: string; color: string }> = {
    nota: { label: "Nota", icon: "FileText", color: "var(--primary-alter)" },
    llamada: { label: "Llamada", icon: "Phone", color: "var(--chart-2, #22c55e)" },
    visita: { label: "Visita", icon: "MapPin", color: "var(--primary-dark)" },
    promo: { label: "Promo", icon: "Megaphone", color: "var(--chart-4, #f59e0b)" },
}

export type SubTabCRM = "clientes" | "fidelizacion" | "valor"
