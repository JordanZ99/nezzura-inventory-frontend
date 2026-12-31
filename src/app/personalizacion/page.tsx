"use client"
// ==============================================================================
// src/app/personalizacion/page.tsx
// Ajustes — índice (patrón apps sociales): perfil del negocio + grupos de
// filas que llevan a subpáginas con URL propia. Aquí NO hay formularios:
// cada fila muestra un resumen del estado actual y navega al detalle.
//
// Permisos:
//   - `ajustes` → ve el índice completo (filtrado por modo nube/local/demo).
//   - solo `empleados` (p. ej. Gerente) → se le lleva directo a Empleados y roles.
// ==============================================================================

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useTenant } from "@/contexts/TenantContext"
import { useEmpleado } from "@/contexts/EmpleadoContext"
import { useModoApp } from "@/hooks/useModoApp"
import { useAlmacenamiento } from "@/hooks/useAlmacenamiento"
import { useCerrarSesion } from "@/hooks/useCuentaSesion"
import { fmtPeso } from "@/lib/api/almacenamiento"
import { nombreCatalogo } from "@/lib/nombre-catalogo"
import { obtenerTemaGestor, nombreTemaGestor } from "@/lib/temas"
import { AjustesFila, AjustesFilaBoton, AjustesGrupo } from "@/components/ajustes/AjustesLista"
import { CargandoBloque } from "@/components/ui/Loader"
import Icon from "@/components/ui/Icon"

