// ==============================================================================
// src/app/api/demo-seed/route.ts
// [TEMPORAL] Guarda los cambios de la demo en la seed (solo `next dev`).
//
// Recibe el snapshot capturado por SyncSeedDemo (perfil, categorías y
// productos) y lo escribe en src/lib/local/demo/seed.overrides.json. Ese JSON
// se importa en seed.ts y alimenta tanto `sembrarDemo` como el catálogo
// `/catalogo/demo`. Las imágenes en data URL del perfil (logo y banners del
// catálogo) se extraen a public/demo/catalogo para no inflar el bundle.
// En producción (Vercel) el filesystem es de solo lectura, así que la ruta
// responde 404 y el cliente lo ignora sin ruido.
// ==============================================================================

import { NextResponse } from "next/server"
import fs from "node:fs/promises"
import path from "node:path"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const MAX_BYTES = 8 * 1024 * 1024
const DIR_CATALOGO_DEMO = path.join(process.cwd(), "public", "demo", "catalogo")
const EXT_IMAGEN: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/avif": "avif",
}

function rutaOverrides(): string {
    return path.join(process.cwd(), "src", "lib", "local", "demo", "seed.overrides.json")
}

/** Guarda un data URL de imagen en public/demo/catalogo y devuelve su ruta pública. */
async function guardarImagenDataUrl(valor: unknown, nombreBase: string): Promise<string | null> {
    if (typeof valor !== "string" || !valor.startsWith("data:image/")) return null
    const m = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(valor)
    if (!m) return null
    const ext = EXT_IMAGEN[m[1].toLowerCase()]
    if (!ext) return null
    const buffer = Buffer.from(m[2], "base64")
    if (!buffer.length) return null
    const nombre = `${nombreBase.replace(/[^a-z0-9_-]/gi, "-").toLowerCase()}.${ext}`
    await fs.mkdir(DIR_CATALOGO_DEMO, { recursive: true })
    const destino = path.join(DIR_CATALOGO_DEMO, nombre)
    let actual: Buffer | null = null
    try {
        actual = await fs.readFile(destino)
    } catch {
        actual = null
    }
    if (!actual || !actual.equals(buffer)) await fs.writeFile(destino, buffer)
    return `/demo/catalogo/${nombre}`
}

/**
 * Extrae los data URL de imágenes del perfil (logo y valores de
 * `perfil.catalogo_config`, como banners) a archivos estáticos de
 * public/demo/catalogo y deja la ruta pública en el snapshot. Así la seed no
 * carga cientos de KB de base64 al bundle del cliente (seed.ts importa el JSON
 * y AppShell lo incluye vía SyncSeedDemo). Es idempotente: si ya es una ruta
 * pública no toca nada.
 */
async function extraerDataUrlsDePerfil(perfil: unknown): Promise<unknown> {
    if (!perfil || typeof perfil !== "object") return perfil
    const p = perfil as Record<string, unknown>
    let resultado: Record<string, unknown> = p
    let cambio = false

    const logo = await guardarImagenDataUrl(p.logo, "seed-logo")
    if (logo) {
        resultado = { ...resultado, logo }
        cambio = true
    }

    const cfg = p.catalogo_config
    if (cfg && typeof cfg === "object") {
        const config = { ...(cfg as Record<string, unknown>) }
        let cambioConfig = false
        for (const [clave, valor] of Object.entries(config)) {
            const ruta = await guardarImagenDataUrl(valor, `seed-${clave}`)
            if (!ruta) continue
            config[clave] = ruta
            cambioConfig = true
        }
        if (cambioConfig) {
            resultado = { ...resultado, catalogo_config: config }
            cambio = true
        }
    }

    return cambio ? resultado : perfil
}

export async function POST(req: Request) {
    if (process.env.NODE_ENV !== "development") {
        return NextResponse.json({ ok: false, error: "Solo disponible en desarrollo" }, { status: 404 })
    }
    try {
        const body = await req.json() as {
            perfil?: unknown
            categorias?: unknown
            productos?: unknown
        }
        if (!body || typeof body !== "object" || !body.perfil ||
            !Array.isArray(body.categorias) || !Array.isArray(body.productos)) {
            return NextResponse.json({ ok: false, error: "Snapshot inválido" }, { status: 400 })
        }
        const snapshot = {
            perfil: await extraerDataUrlsDePerfil(body.perfil),
            categorias: body.categorias,
            productos: body.productos,
        }
        const texto = JSON.stringify(snapshot)
        if (texto.length > MAX_BYTES) {
            return NextResponse.json({ ok: false, error: "El snapshot excede 8 MB" }, { status: 413 })
        }

        const ruta = rutaOverrides()
        let actual: { version?: number; perfil?: unknown; categorias?: unknown; productos?: unknown } = {}
        try {
            actual = JSON.parse(await fs.readFile(ruta, "utf8"))
        } catch {
            actual = {}
        }
        if (actual.perfil && JSON.stringify({
            perfil: actual.perfil,
            categorias: actual.categorias,
            productos: actual.productos,
        }) === texto) {
            return NextResponse.json({ ok: true, changed: false, version: actual.version ?? 0 })
        }

        const version = (actual.version ?? 0) + 1
        const nuevo = { version, updatedAt: new Date().toISOString(), ...snapshot }
        await fs.writeFile(ruta, `${JSON.stringify(nuevo, null, 2)}\n`, "utf8")
        return NextResponse.json({ ok: true, changed: true, version, updatedAt: nuevo.updatedAt })
    } catch (e) {
        return NextResponse.json(
            { ok: false, error: e instanceof Error ? e.message : "No se pudo guardar la seed" },
            { status: 500 },
        )
    }
}
