// ==============================================================================
// src/lib/local/repos/empleados.ts
// Empleados y roles configurables en Modo Local (espejo de database/empleados.py
// y database/roles.py, migraciones 091/092).
//
// ── Por qué localStorage y no una tabla Dexie ──
// La nómina y el catálogo de roles son datos pequeños que se leen al abrir
// turno; no necesitan índices ni relaciones. Se guardan por tenant en
// `pos_empleados_local:{tenant_id}` y `pos_roles_local:{tenant_id}`.
//
// ── Plantillas y guardrails ──
// Los roles base se siembran perezosamente según `perfil.giro` (igual que el
// backend). El primer empleado debe ser el dueño y nunca puede quedar el
// negocio sin al menos un dueño activo. El rol propietario no se elimina y un
// rol con empleados asignados tampoco.
//
// ── PIN en local ──
// Se guarda un SHA-256 con sal en vez del PIN en claro (misma intención que el
// PBKDF2 del backend). Es una defensa básica del dispositivo; en la nube la
// frontera de seguridad es la sesión de empleado que valida el servidor
// (migración 094), no este almacenamiento local.
// ==============================================================================

import { obtenerTenantIdHibrido } from "@/lib/local/hibrido"
import { asegurarPerfil } from "@/lib/local/repos/inventario"
import { normalizarPermisos, PERMISOS_ROL, SECCIONES_ROL, INICIOS_ROL } from "@/lib/roles"
import type {
    ActualizarRol, Empleado, NuevoRol, PermisosRol, RespuestaLoginEmpleados,
    RespuestaVerificarEmpleado, RolTenant, SeccionInterfaz,
} from "@/types"

interface EmpleadoLocalGuardado {
    id: string
    nombre: string
    /** Clave legacy/espejo del rol (como empleados.rol en Postgres). */
    rol: string | null
    rol_id: string | null
    activo: boolean
    creado_en: string
    pin_sal: string
    pin_hash: string
}

function claveEmpleados(): string {
    return `pos_empleados_local:${obtenerTenantIdHibrido() || "sin-tenant"}`
}

function claveRoles(): string {
    return `pos_roles_local:${obtenerTenantIdHibrido() || "sin-tenant"}`
}

function leerEmpleados(): EmpleadoLocalGuardado[] {
    try {
        const raw = localStorage.getItem(claveEmpleados())
        return raw ? JSON.parse(raw) as EmpleadoLocalGuardado[] : []
    } catch {
        return []
    }
}

function escribirEmpleados(lista: EmpleadoLocalGuardado[]): void {
    try {
        localStorage.setItem(claveEmpleados(), JSON.stringify(lista))
    } catch { /* cuota llena: la operación ya avisó al usuario */ }
}

function leerRoles(): RolTenant[] {
    try {
        const raw = localStorage.getItem(claveRoles())
        return raw ? JSON.parse(raw) as RolTenant[] : []
    } catch {
        return []
    }
}

function escribirRoles(lista: RolTenant[]): void {
    try {
        localStorage.setItem(claveRoles(), JSON.stringify(lista))
    } catch { /* cuota llena: la operación ya avisó al usuario */ }
}

// ── Validaciones/normalización (mismas reglas que database/roles.py) ──

const PERMISOS_VALIDOS = new Set<string>(PERMISOS_ROL.map(p => p.clave))
const SECCIONES_VALIDAS = new Set<string>(SECCIONES_ROL.map(s => s.clave))
const INICIOS_VALIDOS = new Set<string>(INICIOS_ROL.map(i => i.ruta))
const CLAVE_RE = /^[a-z0-9][a-z0-9_-]{1,39}$/

function normalizarPermisosValidados(parcial: unknown): PermisosRol {
    if (parcial === null || parcial === undefined) return normalizarPermisos(null)
    if (typeof parcial !== "object" || Array.isArray(parcial)) {
        throw new Error("permisos debe ser un objeto {permiso: true/false}")
    }
    const desconocidos = Object.keys(parcial as Record<string, unknown>)
        .filter(k => !PERMISOS_VALIDOS.has(k))
    if (desconocidos.length) {
        throw new Error(`Permisos desconocidos: ${desconocidos.join(", ")}`)
    }
    return normalizarPermisos(parcial as Partial<PermisosRol>)
}

