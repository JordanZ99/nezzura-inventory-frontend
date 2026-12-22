"use client"
// ==============================================================================
// src/components/AppShell.tsx
// Shell del layout: sidebar, bottom-nav, medidores y botón logout.
//
// Con `tenant.modo_empleados` apagado (default) se comporta como siempre: sin
// PIN, sin restricciones de rol y el menú clásico por giro.
// Encendido (migración 092):
//   - Exige una sesión de empleado en la tablet; si no la hay, el home muestra
//     LoginEmpleado y cualquier otra ruta regresa a "/".
//   - El menú se arma EXACTAMENTE en el orden de `empleado.interfaz`.
//   - Si el rol no incluye la sección de la ruta actual, redirige a su
//     `inicio` (si está permitido) o a la primera sección permitida.
//   - Tras iniciar sesión en "/", si su inicio es otra ruta, aterriza ahí una
//     sola vez (después puede navegar libremente por sus secciones).
//
// Se oculta completamente en /login y en el catálogo público.
// ==============================================================================

import { useEffect, useRef, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import Link from "next/link"
import Icon from "@/components/ui/Icon"
import { supabase } from "@/lib/supabase"
import { obtenerTemaGestor } from "@/lib/temas"
import { useTenant } from "@/contexts/TenantContext"
import { useEmpleado } from "@/contexts/EmpleadoContext"
import { useModulo } from "@/hooks/useModulo"
import { obtenerModo } from "@/lib/local/modo"
import { salirModoOffline } from "@/lib/local/hibrido"
import { reiniciarDemo, salirDemo } from "@/lib/local/demo"
import { rutaDeSeccion, seccionDeRuta } from "@/lib/roles"
import StorageMeter from "@/components/ui/StorageMeter"
import TrafficMeter from "@/components/ui/TrafficMeter"
import MobileBottomNav from "@/components/MobileBottomNav"
import { CargandoPantalla } from "@/components/ui/Loader"
import type { SeccionInterfaz } from "@/types"

interface NavItem {
    href: string
    icon: string
    label: string
    seccion: SeccionInterfaz
}

/** Construye los ítems de menú disponibles para las secciones del sistema. */
function navsPorSeccion(esServicios: boolean): Record<SeccionInterfaz, NavItem> {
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
        empleados: { href: "/empleados", icon: "Users", label: "Empleados", seccion: "empleados" },
        ajustes: { href: "/personalizacion", icon: "UserRoundPen", label: "Ajustes", seccion: "ajustes" },
    }
}