export default function AjustesPage() {
    const router = useRouter()
    const { tenant } = useTenant()
    const { puede, empleado } = useEmpleado()
    const { cargando: cargandoModo, modoLocal, esDemo } = useModoApp()
    const { data: uso } = useAlmacenamiento()
    const cerrarSesion = useCerrarSesion()

    const [tema, setTema] = useState("default")
    useEffect(() => { setTema(obtenerTemaGestor()) }, [])

    const puedeAjustes = puede("ajustes")
    const puedeEmpleados = puede("empleados")
    const Nombre = nombreCatalogo(tenant?.giro)

    // Un rol que solo puede gestionar empleados no necesita ver un índice con
    // grupos vacíos: aterriza directo en su única pantalla.
    useEffect(() => {
        if (!cargandoModo && !puedeAjustes && puedeEmpleados) {
            router.replace("/personalizacion/negocio/empleados")
        }
    }, [cargandoModo, puedeAjustes, puedeEmpleados, router])

    if (cargandoModo) {
        return (
            <div className="ajustes-pagina ajustes-raiz">
                <div className="ajustes-seccion">
                    <CargandoBloque mensaje="Cargando ajustes…" tamano="md" />
                </div>
            </div>
        )
    }

    if (!puedeAjustes) {
        if (puedeEmpleados) {
            return (
                <div className="ajustes-pagina ajustes-raiz">
                    <div className="ajustes-seccion">
                        <CargandoBloque mensaje="Abriendo Empleados y roles…" tamano="md" />
                    </div>
                </div>
            )
        }
        return (
            <div className="ajustes-pagina ajustes-raiz">
                <h1 className="ajustes-titulo" style={{ marginBottom: 14 }}>Ajustes</h1>
                <div className="ajustes-seccion">
                    <Icon name="Lock" size={28} color="var(--text-secondary)" />
                    <p className="ajustes-fila-titulo" style={{ margin: 0 }}>Tu rol no tiene permiso para ver Ajustes</p>
                    <p className="ajustes-ayuda">Pide al dueño que active el permiso «Ajustes» en tu rol.</p>
                </div>
            </div>
        )
    }

    const plan = esDemo ? "Cuenta demo" : tenant?.plan === "plus" ? "Plan Plus" : "Plan Básico"
    const perfilSub = [plan, empleado?.nombre].filter(Boolean).join(" · ")

    const respaldoSub = uso
        ? `${fmtPeso(uso.bytes_usados)} de ${fmtPeso(uso.limite_bytes)}`
        : "Respaldos y espacio"
    const offlineSub = modoLocal && !esDemo ? "Activo en este dispositivo" : "Inactivo en este dispositivo"
    const horarioSub = tenant?.zona_horaria ? tenant.zona_horaria : "Zona horaria y descanso"
    const inventarioSub = tenant
        ? (tenant.controlar_inventario !== false ? "Activado" : "Modo sin inventario")
        : "Stock y agotados"
    const clientesSub = tenant
        ? (tenant.clientes_activos ? "Activada" : "Desactivada")
        : "Datos y campos del cliente"
    const puntosSub = tenant
        ? (tenant.puntos_activos ? "Activado" : "Desactivado")
        : "Recompensas por compra"

    return (
        <div className="ajustes-pagina ajustes-raiz">
            <h1 className="ajustes-titulo" style={{ marginBottom: 14 }}>Ajustes</h1>
            <div className="ajustes-perfil">
                <img
                    src={tenant?.logo || "/logo.png"}
                    alt={tenant?.empresa || "Logo del negocio"}
                    className="ajustes-perfil-logo"
                />
                <div className="ajustes-perfil-info">
                    <p className="ajustes-perfil-nombre">{tenant?.empresa || "Mi negocio"}</p>
                    <p className="ajustes-perfil-sub">{perfilSub}</p>
                </div>
            </div>

            <AjustesGrupo titulo="Cuenta y app">
                <AjustesFila href="/personalizacion/cuenta" icono="UserRound" titulo="Tu cuenta" subtitulo="Correo de la cuenta" />
                <AjustesFila href="/personalizacion/respaldo" icono="HardDrive" titulo="Almacenamiento y respaldo" subtitulo={respaldoSub} />
                <AjustesFila href="/personalizacion/apariencia" icono="Palette" titulo="Apariencia" subtitulo={nombreTemaGestor(tema)} />
                {!esDemo && (
                    <AjustesFila href="/personalizacion/offline" icono="CloudOff" titulo="Modo offline" subtitulo={offlineSub} />
                )}
            </AjustesGrupo>

            <AjustesGrupo titulo="Negocio">
                <AjustesFila href="/personalizacion/negocio" icono="Store" titulo="Perfil del negocio" subtitulo="Logo, nombre y contacto" />
                <AjustesFila href="/personalizacion/negocio/horario" icono="Clock" titulo="Horario y descanso" subtitulo={horarioSub} />
                <AjustesFila href="/personalizacion/negocio/terminales" icono="CreditCard" titulo="Terminales y comisiones" subtitulo="Tarifas y comisión automática" />
                {puedeEmpleados && !modoLocal && (
                    <AjustesFila href="/personalizacion/negocio/empleados" icono="Users" titulo="Empleados y roles" subtitulo="Equipo, roles y dispositivos" />
                )}
            </AjustesGrupo>

            <AjustesGrupo titulo="Ventas">
                <AjustesFila href="/personalizacion/ventas/inventario" icono="Package" titulo="Control de inventario" subtitulo={inventarioSub} />
                <AjustesFila href="/personalizacion/ventas/clientes" icono="Contact" titulo="Cartera de clientes" subtitulo={clientesSub} />
                <AjustesFila href="/personalizacion/ventas/puntos" icono="Star" titulo="Puntos de fidelidad" subtitulo={puntosSub} />
            </AjustesGrupo>

            <AjustesGrupo titulo={Nombre}>
                {!modoLocal ? (
                    <>
                        <AjustesFila href="/personalizacion/catalogo/compartir" icono="Share2" titulo="Publicar y compartir" subtitulo="Estado, enlace y código QR" />
                        <AjustesFila href="/personalizacion/catalogo/diseno" icono="LayoutTemplate" titulo="Diseño" subtitulo="Plantilla, portada y paleta" />
                        <AjustesFila href="/personalizacion/catalogo/contenido" icono="FileText" titulo="Contenido" subtitulo="Títulos, anuncios y cierre" />
                        <AjustesFila href="/personalizacion/catalogo/secciones" icono="ListTree" titulo="Secciones y productos" subtitulo="Categorías y orden visibles" />
                        <AjustesFila href="/personalizacion/catalogo/comportamiento" icono="ShoppingBasket" titulo="Comportamiento y canasta" subtitulo="Página y pedidos por chat" />
                    </>
                ) : esDemo ? (
                    <>
                        <AjustesFila href="/personalizacion/catalogo/compartir" icono="Share2" titulo="Catálogo público" subtitulo="Enlace, QR y vista del catálogo demo" />
                        <AjustesFila href="/personalizacion/catalogo/diseno" icono="LayoutTemplate" titulo="Diseño" subtitulo="Plantilla, portada y paleta" />
                        <AjustesFila href="/personalizacion/catalogo/contenido" icono="FileText" titulo="Contenido" subtitulo="Títulos, anuncios y cierre" />
                        <AjustesFila href="/personalizacion/catalogo/secciones" icono="ListTree" titulo="Secciones y productos" subtitulo="Categorías y orden visibles" />
                        <AjustesFila href="/personalizacion/catalogo/comportamiento" icono="ShoppingBasket" titulo="Comportamiento y canasta" subtitulo="Página y pedidos por chat" />
                    </>
                ) : (
                    <AjustesFila
                        href="/personalizacion/catalogo/compartir"
                        icono="Globe"
                        titulo="Publicar en línea"
                        subtitulo="Subir cambios del catálogo"
                    />
                )}
            </AjustesGrupo>

            {!modoLocal && (
                <AjustesGrupo titulo="Conexiones">
                    <AjustesFila href="/personalizacion/conexiones/ia" icono="Bot" titulo="Conectar mi IA" subtitulo="Agentes, roles y claves de acceso" />
                </AjustesGrupo>
            )}

            <div className="ajustes-grupo">
                <div className="ajustes-lista">
                    <AjustesFilaBoton
                        icono="LogOut"
                        titulo={esDemo ? "Finalizar demo" : "Cerrar sesión"}
                        onClick={() => void cerrarSesion()}
                        peligro
                    />
                </div>
            </div>
        </div>
    )
}