function normalizarInterfazValidada(interfaz: unknown): SeccionInterfaz[] {
    if (interfaz === null || interfaz === undefined) return []
    if (!Array.isArray(interfaz)) throw new Error("interfaz debe ser una lista de secciones")
    const salida: SeccionInterfaz[] = []
    for (const item of interfaz) {
        if (typeof item !== "string" || !SECCIONES_VALIDAS.has(item)) {
            throw new Error(`Sección de interfaz no reconocida: ${String(item)}`)
        }
        if (!salida.includes(item as SeccionInterfaz)) salida.push(item as SeccionInterfaz)
    }
    return salida
}

function normalizarInicioValidado(inicio: unknown): string {
    if (inicio === null || inicio === undefined) return "/"
    if (typeof inicio !== "string" || !INICIOS_VALIDOS.has(inicio)) {
        throw new Error("La pantalla de inicio debe ser una ruta válida del gestor")
    }
    return inicio
}

function validarNombreRol(nombre: unknown): string {
    if (typeof nombre !== "string" || !nombre.trim()) {
        throw new Error("El nombre del rol es obligatorio")
    }
    const limpio = nombre.trim()
    if (limpio.length > 60) {
        throw new Error("El nombre del rol no puede pasar de 60 caracteres")
    }
    return limpio
}

function validarDescripcion(descripcion: unknown): string {
    const texto = descripcion === null || descripcion === undefined ? "" : String(descripcion).trim()
    if (texto.length > 240) {
        throw new Error("La descripción no puede pasar de 240 caracteres")
    }
    return texto
}

function slugRol(nombre: string): string {
    const normal = nombre.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    const base = normal.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40)
    if (!base) return "rol"
    return base.length >= 2 ? base : `${base}-rol`
}

function validarClaveRol(clave: string): string {
    const limpia = clave.trim().toLowerCase()
    if (!CLAVE_RE.test(limpia)) {
        throw new Error("La clave del rol debe tener 2-40 caracteres (minúsculas, números, - o _)")
    }
    return limpia
}

// ── Plantillas base por giro (idénticas a backend/database/roles.py) ──

function plantillaRoles(giro: string): RolTenant[] {
    const ahora = new Date().toISOString()
    const dueno: RolTenant = {
        id: crypto.randomUUID(),
        clave: "dueno",
        nombre: "Dueño",
        descripcion: "Acceso completo al negocio. No se puede eliminar y debe quedar al menos un empleado activo con este rol.",
        permisos: normalizarPermisos({
            pos: true, mesas: true, cocina: true, cancelar_ordenes: true,
            mesas_gestionar: true, inventario: true, estadisticas: true,
            gastos: true, clientes: true, cobros: true, ordenes: true,
            empleados: true, ajustes: true,
        }),
        interfaz: SECCIONES_ROL.map(s => s.clave).filter(s => s !== "empleados"),
        inicio: "/",
        es_sistema: true,
        es_propietario: true,
        creado_en: ahora,
        actualizado_en: ahora,
    }
    const rol = (
        clave: string, nombre: string, descripcion: string,
        permisos: Partial<PermisosRol>, interfaz: SeccionInterfaz[], inicio: string,
    ): RolTenant => ({
        id: crypto.randomUUID(),
        clave,
        nombre,
        descripcion,
        permisos: normalizarPermisos(permisos),
        interfaz,
        inicio,
        es_sistema: true,
        es_propietario: false,
        creado_en: ahora,
        actualizado_en: ahora,
    })

    if (giro === "restaurante") {
        return [
            rol(
                "mesero", "Mesero",
                "Toma pedidos, envía comandas a cocina, imprime la cuenta y cobra. No ve Cocina ni gestiona empleados.",
                { pos: true, mesas: true }, ["pos"], "/",
            ),
            rol(
                "gerente", "Gerente",
                "Todo lo del mesero + Cocina, cancelar órdenes, gestionar mesas, inventario, estadísticas, gastos y empleados.",
                {
                    pos: true, mesas: true, cocina: true, cancelar_ordenes: true,
                    mesas_gestionar: true, inventario: true, estadisticas: true,
                    gastos: true, clientes: true, empleados: true,
                },
                ["pos", "inventario", "estadisticas", "gastos", "ajustes"], "/",
            ),
            dueno,
        ]
    }
    if (giro === "servicios") {
        return [
            rol(
                "cobrador", "Cobrador",
                "Consulta clientes, registra cobros y abonos. No entra al inventario ni a ajustes.",
                { cobros: true, clientes: true }, ["cobros"], "/cobros",
            ),
            rol(
                "gerente", "Gerente",
                "Operación completa del negocio: cobros, órdenes, inventario, estadísticas, gastos y empleados.",
                {
                    pos: true, inventario: true, estadisticas: true, gastos: true,
                    clientes: true, cobros: true, ordenes: true, empleados: true,
                },
                ["pos", "inventario", "estadisticas", "gastos", "cobros", "ordenes", "ajustes"], "/",
            ),
            dueno,
        ]
    }
    return [
        rol(
            "vendedor", "Vendedor",
            "Solo el Punto de Venta: cobra y registra ventas.",
            { pos: true }, ["pos"], "/",
        ),
        rol(
            "encargado", "Encargado",
            "POS, inventario, estadísticas, gastos, clientes y empleados.",
            {
                pos: true, inventario: true, estadisticas: true, gastos: true,
                clientes: true, empleados: true,
            },
            ["pos", "inventario", "estadisticas", "gastos", "ajustes"], "/",
        ),
        dueno,
    ]
}

