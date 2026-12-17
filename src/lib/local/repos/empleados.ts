// ==============================================================================
// src/lib/local/repos/empleados.ts
// Empleados del modo restaurante en Modo Local (espejo de routers/empleados.py).
//
// ── Por qué localStorage y no una tabla Dexie ──
// La nómina de una tablet es chica (decenas de filas) y no necesita índices ni
// relaciones; meterla a Dexie obligaría a subir la versión del esquema en
// TODOS los dispositivos por un dato que se lee una vez al abrir turno. Se
// guarda por tenant en `pos_empleados_local:{tenant_id}`.
//
// ── PIN en local ──
// Se guarda un SHA-256 con sal en vez del PIN en claro (misma intención que el
// PBKDF2 del backend). Es una defensa básica del dispositivo, no una frontera
// de seguridad: el JWT del negocio sigue siendo la credencial real.
// ==============================================================================

import { obtenerTenantIdHibrido } from "@/lib/local/hibrido"
import type { Empleado, RespuestaVerificarEmpleado, RolEmpleado } from "@/types"

interface EmpleadoLocalGuardado extends Empleado {
    pin_sal: string
    pin_hash: string
}

function clave(): string {
    return `pos_empleados_local:${obtenerTenantIdHibrido() || "sin-tenant"}`
}

function leer(): EmpleadoLocalGuardado[] {
    try {
        const raw = localStorage.getItem(clave())
        return raw ? JSON.parse(raw) as EmpleadoLocalGuardado[] : []
    } catch {
        return []
    }
}

function escribir(lista: EmpleadoLocalGuardado[]): void {
    try {
        localStorage.setItem(clave(), JSON.stringify(lista))
    } catch { /* cuota llena: la operación ya avisó al usuario */ }
}

function publico(e: EmpleadoLocalGuardado): Empleado {
    return { id: e.id, nombre: e.nombre, rol: e.rol, activo: e.activo, creado_en: e.creado_en }
}

async function hashPin(pin: string, salHex: string): Promise<string> {
    const datos = new TextEncoder().encode(`${salHex}:${pin}`)
    const digest = await crypto.subtle.digest("SHA-256", datos)
    return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, "0")).join("")
}

function salAleatoria(): string {
    const bytes = new Uint8Array(16)
    crypto.getRandomValues(bytes)
    return Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("")
}

function validarPin(pin: string): string | null {
    const limpio = (pin || "").trim()
    if (!/^\d{4,6}$/.test(limpio)) return "El PIN debe tener entre 4 y 6 dígitos"
    return null
}

export async function getEmpleados(): Promise<Empleado[]> {
    return leer()
        .sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre, "es"))
        .map(publico)
}

export async function crearEmpleado(data: {
    nombre: string
    pin: string
    rol: RolEmpleado
}): Promise<{ ok: boolean; empleado: Empleado }> {
    const nombre = (data.nombre || "").trim()
    if (!nombre) throw new Error("El nombre del empleado es obligatorio")
    const errorPin = validarPin(data.pin)
    if (errorPin) throw new Error(errorPin)
    const lista = leer()
    if (lista.some(e => e.nombre.toLowerCase() === nombre.toLowerCase())) {
        throw new Error(`Ya existe un empleado llamado '${nombre}'`)
    }
    const sal = salAleatoria()
    const empleado: EmpleadoLocalGuardado = {
        id: crypto.randomUUID(),
        nombre,
        rol: data.rol,
        activo: true,
        creado_en: new Date().toISOString(),
        pin_sal: sal,
        pin_hash: await hashPin(data.pin.trim(), sal),
    }
    lista.push(empleado)
    escribir(lista)
    return { ok: true, empleado: publico(empleado) }
}

export async function actualizarEmpleado(
    id: string,
    data: { nombre?: string; pin?: string; rol?: RolEmpleado; activo?: boolean }
): Promise<{ ok: boolean; empleado: Empleado }> {
    const lista = leer()
    const idx = lista.findIndex(e => e.id === id)
    if (idx < 0) throw new Error("Empleado no encontrado")
    const actual = lista[idx]

    if (data.nombre !== undefined) {
        const nombre = data.nombre.trim()
        if (!nombre) throw new Error("El nombre no puede quedar vacío")
        if (lista.some(e => e.id !== id && e.nombre.toLowerCase() === nombre.toLowerCase())) {
            throw new Error(`Ya existe un empleado llamado '${nombre}'`)
        }
        actual.nombre = nombre
    }
    if (data.pin !== undefined && data.pin.trim() !== "") {
        const errorPin = validarPin(data.pin)
        if (errorPin) throw new Error(errorPin)
        actual.pin_sal = salAleatoria()
        actual.pin_hash = await hashPin(data.pin.trim(), actual.pin_sal)
    }
    if (data.rol !== undefined) actual.rol = data.rol
    if (data.activo !== undefined) actual.activo = Boolean(data.activo)

    escribir(lista)
    return { ok: true, empleado: publico(actual) }
}

export async function eliminarEmpleado(id: string): Promise<{ ok: boolean; id: string }> {
    const lista = leer().filter(e => e.id !== id)
    escribir(lista)
    return { ok: true, id }
}

export async function verificarEmpleado(data: {
    empleado_id: string
    pin: string
}): Promise<RespuestaVerificarEmpleado> {
    const pin = (data.pin || "").trim()
    if (!pin) return { ok: false, mensaje: "Captura tu PIN" }
    const empleado = leer().find(e => e.id === data.empleado_id)
    if (!empleado) return { ok: false, mensaje: "Empleado no encontrado" }
    if (!empleado.activo) return { ok: false, mensaje: "Ese empleado está desactivado" }
    const hash = await hashPin(pin, empleado.pin_sal)
    if (hash !== empleado.pin_hash) return { ok: false, mensaje: "PIN incorrecto" }
    return { ok: true, empleado: { id: empleado.id, nombre: empleado.nombre, rol: empleado.rol } }
}
