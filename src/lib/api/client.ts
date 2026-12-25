import { supabase } from "@/lib/supabase"
import { API_URL } from "@/lib/config"
import type { RangoFechas } from "@/types"
import { obtenerModo } from "@/lib/local/modo"
import {
    CABECERA_SESION_EMPLEADO,
    leerTokenEmpleado,
    limpiarSesionEmpleadoLocal,
    notificarSesionEmpleadoPerdida,
    tenantIdDelJwt,
} from "@/lib/sesion-empleado"

// Alias histórico para los módulos que ya importan BASE_URL desde la API.
export const BASE_URL = API_URL

/**
 * Obtiene el JWT de Supabase y, si hay una sesión de empleado guardada para
 * ese tenant, también su token opaco (`X-Empleado-Sesion`). El backend ignora
 * la cabecera cuando `modo_empleados` está apagado; encendido, la exige en
 * todos los endpoints de negocio.
 */
export async function getAuthHeaders(): Promise<Record<string, string>> {
    // La cuenta demo es 100 % local: nunca debe adjuntar el JWT real de una
    // sesión Supabase que estuviera abierta en el mismo navegador.
    if (obtenerModo() === "demo") return {}
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (!token) return {}
    const headers: Record<string, string> = { Authorization: `Bearer ${token}` }
    const tenantId = tenantIdDelJwt(token)
    const tokenEmpleado = tenantId ? leerTokenEmpleado(tenantId) : null
    if (tokenEmpleado) headers[CABECERA_SESION_EMPLEADO] = tokenEmpleado
    return headers
}

const CODIGOS_SESION_EMPLEADO = new Set([
    "SESION_EMPLEADO_REQUERIDA",
    "SESION_EMPLEADO_EXPIRADA",
])

/**
 * Si el backend rechazó una sesión de empleado que sí estaba guardada, limpia
 * token/snapshot y avisa a EmpleadoContext. Si no había token (p. ej. sesión
 * de bootstrap en memoria), no hace nada: esa ventana no debe cerrarse sola.
 */
function manejarSesionEmpleadoPerdida(
    status: number,
    codigo: string | undefined,
    authHeader: string | undefined,
): void {
    if (status !== 401 || !codigo || !CODIGOS_SESION_EMPLEADO.has(codigo)) return
    const jwt = authHeader?.replace(/^Bearer\s+/i, "")
    const tenantId = tenantIdDelJwt(jwt)
    if (!tenantId) return
    if (!leerTokenEmpleado(tenantId)) return
    limpiarSesionEmpleadoLocal(tenantId)
    notificarSesionEmpleadoPerdida()
}

/**
 * Error de la API con metadatos del cuerpo de respuesta (status, codigo,
 * sqlstate) y del límite de tráfico 429 (bucket, motivo, reintentar_en).
 */
export class ApiError extends Error {
    status?: number
    codigo?: string
    sqlstate?: string
    bucket?: string
    motivo?: string
    /** Segundos sugeridos por Retry-After / cuerpo del 429 LIMITE_TRAFICO. */
    reintentar_en?: number
    limite_minuto?: number | null
    limite_dia?: number | null

    constructor(
        mensaje: string,
        detalles: {
            status?: number; codigo?: string; sqlstate?: string;
            bucket?: string; motivo?: string; reintentar_en?: number;
            limite_minuto?: number | null; limite_dia?: number | null;
        } = {},
    ) {
        super(mensaje)
        this.name = "ApiError"
        Object.assign(this, detalles)
    }
}

/**
 * Convierte el campo 'detail' de FastAPI (string, lista de validación o
 * objeto) en texto legible. Sin esto, un 422 de validación muestra
 * "[object Object]" en el toast de error.
 */
function detalleATexto(detalle: unknown): string | undefined {
    if (typeof detalle === "string" || typeof detalle === "number") return String(detalle)
    if (Array.isArray(detalle)) {
        // FastAPI 422: [{loc: [...], msg: "...", type: "..."}, ...]
        const partes = detalle.map(item => {
            if (typeof item === "string") return item
            if (item && typeof item === "object" && "msg" in item) {
                const { msg, loc } = item as { msg?: string; loc?: unknown }
                const donde = Array.isArray(loc) ? loc.slice(1).join(".") : ""
                return `${msg || JSON.stringify(item)}${donde ? ` (campo: ${donde})` : ""}`
            }
            return JSON.stringify(item)
        })
        return partes.join("; ")
    }
    if (detalle && typeof detalle === "object") return JSON.stringify(detalle)
    return undefined
}