function ordenarRoles(roles: RolTenant[]): RolTenant[] {
    return [...roles].sort((a, b) =>
        Number(b.es_propietario) - Number(a.es_propietario)
        || Number(b.es_sistema) - Number(a.es_sistema)
        || (a.creado_en || "").localeCompare(b.creado_en || ""))
}

/**
 * Siembra perezosa del catálogo según el giro del perfil local, red de
 * seguridad del rol propietario y backfill de empleados legacy (rol_id null).
 */
async function asegurarRoles(): Promise<RolTenant[]> {
    let perfilGiro = "tienda"
    try {
        perfilGiro = (await asegurarPerfil()).giro || "tienda"
    } catch {
        // Sin DB local abierta (p. ej. lectura aislada): usamos preset clásico.
    }

    let roles = leerRoles()
    let cambioRoles = false
    if (roles.length === 0) {
        roles = plantillaRoles(perfilGiro)
        cambioRoles = true
    } else if (!roles.some(r => r.es_propietario)) {
        const plantilla = plantillaRoles(perfilGiro)
        const dueno = plantilla.find(r => r.es_propietario)
        if (dueno) {
            roles.push(dueno)
            cambioRoles = true
        }
    }

    // Backfill de empleados creados con el formato anterior (091).
    const empleados = leerEmpleados()
    let cambioEmpleados = false
    const ordenados = ordenarRoles(roles)
    const noPropietarios = ordenados.filter(r => !r.es_propietario)
    const fallbackNoPropietario = noPropietarios.find(r => r.es_sistema) ?? noPropietarios[0]
    const fallback = fallbackNoPropietario ?? ordenados[0]
    for (const emp of empleados) {
        if (emp.rol_id) continue
        let elegido = roles.find(r => r.clave === (emp.rol || ""))
        if (!elegido && emp.rol === "gerente") elegido = fallbackNoPropietario
        if (!elegido) elegido = fallback
        if (elegido) {
            emp.rol_id = elegido.id
            emp.rol = elegido.clave
            cambioEmpleados = true
        }
    }
    if (cambioRoles) escribirRoles(roles)
    if (cambioEmpleados) escribirEmpleados(empleados)
    return roles
}

// ── Roles (API espejo de /roles) ──

export async function getRoles(): Promise<RolTenant[]> {
    const roles = await asegurarRoles()
    return ordenarRoles(roles)
}

