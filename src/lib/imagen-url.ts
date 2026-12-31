// ==============================================================================
// src/lib/imagen-url.ts
// Resolución ÚNICA de URLs de imagen para el gestor y el catálogo público.
//
// Tres orígenes conviven en la app:
//   - URLs absolutas (Cloudinary, data URLs de fotos locales, blob:): intactas.
//   - Rutas raíz del propio frontend (`/demo/productos/*.webp`): same-origin;
//     antes los catálogos les anteponían API_URL y fallaban con 401/ORB.
//   - Rutas relativas del backend (`productos/archivo.jpg`): se les antepone
//     API_URL como siempre.
// ==============================================================================

import { API_URL } from "@/lib/config"

export function resolverUrlImagen(url: string | null | undefined): string {
    const valor = (url || "").trim()
    if (!valor) return ""
    if (/^(https?:|data:|blob:)/i.test(valor)) return valor
    if (valor.startsWith("/")) return valor
    return `${API_URL}/${valor.replace(/^\/+/, "")}`
}
