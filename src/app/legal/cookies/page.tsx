// ==============================================================================
// src/app/legal/cookies/page.tsx
// Política de cookies y almacenamiento local (página pública, sin menú del
// gestor). Describe el inventario real que usa la aplicación; si en el futuro
// se agrega analítica o marketing, actualizar esta lista y el AvisoCookies.
// ==============================================================================

import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
    title: "Política de cookies | Nezzura Digital",
    description: "Uso de cookies y almacenamiento local en Nezzura Digital y los catálogos públicos.",
}

const SECCIONES = [
    {
        titulo: "Gestor de inventario y punto de venta",
        filas: [
            ["Sesión de Supabase", "Cookies y almacenamiento local", "Mantener iniciada la sesión del dueño o administrador. Esencial.", "Hasta cerrar sesión o vencer la sesión"],
            ["Sesión de empleado (`nezzura_empleado_sesion`)", "Cookie HttpOnly y cookie bandera `nezzura_empleado`", "Autenticar al empleado con passkey en el servidor. Esencial.", "30 días deslizantes / bandera 1 año"],
            ["Tema del gestor (`tema`)", "Almacenamiento local y cookie", "Recordar el tema visual elegido en este navegador. Preferencia.", "1 año"],
            ["Modo offline / demo (`nezzura_modo`, datos locales)", "Almacenamiento local / IndexedDB", "Operar en modo offline híbrido o demo en este dispositivo. Esencial para ese modo.", "Hasta borrar datos del sitio"],
            ["POS y conteos (`pos_carrito`, `pos_precios`, respaldos de conteo)", "Almacenamiento local", "Conservar el carrito, precios en edición y respaldo temporal de un conteo. Esencial para la operación.", "Temporal / hasta cerrar o limpiar"],
            ["Caché de la PWA (`sw.js`)", "Caché del navegador", "Servir la aplicación instalada sin conexión. Esencial para el modo PWA.", "Hasta actualización o borrado de caché"],
        ],
    },
    {
        titulo: "Catálogo público (clientes del negocio)",
        filas: [
            ["Idioma (`catalogo_idioma:{slug}` / cookie `catalogo_idioma_{slug}`)", "Almacenamiento local y cookie", "Recordar el idioma elegido en la primera visita para no preguntar de nuevo. Preferencia.", "1 año"],
            ["Canasta (`catalogo_canasta:{slug}`)", "Almacenamiento local", "Guardar los productos seleccionados antes de enviar el pedido por WhatsApp o Instagram. Esencial para la canasta.", "Hasta vaciar la canasta o borrar datos del sitio"],
            ["Aviso de cookies (`nezzura_cookies_consent_v1`)", "Almacenamiento local y cookie", "Recordar que el aviso ya fue leído. Preferencia.", "1 año"],
        ],
    },
]

export default function PoliticaCookiesPage() {
    return (
        <main className="legal-pagina">
            <div className="legal-contenedor">
                <p className="legal-volver">
                    <Link href="/">← Nezzura Digital</Link>
                </p>
                <h1 className="legal-titulo">Política de cookies y almacenamiento local</h1>
                <p className="legal-intro">
                    Esta página explica qué cookies y qué almacenamiento local usan el gestor
                    de Nezzura Digital y los catálogos públicos alojados en la plataforma.
                    No usamos cookies de publicidad, analítica ni píxeles de rastreo de terceros.
                </p>

                <section className="legal-seccion">
                    <h2>¿Qué son?</h2>
                    <p>
                        Las cookies son pequeños archivos que el navegador guarda para recordar
                        información entre visitas. El almacenamiento local (<code>localStorage</code>)
                        e IndexedDB funcionan de forma parecida, pero se guardan solo en tu
                        dispositivo y no se envían automáticamente al servidor en cada petición.
                    </p>
                </section>

                {SECCIONES.map(seccion => (
                    <section className="legal-seccion" key={seccion.titulo}>
                        <h2>{seccion.titulo}</h2>
                        <div className="legal-tabla-caja">
                            <table className="legal-tabla">
                                <thead>
                                    <tr>
                                        <th>Nombre / clave</th>
                                        <th>Tipo</th>
                                        <th>Para qué sirve</th>
                                        <th>Duración</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {seccion.filas.map(([nombre, tipo, uso, duracion]) => (
                                        <tr key={nombre}>
                                            <td><code>{nombre}</code></td>
                                            <td>{tipo}</td>
                                            <td>{uso}</td>
                                            <td>{duracion}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                ))}

                <section className="legal-seccion">
                    <h2>Cómo controlarlas</h2>
                    <p>
                        Puedes bloquear o borrar cookies y almacenamiento local desde la
                        configuración de tu navegador. Si borras el almacenamiento del sitio,
                        se olvidarán el idioma elegido, el tema y la canasta; el aviso de
                        cookies podría volver a mostrarse. Algunas funciones esenciales, como
                        iniciar sesión o el modo offline, pueden dejar de funcionar si bloqueas
                        todo el almacenamiento.
                    </p>
                </section>

                <section className="legal-seccion">
                    <h2>Proveedores y servicios</h2>
                    <p>
                        La plataforma se apoya en proveedores de infraestructura y servicios
                        (por ejemplo, hosting, base de datos, entrega de imágenes y pagos) que
                        pueden recibir datos técnicos como dirección IP, fecha/hora o agente de
                        usuario para prestar el servicio y proteger la seguridad. No se usan
                        para publicidad ni para crear perfiles de navegación.
                    </p>
                </section>

                <section className="legal-seccion">
                    <h2>Contacto y actualizaciones</h2>
                    <p>
                        Si tienes dudas sobre esta política, utiliza los canales de contacto
                        publicados por el negocio o por Nezzura Digital. Podemos actualizar
                        esta política cuando cambien las funcionalidades o los proveedores; la
                        versión vigente será la publicada en esta página.
                    </p>
                </section>
            </div>
        </main>
    )
}