export async function crearRol(data: NuevoRol): Promise<{ ok: boolean; rol: RolTenant }> {
    await asegurarRoles()
    const nombre = validarNombreRol(data.nombre)
    const descripcion = validarDescripcion(data.descripcion)
    const permisos = normalizarPermisosValidados(data.permisos)
    const interfaz = normalizarInterfazValidada(data.interfaz)
    const inicio = normalizarInicioValidado(data.inicio)

    const roles = leerRoles()
    const claveExplicita = data.clave !== undefined && data.clave !== null && String(data.clave).trim() !== ""
    let clave: string
    if (claveExplicita) {
        clave = validarClaveRol(String(data.clave))
        if (roles.some(r => r.clave === clave)) {
            throw new Error(`Ya existe un rol con la clave '${clave}'`)
        }
    } else {
        const base = slugRol(nombre)
        clave = base
        let sufijo = 2
        while (roles.some(r => r.clave === clave)) {
            const texto = `-${sufijo}`
            clave = `${base.slice(0, 40 - texto.length)}${texto}`
            sufijo += 1
        }
    }

    const ahora = new Date().toISOString()
    const rol: RolTenant = {
        id: crypto.randomUUID(),
        clave,
        nombre,
        descripcion,
        permisos,
        interfaz,
        inicio,
        es_sistema: false,
        es_propietario: false,
        creado_en: ahora,
        actualizado_en: ahora,
    }
    roles.push(rol)
    escribirRoles(roles)
    return { ok: true, rol }
}

export async function actualizarRol(
    id: string,
    data: ActualizarRol,
): Promise<{ ok: boolean; rol: RolTenant }> {
    await asegurarRoles()
    const roles = leerRoles()
    const idx = roles.findIndex(r => r.id === id)
    if (idx < 0) throw new Error("Rol no encontrado")
    const actual = roles[idx]

    // clave/es_sistema/es_propietario son inmutables vía PATCH.
    if (data.nombre !== undefined && data.nombre !== null) {
        actual.nombre = validarNombreRol(data.nombre)
    }
    if (data.descripcion !== undefined && data.descripcion !== null) {
        actual.descripcion = validarDescripcion(data.descripcion)
    }
    if (data.permisos !== undefined && data.permisos !== null) {
        actual.permisos = normalizarPermisosValidados(data.permisos)
    }
    if (data.interfaz !== undefined && data.interfaz !== null) {
        actual.interfaz = normalizarInterfazValidada(data.interfaz)
    }
    if (data.inicio !== undefined && data.inicio !== null) {
        actual.inicio = normalizarInicioValidado(data.inicio)
    }
    actual.actualizado_en = new Date().toISOString()
    roles[idx] = actual
    escribirRoles(roles)
    return { ok: true, rol: actual }
}

export async function eliminarRol(id: string): Promise<{ ok: boolean; id: string }> {
    await asegurarRoles()
    const roles = leerRoles()
    const rol = roles.find(r => r.id === id)
    if (!rol) throw new Error("Rol no encontrado")
    if (rol.es_propietario) throw new Error("El rol de dueño no se puede eliminar")
    const asignados = leerEmpleados().filter(e => e.rol_id === id).length
    if (asignados > 0) {
        throw new Error(`No se puede eliminar el rol: hay ${asignados} empleado(s) asignado(s). Reasígnalos primero.`)
    }
    escribirRoles(roles.filter(r => r.id !== id))
    return { ok: true, id }
}

// ── PIN helpers ──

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
    if (!/^\d{6}$/.test(limpio)) return "El PIN debe tener exactamente 6 dígitos (solo números)"
    return null
}

// ── Empleados (API espejo de /empleados) ──

function rolDeEmpleado(roles: RolTenant[], emp: EmpleadoLocalGuardado): RolTenant | undefined {
    return emp.rol_id ? roles.find(r => r.id === emp.rol_id) : undefined
}

function publico(emp: EmpleadoLocalGuardado, roles: RolTenant[]): Empleado {
    const rol = rolDeEmpleado(roles, emp)
    return {
        id: emp.id,
        nombre: emp.nombre,
        rol_id: emp.rol_id ?? null,
        rol_clave: rol?.clave ?? emp.rol ?? null,
        rol_nombre: rol?.nombre ?? null,
        es_propietario: Boolean(rol?.es_propietario),
        activo: emp.activo,
        creado_en: emp.creado_en,
    }
}

