// src/lib/temas.ts
// =================
// Claves canónicas de los temas del gestor y utilidades para leerlos.
// 'midnightBlack' fue renombrado a 'midnightSlate' (el tema es teal/índigo,
// sin negro puro); los valores antiguos se normalizan al leerlos.

const TEMAS_LEGADO: Record<string, string> = {
    midnightBlack: "midnightSlate",
    // 'dorado-ladrillo' se renombró a 'golden-grill' y 'blackGrill' se retiró:
    // se normalizan al leer para no romper temas guardados en BD/localStorage/cookie.
    "dorado-ladrillo": "golden-grill",
    blackGrill: "golden-grill",
};

export const TEMAS_GESTOR = ["default", "midnightSlate", "strawberry", "cozyYellow", "botanical", "cottonCandy", "golden-grill", "coffe-brown"];

/** Metadatos de cada tema del GESTOR (no del catálogo público) para el selector
 *  de Ajustes → Apariencia y el resumen de la raíz. El gradiente coincide con
 *  la paleta definida en globals.css para cada data-theme. */
export interface TemaGestorInfo {
    clave: string;
    nombre: string;
    gradiente: string;
}

export const TEMAS_INFO: TemaGestorInfo[] = [
    { clave: "default", nombre: "Steel Slate", gradiente: "linear-gradient(135deg, #6f7375 0%, #5e87a4 100%)" },
    { clave: "midnightSlate", nombre: "Midnight Slate", gradiente: "linear-gradient(135deg, #1f2321 0%, #1e6456 100%)" },
    { clave: "strawberry", nombre: "Strawberry Pink", gradiente: "linear-gradient(135deg, #f33376 0%, #fa30df 100%)" },
    { clave: "cozyYellow", nombre: "Cozy Yellow", gradiente: "linear-gradient(135deg, #FEED90 0%, #D5553F 100%)" },
    { clave: "botanical", nombre: "Botanic Green", gradiente: "linear-gradient(135deg, #24a85b 0%, #5ec967 100%)" },
    { clave: "cottonCandy", nombre: "Cotton Candy", gradiente: "linear-gradient(135deg, #f472b6 0%, #7dd3fc 100%)" },
    { clave: "golden-grill", nombre: "Golden Grill", gradiente: "linear-gradient(135deg, #0a0908 0%, #c9973f 100%)" },
    { clave: "coffe-brown", nombre: "Coffe brown", gradiente: "linear-gradient(135deg, #170e0a 0%, #ff7a4d 100%)" },
];

/** Nombre legible de un tema del gestor a partir de su clave guardada. */
export function nombreTemaGestor(clave: string | null | undefined): string {
    const normalizada = normalizarTema(clave);
    return TEMAS_INFO.find(t => t.clave === normalizada)?.nombre ?? "Steel Slate";
}

export function normalizarTema(tema: string | null | undefined): string {
    if (!tema) return "default";
    return TEMAS_LEGADO[tema] ?? tema;
}

export function obtenerTemaGestor(): string {
    if (typeof window === "undefined") return "default";
    try {
        return normalizarTema(localStorage.getItem("tema"));
    } catch {
        return "default";
    }
}