export async function request<T = unknown>(path: string, options: RequestInit = {}): Promise<T> {
    if (obtenerModo() === "demo") {
        throw new ApiError("Esta función no está disponible en la cuenta demo (100 % local).", { status: 0 })
    }
    const authHeaders = await getAuthHeaders()
    let res: Response
    try {
        res = await fetch(`${BASE_URL}${path}`, {
            ...options,
            headers: {
                "Content-Type": "application/json",
                ...authHeaders,
                ...options.headers,
            },
        })
    } catch (e) {
        // "Failed to fetch" del navegador (servidor caído, reinicio de deploy,
        // sin internet): mensaje claro en vez del crudo TypeError.
        throw new ApiError(
            "No se pudo conectar con el servidor — espera unos segundos e intenta de nuevo",
            { status: 0 },
        )
    }
    if (!res.ok) {
        let errStr = "Error en la petición"
        let codigo: string | undefined
        let sqlstate: string | undefined
        let bucket: string | undefined
        let motivo: string | undefined
        let reintentarEn: number | undefined
        let limiteMinuto: number | null | undefined
        let limiteDia: number | null | undefined
        try {
            const err = await res.json()
            errStr = detalleATexto(err.detail) || err.mensaje || JSON.stringify(err)
            codigo = err.codigo
            sqlstate = err.sqlstate
            bucket = err.bucket
            motivo = err.motivo
            if (typeof err.reintentar_en === "number") reintentarEn = err.reintentar_en
            if (err.limite_minuto !== undefined) limiteMinuto = err.limite_minuto
            if (err.limite_dia !== undefined) limiteDia = err.limite_dia
        } catch {
            // ignore
        }
        // 429: si el cuerpo no trae los segundos, respetar la cabecera estándar.
        if (reintentarEn === undefined) {
            const retryAfter = res.headers.get("Retry-After")
            if (retryAfter && /^\d+$/.test(retryAfter.trim())) reintentarEn = Number(retryAfter)
        }
        manejarSesionEmpleadoPerdida(res.status, codigo, authHeaders.Authorization)
        throw new ApiError(errStr, {
            status: res.status, codigo, sqlstate,
            bucket, motivo, reintentar_en: reintentarEn,
            limite_minuto: limiteMinuto, limite_dia: limiteDia,
        })
    }
    return res.json()
}

/** Agrega pares clave/valor como querystring, omitiendo vacíos. */
export function conQuery(path: string, params: Record<string, string | number | boolean | undefined | null>): string {
    const qs = new URLSearchParams()
    for (const [clave, valor] of Object.entries(params)) {
        if (valor === undefined || valor === null || valor === "") continue
        qs.set(clave, String(valor))
    }
    const s = qs.toString()
    return s ? `${path}${path.includes("?") ? "&" : "?"}${s}` : path
}

/** Agrega ?desde/?hasta a un path solo cuando el rango trae límites. */
export function conRango(path: string, rango?: RangoFechas): string {
    return conQuery(path, { desde: rango?.desde, hasta: rango?.hasta })
}

/**
 * Llama al endpoint público del catálogo (NO requiere autenticación).
 */
export async function fetchCatalogoPublico<T = unknown>(slug: string): Promise<T> {
    const res = await fetch(`${BASE_URL}/public/catalogo/${encodeURIComponent(slug)}`)
    if (!res.ok) {
        let errStr = "Error al cargar el catálogo"
        try {
            const err = await res.json()
            errStr = detalleATexto(err.detail) || JSON.stringify(err)
        } catch {
            // ignore
        }
        throw new Error(errStr)
    }
    return res.json()
}

/**
 * Descarga la traducción del contenido de un catálogo público (JSON por
 * idioma). Público, sin JWT; el slug resuelve el tenant en el backend.
 */
export async function fetchTraduccionCatalogo<T = unknown>(slug: string, idioma: string): Promise<T> {
    const res = await fetch(
        `${BASE_URL}/public/catalogo/${encodeURIComponent(slug)}/traduccion/${encodeURIComponent(idioma)}`
    )
    if (!res.ok) {
        let errStr = "Error al cargar la traducción"
        try {
            const err = await res.json()
            errStr = detalleATexto(err.detail) || JSON.stringify(err)
        } catch {
            // ignore
        }
        throw new Error(errStr)
    }
    return res.json()
}

/**
 * Nombre de archivo que envía el servidor en Content-Disposition (con fallback).
 */
function nombreArchivoDescarga(header: string | null, fallback: string): string {
    if (!header) return fallback
    const m = header.match(/filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i)
    if (m) {
        const nombre = m[1] || m[2]
        if (nombre) return nombre.trim()
    }
    return fallback
}

/**
 * Descarga un archivo del backend con el token de sesión.
 */
async function descargarArchivo(path: string, fallback: string): Promise<void> {
    if (obtenerModo() === "demo") {
        throw new Error("Esta función no está disponible en la cuenta demo (100 % local).")
    }
    const authHeaders = await getAuthHeaders()
    let res: Response
    try {
        res = await fetch(`${BASE_URL}${path}`, { headers: authHeaders })
    } catch {
        throw new Error("No se pudo conectar con el servidor — espera unos segundos e intenta de nuevo")
    }
    if (!res.ok) {
        let detail = "Error al descargar"
        let codigo: string | undefined
        try {
            const err = await res.json()
            detail = detalleATexto(err.detail) || err.mensaje || detail
            codigo = typeof err.codigo === "string" ? err.codigo : undefined
        } catch {
            // ignore
        }
        manejarSesionEmpleadoPerdida(res.status, codigo, authHeaders.Authorization)
        throw new ApiError(detail, { status: res.status, codigo })
    }
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = nombreArchivoDescarga(res.headers.get("Content-Disposition"), fallback)
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
}

export async function descargarDatosJson(): Promise<void> {
    await descargarArchivo(
        "/export/json",
        `nezzura-respaldo-${new Date().toISOString().slice(0, 10)}.json`
    )
}

export async function descargarDatosXlsx(): Promise<void> {
    await descargarArchivo(
        "/export/xlsx",
        `nezzura-respaldo-${new Date().toISOString().slice(0, 10)}.xlsx`
    )
}

/**
 * Respaldo COMPLETO (migración 071, Fase B): ZIP con los datos (JSON) y
 * todas las fotos del tenant. Es la "descarga tu copia de seguridad" del
 * flujo de límite de almacenamiento.
 */
export async function descargarRespaldoCompleto(): Promise<void> {
    await descargarArchivo(
        "/export/respaldo",
        `nezzura-respaldo-completo-${new Date().toISOString().slice(0, 10)}.zip`
    )
}