function resolverRol(
    roles: RolTenant[],
    rolId?: string | null,
    rolClave?: string | null,
): RolTenant {
    if (rolId !== undefined && rolId !== null && String(rolId).trim() !== "") {
        const porId = roles.find(r => r.id === String(rolId))
        if (!porId) throw new Error("El rol seleccionado no existe en este negocio")
        return porId
    }
    const clave = (rolClave || "").trim().toLowerCase()
    if (clave) {
        const porClave = roles.find(r => r.clave === clave)
        if (!porClave) throw new Error(`El rol '${clave}' no existe en este negocio`)
        return porClave
    }
    const ordenados = ordenarRoles(roles)
    const noPropietario = ordenados.find(r => !r.es_propietario)
    const elegido = noPropietario ?? ordenados[0]
    if (!elegido) throw new Error("El negocio no tiene roles configurados")
    return elegido
}

function contarOtrosDuenosActivos(
    empleados: EmpleadoLocalGuardado[],
    roles: RolTenant[],
    excluirId: string | null,
): number {
    return empleados.filter(e => {
        if (!e.activo || e.id === excluirId) return false
        const rol = rolDeEmpleado(roles, e)
        return Boolean(rol?.es_propietario)
    }).length
}

export async function getEmpleados(): Promise<Empleado[]> {
    const roles = await asegurarRoles()
    return leerEmpleados()
        .sort((a, b) =>
            Number(b.activo) - Number(a.activo)
            || a.nombre.localeCompare(b.nombre, "es"))
        .map(e => publico(e, roles))
}

/** Nómina mínima para la pantalla de login (espejo de GET /empleados/login). */
export async function getEmpleadosLogin(): Promise<RespuestaLoginEmpleados> {
    const roles = await asegurarRoles()
    const activos = leerEmpleados()
        .filter(e => e.activo)
        .map(e => {
            const rol = rolDeEmpleado(roles, e)
            return {
                id: e.id,
                nombre: e.nombre,
                rol_nombre: rol?.nombre ?? null,
                es_propietario: Boolean(rol?.es_propietario),
            }
        })
        .sort((a, b) =>
            Number(a.es_propietario) - Number(b.es_propietario)
            || a.nombre.localeCompare(b.nombre, "es"))
    return { hay_empleados: activos.length > 0, empleados: activos }
}

export async function crearEmpleado(data: {
    nombre: string
    pin: string
    rol_id?: string | null
    rol?: string | null
}): Promise<{ ok: boolean; empleado: Empleado }> {
    const nombre = (data.nombre || "").trim()
    if (!nombre) throw new Error("El nombre del empleado es obligatorio")
    if (nombre.length > 60) throw new Error("El nombre del empleado no puede pasar de 60 caracteres")
    const errorPin = validarPin(data.pin)
    if (errorPin) throw new Error(errorPin)

    const roles = await asegurarRoles()
    const rolElegido = resolverRol(roles, data.rol_id, data.rol)
    const lista = leerEmpleados()
    if (lista.length === 0 && !rolElegido.es_propietario) {
        throw new Error("El primer empleado debe ser el dueño: así siempre queda alguien que pueda recuperar el acceso.")
    }
    if (lista.some(e => e.nombre.toLowerCase() === nombre.toLowerCase())) {
        throw new Error(`Ya existe un empleado llamado '${nombre}'`)
    }

    const sal = salAleatoria()
    const empleado: EmpleadoLocalGuardado = {
        id: crypto.randomUUID(),
        nombre,
        rol: rolElegido.clave,
        rol_id: rolElegido.id,
        activo: true,
        creado_en: new Date().toISOString(),
        pin_sal: sal,
        pin_hash: await hashPin(data.pin.trim(), sal),
    }
    lista.push(empleado)
    escribirEmpleados(lista)
    return { ok: true, empleado: publico(empleado, roles) }
}

