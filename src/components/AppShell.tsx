"use client"
// ==============================================================================
// src/components/AppShell.tsx
// Shell del layout: sidebar, bottom-nav, medidores y logout.
//
// Identidades (migración 107):
//   - Dueño/admin (Supabase): menú clásico completo.
//   - Empleado (passkey, cookie HttpOnly): el menú sigue el orden de
//     `empleado.interfaz`; si su rol no incluye una sección, redirige a su
//     `inicio` o a la primera sección permitida. El servidor revalida permisos.
//
// En /login, /empleado, /vincular, demo y catálogo público no se pinta shell.
// ==============================================================================

import { useEffect, useRef, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import Link from "next/link"
import Icon from "@/components/ui/Icon"
import { obtenerTemaGestor } from "@/lib/temas"
import { useTenant } from "@/contexts/TenantContext"
import { useEmpleado } from "@/contexts/EmpleadoContext"
import { useModulo } from "@/hooks/useModulo"
import { obtenerModo } from "@/lib/local/modo"
import { salirModoOffline } from "@/lib/local/hibrido"
import { salirDemo } from "@/lib/local/demo"
import { rutaDeSeccion, seccionDeRuta } from "@/lib/roles"
import StorageMeter from "@/components/ui/StorageMeter"
import TrafficMeter from "@/components/ui/TrafficMeter"
import MobileBottomNav from "@/components/MobileBottomNav"
import SyncSeedDemo from "@/components/demo/SyncSeedDemo"
import { CargandoPantalla } from "@/components/ui/Loader"
import type { SeccionInterfaz } from "@/types"

interface NavItem {
    href: string
    icon: string
    label: string
    /** Sección del rol; ausente en entradas auxiliares (p. ej. Configuración). */
    seccion?: SeccionInterfaz
}

/** Construye los ítems de menú disponibles para las secciones del sistema. */
function navsPorSeccion(esServicios: boolean): Record<string, NavItem> {
    return {
        pos: {
            href: "/",
            icon: esServicios ? "Wallet" : "ShoppingCart",
            label: esServicios ? "Panel" : "Punto de Venta",
            seccion: "pos",
        },
        inventario: { href: "/inventario", icon: "Package", label: "Inventario", seccion: "inventario" },
        estadisticas: { href: "/estadisticas", icon: "ChartPie", label: "Estadísticas", seccion: "estadisticas" },
        // Alias legacy: AppShell lo remapea al ítem de Estadísticas.
        gastos: { href: "/estadisticas?tab=gastos", icon: "DollarSign", label: "Gastos", seccion: "gastos" },
        cobros: { href: "/cobros", icon: "Wallet", label: "Cobros", seccion: "cobros" },
        ordenes: { href: "/ordenes", icon: "Wrench", label: "Órdenes", seccion: "ordenes" },
        ajustes: { href: "/personalizacion", icon: "UserRoundPen", label: "Ajustes", seccion: "ajustes" },
    }
}

const RUTAS_SIN_SHELL = ["/login", "/empleado", "/vincular", "/demo", "/legal"]

export default function AppShell({ children }: { children: React.ReactNode }) {
    const pathname = usePathname()
    const router = useRouter()

    // Re-aplica el tema guardado tras la hidratación de React, salvo en el
    // catálogo público: ahí manda el tema del tenant (aplicado por su página).
    useEffect(() => {
        const esCatalogoPublico = pathname === "/catalogo" || pathname.startsWith("/catalogo/")
        if (esCatalogoPublico) return
        try {
            document.documentElement.setAttribute('data-theme', obtenerTemaGestor())
        } catch (e) { }
    }, [pathname])

    const isPublic =
        RUTAS_SIN_SHELL.some(r => pathname === r || pathname.startsWith(`${r}/`)) ||
        pathname.startsWith("/catalogo")
    const { tenant } = useTenant()
    const esServicios = useModulo("cobros")
    const { empleado, cargando: cargandoEmpleado, modoEmpleados, salir } = useEmpleado()

    // El modo demo vive en localStorage/cookie: se lee tras montar para no
    // romper la hidratación (en el servidor siempre no hay demo).
    const [esDemo, setEsDemo] = useState(false)
    useEffect(() => {
        setEsDemo(!isPublic && obtenerModo() === "demo")
    }, [pathname, isPublic])

    // ── Interfaz permitida ──
    // "Empleados" vive en Ajustes → Negocio; un rol con permiso `empleados`
    // necesita Ajustes aunque no tenga `ajustes`.
    const interfazRolBase: SeccionInterfaz[] = (empleado?.interfaz ?? []).filter(s => s !== "empleados")
    const puedeEmpleados = Boolean(empleado?.es_propietario || empleado?.permisos?.empleados)
    const interfazConAjustes: SeccionInterfaz[] = puedeEmpleados && !interfazRolBase.includes("ajustes")
        ? [...interfazRolBase, "ajustes"]
        : interfazRolBase
    const interfaz: SeccionInterfaz[] = esServicios
        ? interfazConAjustes
        : interfazConAjustes.filter(s => s !== "cobros")
    const permiteEstadisticas = interfaz.includes("estadisticas") || interfaz.includes("gastos")
    const seccionPermitida = (seccion: SeccionInterfaz): boolean => {
        if (seccion === "empleados") return puedeEmpleados
        return seccion === "estadisticas" ? permiteEstadisticas : interfaz.includes(seccion)
    }

    let destinoInicio = "/"
    if (modoEmpleados && empleado && interfaz.length > 0) {
        let inicio = empleado.inicio || "/"
        if (inicio === "/gastos" || inicio.startsWith("/gastos/")) inicio = "/estadisticas?tab=gastos"
        const seccionInicio = seccionDeRuta(inicio.split("?")[0])
        if (seccionInicio && seccionPermitida(seccionInicio)) {
            destinoInicio = inicio
        } else {
            destinoInicio = rutaDeSeccion(interfaz[0])
        }
    }

    // Clave de la sesión para el aterrizaje único en la pantalla de inicio.
    const claveSesion = empleado
        ? `${empleado.id}:${empleado.nombre}:${empleado.inicio}`
        : ""
    const ultimoInicioAplicado = useRef<string | null>(null)

    useEffect(() => {
        if (!modoEmpleados || !empleado) ultimoInicioAplicado.current = null
    }, [modoEmpleados, empleado])

    useEffect(() => {
        if (isPublic || !modoEmpleados || cargandoEmpleado || !empleado) return
        if (interfaz.length === 0) return

        // 1) Aterrizar en la pantalla de inicio del rol UNA vez tras el login.
        if (pathname === "/" && destinoInicio !== "/" && ultimoInicioAplicado.current !== claveSesion) {
            ultimoInicioAplicado.current = claveSesion
            router.replace(destinoInicio)
            return
        }

        // 2) Ruta de una sección no incluida en la interfaz del rol → a su inicio.
        const seccionActual = seccionDeRuta(pathname)
        if (seccionActual && !seccionPermitida(seccionActual) && pathname !== destinoInicio) {
            router.replace(destinoInicio)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pathname, empleado, modoEmpleados, cargandoEmpleado, destinoInicio, claveSesion, router, isPublic])

    // ── Menú: clásico por giro (dueño) o por rol (empleado) ──
    const mapaNav = navsPorSeccion(esServicios)
    const navClasico: SeccionInterfaz[] = esServicios
        ? ["pos", "inventario", "estadisticas", "ordenes", "cobros", "ajustes"]
        : ["pos", "inventario", "estadisticas", "ajustes"]
    const seccionesBrutas: SeccionInterfaz[] = modoEmpleados && empleado ? interfaz : navClasico
    const seccionesNav: SeccionInterfaz[] = []
    for (const s of seccionesBrutas) {
        if (s === "empleados") continue
        const destino: SeccionInterfaz = s === "gastos" ? "estadisticas" : s
        if (mapaNav[destino] && !seccionesNav.includes(destino)) seccionesNav.push(destino)
    }
    const nav: NavItem[] = seccionesNav.map(s => mapaNav[s])
    // "Mi sesión" es exclusiva de la sesión de empleado: ahí solo puede
    // cerrar sesión (ya no hay botón "Cambiar empleado" en el POS ni flotante).
    // Se llama así para no confundirla con Ajustes (/personalizacion).
    if (modoEmpleados && empleado) {
        nav.push({ href: "/configuracion", icon: "Settings", label: "Mi sesión" })
    }

    const logoSrc = tenant?.logo || "/logo.png"
    const empresa = tenant?.empresa || "..."

    async function handleLogout() {
        if (obtenerModo() === "demo") {
            salirDemo()
            window.location.assign("/login")
            return
        }
        if (obtenerModo() === "local") {
            salirModoOffline()
            router.replace("/login")
            return
        }
        await salir()
        router.replace("/login")
    }

    // En login, empleado, vincular, demo y catálogo público: solo children.
    if (isPublic) {
        return <>{children}</>
    }

    // Esperando identidad al cargar la app (dueño o empleado).
    if (cargandoEmpleado) {
        return (
            <CargandoPantalla
                mensaje="Cargando…"
                fondo="var(--gradient-1)"
                colorTexto="#fff"
                colorBarra="#fff"
                fondoBarra="rgba(255,255,255,0.25)"
            />
        )
    }

    if (modoEmpleados && !empleado) {
        return (
            <CargandoPantalla
                mensaje="Redirigiendo…"
                fondo="var(--gradient-1)"
                colorTexto="#fff"
                colorBarra="#fff"
                fondoBarra="rgba(255,255,255,0.25)"
            />
        )
    }

    // Ruta de una sección no permitida para el rol: loader mientras redirige.
    if (modoEmpleados && empleado && interfaz.length > 0) {
        const seccionActual = seccionDeRuta(pathname)
        if (seccionActual && !seccionPermitida(seccionActual) && pathname !== destinoInicio) {
            return (
                <CargandoPantalla
                    mensaje="Redirigiendo…"
                    fondo="var(--gradient-1)"
                    colorTexto="#fff"
                    colorBarra="#fff"
                    fondoBarra="rgba(255,255,255,0.25)"
                />
            )
        }
    }

    function isActive(href: string): boolean {
        if (href === "/") return pathname === "/"
        return pathname === href || pathname.startsWith(`${href}/`)
    }

    return (
        /* overflowX: "clip" y NO "hidden": hidden convierte este div en scroll
           container y rompe el position: sticky de descendientes (carrito del
           POS, barra de anuncios). Misma trampa ya documentada en globals.css. */
        <div style={{ display: "flex", minHeight: "100vh", maxWidth: "100vw", overflowX: "clip" }}>

            {/* ── Sidebar desktop ── */}
            <aside className="hidden md:flex" style={{
                width: "240px",
                background: "var(--gradient-layout)",
                flexDirection: "column",
                padding: "0 0 24px 0",
                position: "fixed",
                height: "100vh",
                top: 0,
                left: 0,
                zIndex: 100,
                boxShadow: "4px 0 24px rgba(216, 27, 96, 0.06)",
            }}>

                {/* Logo */}
                <div style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    padding: "32px 16px 24px",
                    marginBottom: 12,
                }}>
                    <div style={{
                        background: "var(--primary-layout)",
                        borderRadius: "50%",
                        padding: 4,
                        marginBottom: 12,
                        boxShadow: "0 4px 16px rgba(216,27,96,0.15)",
                    }}>
                        <img src={logoSrc} alt={empresa}
                            style={{
                                width: 76, height: 76,
                                borderRadius: "50%",
                                objectFit: "cover",
                                display: "block",
                            }}
                        />
                    </div>
                    <span style={{
                        /* Sobre sidebar oscuro (Coffe brown, Botanical) el nombre
                           va en el token de layout claro; en sidebar claro cae a
                           --primary-icons como antes. */
                        color: "var(--layout-text, var(--primary-icons))",
                        fontFamily: "var(--font-gestor-display)",
                        fontWeight: 700,
                        fontSize: "1.15rem",
                        letterSpacing: 0.4,
                        textAlign: "center",
                    }}>
                        {empresa}
                    </span>
                    <span style={{
                        /* layout-muted: sobre sidebar oscuro el token claro
                           (--text-label verde oscuro) no contrasta; los temas
                           de sidebar claro caen al fallback */
                        color: "var(--layout-muted, var(--text-label))",
                        fontSize: "0.7rem",
                        fontWeight: 500,
                        marginTop: 3,
                        letterSpacing: 0.8,
                        textTransform: "uppercase",
                    }}>
                        Panel de control
                    </span>
                </div>

                {/* Etiqueta sección */}
                <div style={{
                    padding: "0 64px 10px",
                    color: "var(--layout-muted, var(--primary-light))",
                    fontSize: "0.62rem",
                    fontWeight: 700,
                    letterSpacing: 2,
                    textTransform: "uppercase",
                    whiteSpace: "nowrap",
                }}>
                    Menú principal
                </div>

                {/* Links de navegación */}
                <nav aria-label="Menú principal" style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 2,
                    padding: "0 12px",
                }}>
                    {nav.map(item => (
                        <Link key={item.href} href={item.href}
                            aria-current={isActive(item.href) ? "page" : undefined}
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 10,
                                padding: "11px 16px",
                                borderRadius: 12,
                                /* Inactivo: layout-text pasa AA sobre el sidebar
                                   oscuro; el durazno de --primary-icons queda
                                   ~3.9:1 y solo estaba pensado para fondos claros */
                                color: isActive(item.href) ? "var(--nav-active-fg)" : "var(--layout-text, var(--primary-icons))",
                                background: isActive(item.href)
                                    ? "var(--nav-active-bg)"
                                    : "transparent",
                                textDecoration: "none",
                                fontSize: "0.875rem",
                                fontWeight: isActive(item.href) ? 700 : 600,
                                transition: "background 0.15s, color 0.15s",
                                letterSpacing: 0.1,
                            }}
                            className="nav-link"
                        >
                            <Icon name={item.icon as any} size={20} />
                            {item.label}
                        </Link>
                    ))}
                </nav>

                {/* Almacenamiento en el sidebar */}
                <div style={{ marginTop: "auto", paddingTop: 20 }}>
                    {!esDemo && <StorageMeter />}
                </div>

                {/* Footer con logout */}
                <div style={{
                    marginTop: 8,
                    padding: "16px 12px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                }}>
                    {/* Empleado activo. El cierre de su sesión vive en la
                        sección Mi sesión (/configuracion); la sidebar de
                        empleado no duplica botones. */}
                    {modoEmpleados && empleado && (
                        <div style={{
                            display: "flex", alignItems: "center", gap: 8,
                            padding: "8px 10px", borderRadius: 10, marginBottom: 2,
                            background: "var(--layout-hover, var(--primary-soft))",
                        }}>
                            <Icon name="UserRound" size={15} color="var(--layout-text, var(--primary-icons))" />
                            <div style={{ minWidth: 0 }}>
                                <p style={{
                                    margin: 0, fontSize: "0.78rem", fontWeight: 800,
                                    color: "var(--layout-text, var(--primary-icons))",
                                    overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                                }}>
                                    {empleado.nombre}
                                </p>
                                <p style={{
                                    margin: 0, fontSize: "0.6rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.6,
                                    color: "var(--layout-muted, var(--primary-light))",
                                }}>
                                    {empleado.rol_nombre || empleado.rol_clave || (empleado.es_propietario ? "Dueño" : "Empleado")}
                                </p>
                            </div>
                        </div>
                    )}
                    {/* Cerrar sesión clásico solo para dueño/admin: el empleado
                        cierra la suya desde Configuración. */}
                    {!(modoEmpleados && empleado) && (
                        <button
                            id="btn-logout"
                            onClick={handleLogout}
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                                width: "100%",
                                padding: "10px 16px",
                                background: "none",
                                border: "1.5px solid var(--layout-border, var(--border-default))",
                                borderRadius: 12,
                                color: "var(--layout-text, var(--primary-icons))",
                                fontSize: "0.8rem",
                                fontWeight: 700,
                                cursor: "pointer",
                                transition: "background 0.15s",
                            }}
                            onMouseEnter={e => (e.currentTarget.style.background = "var(--layout-hover, var(--primary-soft))")}
                            onMouseLeave={e => (e.currentTarget.style.background = "none")}
                        >
                            <Icon name="LogOut" size={16} />
                            {esDemo ? "Finalizar demo" : "Cerrar sesión"}
                        </button>
                    )}
                    <p style={{
                        color: "var(--layout-muted, var(--primary-light))",
                        fontSize: "0.65rem",
                        fontWeight: 500,
                        textAlign: "center",
                        margin: 0,
                        letterSpacing: 0.3,
                    }}>
                        Nezzura Digital
                    </p>
                </div>
            </aside>

            {/* ── Contenido principal ── */}
            <main className={`app-main md:ml-[240px] ${pathname === "/" && !esServicios ? "app-main--pos" : ""}`} style={{
                flex: 1,
                minWidth: 0,
                minHeight: "100vh",
                background: "var(--surface-page)",
            }}>
                {children}
            </main>

            {/* Alertas móviles: tráfico (arriba) y almacenamiento (abajo) */}
            {!esDemo && (
                <div className="md:hidden">
                    <TrafficMeter modo="alerta" />
                    <StorageMeter modo="alerta" />
                </div>
            )}

            {/* ── Bottom Navigation móvil ── */}
            <MobileBottomNav items={nav} pathname={pathname} />

            {/* [TEMPORAL] Guarda los cambios de la demo en la seed (solo next dev) */}
            {esDemo && <SyncSeedDemo />}

        </div>
    )
}