export default function AppShell({ children }: { children: React.ReactNode }) {
    const pathname = usePathname()
    const router = useRouter()

    // Re-aplica el tema guardado tras la hidratación de React.
    useEffect(() => {
        try {
            document.documentElement.setAttribute('data-theme', obtenerTemaGestor())
        } catch (e) { }
    }, [])

    const isLoginPage = pathname === "/login"
    const isCatalogo = pathname.startsWith("/catalogo")
    const isDemoPage = pathname === "/demo"
    const { tenant } = useTenant()
    const esServicios = useModulo("cobros")
    const { empleado, cargando: cargandoEmpleado, modoEmpleados, salir } = useEmpleado()

    // El modo demo vive en localStorage/cookie: se lee tras montar para no
    // romper la hidratación (en el servidor siempre no hay demo).
    const [esDemo, setEsDemo] = useState(false)
    const [reiniciandoDemo, setReiniciandoDemo] = useState(false)
    const [errorDemo, setErrorDemo] = useState<string | null>(null)
    useEffect(() => {
        setEsDemo(!isLoginPage && !isCatalogo && !isDemoPage && obtenerModo() === "demo")
    }, [pathname, isLoginPage, isCatalogo, isDemoPage])

    async function handleReiniciarDemo() {
        if (reiniciandoDemo) return
        setReiniciandoDemo(true)
        setErrorDemo(null)
        try {
            await reiniciarDemo()
            window.location.reload()
        } catch (e) {
            setErrorDemo(e instanceof Error ? e.message : "No se pudo reiniciar la demo. Intenta de nuevo.")
            setReiniciandoDemo(false)
        }
    }

    // Sin empleado con el modo encendido: el home muestra LoginEmpleado a
    // pantalla completa y cualquier otra ruta se regresa a "/".
    const sinEmpleado = modoEmpleados && !cargandoEmpleado && !empleado

    // Destino válido para el rol: su pantalla de inicio si está en su interfaz;
    // si no, la primera sección permitida; si no hay interfaz, "/".
    const interfaz = empleado?.interfaz ?? []
    // "gastos" ahora es una pestaña dentro de Estadísticas: un rol con permiso
    // de gastos entra a /estadisticas (la página abre directo esa pestaña).
    const permiteEstadisticas = interfaz.includes("estadisticas") || interfaz.includes("gastos")
    const seccionPermitida = (seccion: SeccionInterfaz): boolean =>
        seccion === "estadisticas" ? permiteEstadisticas : interfaz.includes(seccion)
    let destinoInicio = "/"
    if (empleado && interfaz.length > 0) {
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
        ? `${empleado.id ?? "sin-id"}:${empleado.nombre}:${empleado.inicio}`
        : ""
    const ultimoInicioAplicado = useRef<string | null>(null)

    useEffect(() => {
        if (!empleado) ultimoInicioAplicado.current = null
    }, [empleado])

    useEffect(() => {
        if (isLoginPage || isCatalogo) return
        if (sinEmpleado && pathname !== "/") router.replace("/")
    }, [sinEmpleado, pathname, router, isLoginPage, isCatalogo])

    useEffect(() => {
        if (isLoginPage || isCatalogo) return
        if (!modoEmpleados || cargandoEmpleado || !empleado) return
        if (!empleado.interfaz || empleado.interfaz.length === 0) return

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
    }, [pathname, empleado, modoEmpleados, cargandoEmpleado, destinoInicio, claveSesion, router, isLoginPage, isCatalogo])

    // ── Menú: clásico por giro con el modo apagado; por rol con el modo encendido ──
    const mapaNav = navsPorSeccion(esServicios)
    // Gastos vive dentro de Estadísticas: fuera del menú como sección aparte.
    const navClasico: SeccionInterfaz[] = esServicios
        ? ["pos", "inventario", "estadisticas", "ordenes", "cobros", "ajustes"]
        : ["pos", "inventario", "estadisticas", "ajustes"]
    const seccionesNav: SeccionInterfaz[] = []
    const seccionesBrutas: SeccionInterfaz[] = modoEmpleados && empleado ? empleado.interfaz : navClasico
    for (const s of seccionesBrutas) {
        const destino: SeccionInterfaz = s === "gastos" ? "estadisticas" : s
        if (mapaNav[destino] && !seccionesNav.includes(destino)) seccionesNav.push(destino)
    }
    const nav: NavItem[] = seccionesNav.map(s => mapaNav[s])

    const logoSrc = tenant?.logo || "/logo.png"
    const empresa = tenant?.empresa || "..."

    async function handleLogout() {
        // Cerrar sesión del EMPLEADO en esta tablet (no solo la de Supabase):
        // revoca la sesión en el servidor y limpia token/snapshot. Sin esto, la
        // siguiente persona entraría directo con el rol anterior.
        await salir()
        // ── DEMO: sin sesión que cerrar; se sale del modo demo (los datos
        // ficticios de este navegador se conservan para la próxima visita). ──
        if (obtenerModo() === "demo") {
            salirDemo()
            window.location.assign("/login")
            return
        }
        // ── OFFLINE HÍBRIDO: no hay sesión Supabase que cerrar mientras se
        // opera offline; se SALE del modo limpiando el flag (los datos del
        // negocio quedan en el aparato) y se vuelve al login normal. ──
        if (obtenerModo() === "local") {
            salirModoOffline()
            router.replace("/login")
            return
        }
        await supabase.auth.signOut()
        router.replace("/login")
    }

    function cambiarEmpleado() {
        void salir()
        if (pathname !== "/") router.replace("/")
    }

    // En login, demo y catálogo público: solo children (sin sidebar)
    if (isLoginPage || isCatalogo || isDemoPage) {
        return <>{children}</>
    }
    // Mientras se lee la sesión con el modo encendido no se pinta el shell.
    // En el home el loader lo muestra EmpleadoGate; en rutas internas se usa
    // el loader neutro para no dejar un hueco en blanco durante la espera.
    if (modoEmpleados && cargandoEmpleado) {
        return pathname === "/" ? <>{children}</> : (
            <CargandoPantalla
                mensaje="Cargando…"
                fondo="var(--gradient-1)"
                colorTexto="#fff"
                colorBarra="#fff"
                fondoBarra="rgba(255,255,255,0.25)"
            />
        )
    }
    // Sin empleado en el modo encendido: el home muestra el login a pantalla
    // completa; si se estaba en otra ruta, el effect ya está redirigiendo.
    if (sinEmpleado) {
        return pathname === "/" ? <>{children}</> : (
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
                        color: "var(--primary-icons)",
                        fontWeight: 800,
                        fontSize: "1.05rem",
                        letterSpacing: 0.3,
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

                {/* Links de navegación (orden del rol cuando modo_empleados está activo) */}
                <nav style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 2,
                    padding: "0 12px",
                }}>
                    {nav.map(item => (
                        <Link key={item.href} href={item.href}
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 10,
                                padding: "11px 16px",
                                borderRadius: 12,
                                /* Inactivo: layout-text pasa AA sobre el sidebar
                                   oscuro; el durazno de --primary-icons queda
                                   ~3.9:1 y solo estaba pensado para fondos claros */
                                color: isActive(item.href) ? "var(--primary-dark)" : "var(--layout-text, var(--primary-icons))",
                                background: isActive(item.href)
                                    ? "var(--primary-layout)"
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

                {/* Medidores (tráfico 093 + almacenamiento 071): anclados al fondo
                    junto al footer, con aire respecto al menú */}
                <div style={{ marginTop: "auto", paddingTop: 20 }}>
                    {!esDemo && (
                        <>
                            <TrafficMeter modo="completo" />
                            <StorageMeter />
                        </>
                    )}
                </div>

                {/* Footer con logout */}
                <div style={{
                    marginTop: 8,
                    padding: "16px 12px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                }}>
                    {/* Empleado activo en la tablet + cambio rápido de turno */}
                    {modoEmpleados && empleado && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 2 }}>
                            <div style={{
                                display: "flex", alignItems: "center", gap: 8,
                                padding: "8px 10px", borderRadius: 10,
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
                            <button
                                onClick={cambiarEmpleado}
                                style={{
                                    display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                                    width: "100%", padding: "9px 12px",
                                    background: "none",
                                    border: "1.5px dashed var(--layout-border, var(--border-primary))",
                                    borderRadius: 12,
                                    color: "var(--layout-text, var(--primary-icons))",
                                    fontSize: "0.75rem", fontWeight: 700, cursor: "pointer",
                                }}
                            >
                                <Icon name="ArrowLeftRight" size={14} />
                                Cambiar empleado
                            </button>
                        </div>
                    )}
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
                            border: "1.5px solid var(--layout-border, var(--border-primary))",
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
                        Cerrar sesión
                    </button>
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
            {/* El padding inferior vive en .app-main (globals.css): el home del
                POS lo anula en escritorio para usar 100dvh sin hueco inferior. */}
            <main className={`app-main md:ml-[240px] ${pathname === "/" && !esServicios ? "app-main--pos" : ""}`} style={{
                flex: 1,
                minWidth: 0,
                minHeight: "100vh",
                background: "var(--bg-app)",
            }}>
                {esDemo && (
                    <div className="demo-banner" role="status">
                        <span className="demo-banner-texto">
                            <Icon name="Sparkles" size={14} />
                            Modo demo · datos ficticios guardados solo en este navegador
                            {errorDemo && (
                                <span role="alert" style={{ display: "block", marginTop: 2, fontWeight: 700 }}>
                                    {errorDemo}
                                </span>
                            )}
                        </span>
                        <div className="demo-banner-acciones">
                            <button type="button" onClick={handleReiniciarDemo} disabled={reiniciandoDemo}>
                                <Icon name="RefreshCw" size={12} />
                                {reiniciandoDemo ? "Reiniciando…" : "Reiniciar demo"}
                            </button>
                            <button type="button" onClick={handleLogout}>
                                <Icon name="LogOut" size={12} />
                                Salir
                            </button>
                        </div>
                    </div>
                )}
                {children}
            </main>

            {/* Alertas móviles: tráfico (arriba) y almacenamiento (abajo), solo
                aparecen al cruzar los umbrales; nunca estorban al POS */}
            {!esDemo && (
                <div className="md:hidden">
                    <TrafficMeter modo="alerta" />
                    <StorageMeter modo="alerta" />
                </div>
            )}

            {/* ── Bottom Navigation móvil con efecto Liquid Bulge ── */}
            <MobileBottomNav items={nav} pathname={pathname} />

        </div>
    )
}