export async function actualizarEmpleado(
    id: string,
    data: {
        nombre?: string
        pin?: string
        rol_id?: string | null
        rol?: string | null
        activo?: boolean
    },
): Promise<{ ok: boolean; empleado: Empleado }> {
    const roles = await asegurarRoles()
    const lista = leerEmpleados()
    const idx = lista.findIndex(e => e.id === id)
    if (idx < 0) throw new Error("Empleado no encontrado")
    const actual = lista[idx]

    if (data.nombre !== undefined) {
        const nombre = data.nombre.trim()
        if (!nombre) throw new Error("El nombre no puede quedar vacío")
        if (nombre.length > 60) throw new Error("El nombre del empleado no puede pasar de 60 caracteres")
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

    const rolAnterior = rolDeEmpleado(roles, actual)
    const eraDuenoActivo = actual.activo && Boolean(rolAnterior?.es_propietario)
    let nuevoEsPropietario = Boolean(rolAnterior?.es_propietario)

    const cambioRol = (data.rol_id !== undefined && data.rol_id !== null && String(data.rol_id).trim() !== "")
        || (data.rol !== undefined && data.rol !== null && String(data.rol).trim() !== "")
    if (cambioRol) {
        const elegido = resolverRol(
            roles,
            data.rol_id !== undefined && data.rol_id !== null && String(data.rol_id).trim() !== ""
                ? data.rol_id
                : null,
            data.rol_id !== undefined && data.rol_id !== null && String(data.rol_id).trim() !== ""
                ? null
                : data.rol,
        )
        nuevoEsPropietario = elegido.es_propietario
        actual.rol_id = elegido.id
        actual.rol = elegido.clave
    }

    const nuevoActivo = data.activo === undefined ? actual.activo : Boolean(data.activo)
    const sigueSiendoDuenoActivo = nuevoActivo && nuevoEsPropietario
    if (eraDuenoActivo && !sigueSiendoDuenoActivo) {
        if (contarOtrosDuenosActivos(lista, roles, id) === 0) {
            throw new Error("Debe quedar al menos un empleado activo con el rol de dueño.")
        }
    }
    if (data.activo !== undefined) actual.activo = nuevoActivo

    lista[idx] = actual
    escribirEmpleados(lista)
    return { ok: true, empleado: publico(actual, roles) }
}

export async function eliminarEmpleado(id: string): Promise<{ ok: boolean; id: string }> {
    const roles = await asegurarRoles()
    const lista = leerEmpleados()
    const actual = lista.find(e => e.id === id)
    if (!actual) throw new Error("Empleado no encontrado")
    const rol = rolDeEmpleado(roles, actual)
    if (actual.activo && rol?.es_propietario) {
        if (contarOtrosDuenosActivos(lista, roles, id) === 0) {
            throw new Error("No se puede eliminar al último dueño activo del negocio.")
        }
    }
    escribirEmpleados(lista.filter(e => e.id !== id))
    return { ok: true, id }
}

export async function verificarEmpleado(data: {
    pin: string
    /** Opcional por compatibilidad; sin él el PIN identifica al empleado. */
    empleado_id?: string
}): Promise<RespuestaVerificarEmpleado> {
    const pin = (data.pin || "").trim()
    if (!pin) return { ok: false, mensaje: "Captura tu PIN" }
    const roles = await asegurarRoles()
    const todos = leerEmpleados()
    let candidatos = todos.filter(e => e.activo)
    if (data.empleado_id) {
        const objetivo = todos.find(e => e.id === data.empleado_id)
        if (!objetivo) return { ok: false, mensaje: "Empleado no encontrado" }
        if (!objetivo.activo) return { ok: false, mensaje: "Ese empleado está desactivado" }
        candidatos = [objetivo]
    }
    // Espejo del backend: el PIN identifica al empleado activo. Si dos
    // empleados comparten PIN se rechaza en vez de iniciar la sesión equivocada.
    const coincidencias: EmpleadoLocalGuardado[] = []
    for (const candidato of candidatos) {
        const hash = await hashPin(pin, candidato.pin_sal)
        if (hash === candidato.pin_hash) coincidencias.push(candidato)
    }
    if (coincidencias.length === 0) return { ok: false, mensaje: "PIN incorrecto" }
    if (coincidencias.length > 1) {
        return { ok: false, mensaje: "Ese PIN está repetido entre varios empleados. Pide al dueño que lo cambie." }
    }
    const empleado = coincidencias[0]

    const rol = rolDeEmpleado(roles, empleado)
    return {
        ok: true,
        empleado: {
            ...publico(empleado, roles),
            permisos: rol ? normalizarPermisos(rol.permisos) : normalizarPermisos(null),
            interfaz: rol ? [...rol.interfaz] : [],
            inicio: rol?.inicio ?? "/",
        },
    }
}

/**
 * Cierre de sesión en Modo Local: no hay sesión de servidor que revocar; el
 * contexto borra el snapshot local. Existe para paridad con la API.
 */
export async function salirEmpleado(): Promise<{ ok: boolean; revocada: boolean }> {
    return { ok: true, revocada: false }
}
