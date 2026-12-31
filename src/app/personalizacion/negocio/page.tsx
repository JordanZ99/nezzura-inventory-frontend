"use client"
// ==============================================================================
// src/app/personalizacion/negocio/page.tsx
// Ajustes → Perfil del negocio: logo, nombre, datos de contacto/redes y modo
// de precio sugerido del POS. Todo se autoguarda (debounce para textos,
// inmediato para selectores/subida); ya no hay botón "Guardar cambios" ni
// campo manual de URL de Cloudinary.
// ==============================================================================

import { useEffect, useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useTenant } from "@/contexts/TenantContext"
import { useAutoguardado } from "@/hooks/useAutoguardado"
import { useModoApp } from "@/hooks/useModoApp"
import { useToast } from "@/components/ui/Toast"
import AjustesPagina from "@/components/ajustes/AjustesPagina"
import ImageCropperModal from "@/components/ui/ImageCropperModal"
import Icon from "@/components/ui/Icon"
import { api } from "@/lib/api"
import { inventarioQueryKeys } from "@/lib/inventarioQueries"
import type { ContactoNegocio } from "@/types"

interface CamposPerfil extends Record<string, unknown> {
    empresa: string
    telefono: string
    correo: string
    instagram: string
    facebook: string
    tiktok: string
    sitio_web: string
    maps: string
}

const CAMPOS_CONTACTO: { campo: keyof ContactoNegocio; label: string; placeholder: string; hint?: string; max: number; ancho?: boolean }[] = [
    { campo: "telefono", label: "Teléfono", placeholder: "Ej: +52 987 123 4567", max: 120 },
    { campo: "correo", label: "Correo", placeholder: "Ej: contacto@hola.com", max: 120 },
    { campo: "instagram", label: "Instagram", placeholder: "Ej: @hola o link", max: 120 },
    { campo: "facebook", label: "Facebook", placeholder: "Ej: facebook.com/hola", max: 120 },
    { campo: "tiktok", label: "TikTok", placeholder: "Ej: @hola o link", max: 120 },
    { campo: "sitio_web", label: "Sitio web", placeholder: "Ej: https://tusitio.com", max: 300 },
    {
        campo: "maps",
        label: "Ubicación (Google Maps)",
        placeholder: "Ej: 8F26+3F Cancún, Q.R. o link del lugar",
        hint: "Acepta el Plus Code o el link del lugar — ideal para negocios físicos.",
        max: 300,
        ancho: true,
    },
]

export default function PerfilNegocioAjustesPage() {
    const { tenant, actualizar } = useTenant()
    const { mostrarMsg } = useToast()
    const queryClient = useQueryClient()
    const { modoLocal } = useModoApp()

    const [empresa, setEmpresa] = useState("")
    const [contacto, setContacto] = useState<ContactoNegocio>({
        telefono: "", correo: "", instagram: "", facebook: "", tiktok: "", sitio_web: "", maps: "",
    })
    const inicializadoPara = useRef<string | null>(null)

    // Sincronizar el formulario UNA vez por tenant: no debe pisar lo que el
    // usuario está escribiendo cuando el contexto se actualiza tras guardar.
    useEffect(() => {
        if (!tenant || inicializadoPara.current === tenant.tenant_id) return
        inicializadoPara.current = tenant.tenant_id
        setEmpresa(tenant.empresa || "")
        setContacto({
            telefono: tenant.telefono || "",
            correo: tenant.correo || "",
            instagram: tenant.instagram || "",
            facebook: tenant.facebook || "",
            tiktok: tenant.tiktok || "",
            sitio_web: tenant.sitio_web || "",
            maps: tenant.maps || "",
        })
    }, [tenant])

    const { estado, programar, cancelarCampos } = useAutoguardado<CamposPerfil>(
        async cambios => { await actualizar(cambios) },
        { onError: err => mostrarMsg(false, err instanceof Error ? err.message : "Error al guardar") },
    )

    // ── Logo (recorte 1:1 → subida → actualizar tenant) ──
    const inputFileRef = useRef<HTMLInputElement>(null)
    const [logoCrop, setLogoCrop] = useState<{ url: string } | null>(null)
    const [subiendoLogo, setSubiendoLogo] = useState(false)

    function handleLogoFile(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0]
        if (!file) return
        setLogoCrop({ url: URL.createObjectURL(file) })
        // Permitir volver a seleccionar el mismo archivo.
        ;(e.target as HTMLInputElement).value = ""
    }

    function cancelarLogoCrop() {
        if (!logoCrop) return
        URL.revokeObjectURL(logoCrop.url)
        setLogoCrop(null)
    }

    async function handleLogoCropComplete(blob: Blob) {
        if (!logoCrop || !tenant) return
        const urlLocal = logoCrop.url
        setLogoCrop(null)
        URL.revokeObjectURL(urlLocal)
        setSubiendoLogo(true)
        try {
            const nombreClave = `_logo_${tenant.tenant_id.slice(0, 8)}`
            const { ruta } = await api.subirFoto(nombreClave, blob as File)
            try {
                await actualizar({ logo: ruta })
            } catch (errGuardado) {
                // El perfil no guardó el logo nuevo: el asset recién subido
                // quedó huérfano, se limpia en Cloudinary.
                api.borrarImagen(ruta).catch(() => {})
                throw errGuardado
            }
            // El backend (actualizar_config_perfil) limpia el logo anterior en
            // Cloudinary tras guardar el nuevo, sólo si ya nadie lo referencia.
            mostrarMsg(true, "Logo actualizado")
        } catch (err) {
            mostrarMsg(false, err instanceof Error ? err.message : "Error al subir el logo")
        } finally {
            setSubiendoLogo(false)
        }
    }

    // ── Precio sugerido del POS (endpoint propio del perfil) ──
    const [modoPrecio, setModoPrecio] = useState("antiguo")
    const [guardandoModo, setGuardandoModo] = useState(false)
    useEffect(() => {
        let vivo = true
        api.getPerfil()
            .then(p => { if (vivo) setModoPrecio(p.modo_precio_sugerido || "antiguo") })
            .catch(() => { /* se queda el default */ })
        return () => { vivo = false }
    }, [])

    async function cambiarModoPrecio(modo: string) {
        const anterior = modoPrecio
        setModoPrecio(modo)
        setGuardandoModo(true)
        try {
            await api.actualizarModoPrecioSugerido(modo)
            if (tenant?.tenant_id) {
                await queryClient.invalidateQueries({
                    queryKey: inventarioQueryKeys.productos(tenant.tenant_id),
                    refetchType: "active",
                })
            }
            mostrarMsg(true, "Precio sugerido actualizado")
        } catch (err) {
            setModoPrecio(anterior)
            mostrarMsg(false, err instanceof Error ? err.message : "Error guardando el precio sugerido")
        } finally {
            setGuardandoModo(false)
        }
    }

    // ── Handlers de texto ──
    function cambiarEmpresa(valor: string) {
        setEmpresa(valor)
        const limpio = valor.trim()
        if (!limpio) {
            // Si vació el campo no debe dispararse el guardado del texto
            // anterior que seguía esperando en el debounce.
            cancelarCampos(["empresa"])
            return
        }
        programar({ empresa: limpio })
    }

    function terminarEmpresa() {
        const limpio = empresa.trim()
        if (!limpio) {
            cancelarCampos(["empresa"])
            setEmpresa(tenant?.empresa || "")
            mostrarMsg(false, "El nombre del negocio no puede estar vacío")
            return
        }
        if (limpio !== empresa) {
            setEmpresa(limpio)
            programar({ empresa: limpio }, true)
        }
    }

    function cambiarContacto(campo: keyof ContactoNegocio, valor: string) {
        setContacto(prev => ({ ...prev, [campo]: valor }))
        programar({ [campo]: valor.trim() })
    }

    function terminarContacto(campo: keyof ContactoNegocio) {
        const valor = contacto[campo]
        const limpio = valor.trim()
        if (limpio !== valor) {
            setContacto(prev => ({ ...prev, [campo]: limpio }))
            programar({ [campo]: limpio }, true)
        }
    }

    return (
        <>
            <AjustesPagina
                titulo="Perfil del negocio"
                descripcion="Cómo se ve y se contacta tu negocio en el gestor, el catálogo público y los mensajes de pedido."
                estado={estado}
            >
                <div className="ajustes-seccion">
                    <h2 className="ajustes-seccion-titulo">Identidad</h2>

                    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                        <div
                            style={{
                                width: 76, height: 76, borderRadius: "50%",
                                border: "2px solid var(--border-default)", overflow: "hidden",
                                background: "var(--surface-sunken)", flexShrink: 0,
                                display: "flex", alignItems: "center", justifyContent: "center",
                            }}
                        >
                            {tenant?.logo ? (
                                <img src={tenant.logo} alt="Logo del negocio" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                            ) : (
                                <Icon name="ImageOff" size={28} color="var(--text-secondary)" />
                            )}
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-start", minWidth: 0 }}>
                            <input
                                ref={inputFileRef}
                                type="file"
                                accept="image/*"
                                style={{ display: "none" }}
                                onChange={handleLogoFile}
                            />
                            <button
                                type="button"
                                className="btn-primary"
                                onClick={() => inputFileRef.current?.click()}
                                disabled={subiendoLogo}
                                style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: "0.82rem", padding: "9px 14px" }}
                            >
                                <Icon name="Camera" size={16} color="var(--text-on-brand)" />
                                {subiendoLogo ? "Subiendo…" : tenant?.logo ? "Cambiar logo" : "Subir logo"}
                            </button>
                            <span className="ajustes-ayuda">Se recorta en círculo y se optimiza a WebP automáticamente.</span>
                        </div>
                    </div>

                    <label className="ajustes-campo">
                        <span className="ajustes-etiqueta">Nombre del negocio</span>
                        <input
                            className="input-primary"
                            placeholder="Ej: Nezzura Digital"
                            value={empresa}
                            onChange={e => cambiarEmpresa(e.target.value)}
                            onBlur={terminarEmpresa}
                            maxLength={60}
                        />
                    </label>
                </div>

                <div className="ajustes-seccion">
                    <div>
                        <h2 className="ajustes-seccion-titulo">Contacto y redes</h2>
                        <p className="ajustes-ayuda" style={{ marginTop: 4 }}>
                            Opcionales. Se muestran en tu catálogo público y en los mensajes de la canasta.
                        </p>
                    </div>
                    <div className="ajustes-grid ajustes-grid--2">
                        {CAMPOS_CONTACTO.map(c => (
                            <label
                                key={c.campo}
                                className="ajustes-campo"
                                style={c.ancho ? { gridColumn: "1 / -1" } : undefined}
                            >
                                <span className="ajustes-etiqueta">{c.label}</span>
                                <input
                                    className="input-primary"
                                    placeholder={c.placeholder}
                                    value={contacto[c.campo]}
                                    onChange={e => cambiarContacto(c.campo, e.target.value)}
                                    onBlur={() => terminarContacto(c.campo)}
                                    maxLength={c.max}
                                />
                                {c.hint && <span className="ajustes-ayuda">{c.hint}</span>}
                            </label>
                        ))}
                    </div>
                </div>

                <div className="ajustes-seccion">
                    <h2 className="ajustes-seccion-titulo">Punto de venta</h2>
                    <label className="ajustes-campo">
                        <span className="ajustes-etiqueta">Precio sugerido al agregar al carrito</span>
                        <p className="ajustes-ayuda">Cómo el POS elige el precio cuando un producto tiene varios lotes con stock.</p>
                        <select
                            className="input-primary"
                            value={modoPrecio}
                            disabled={guardandoModo}
                            onChange={e => void cambiarModoPrecio(e.target.value)}
                            style={{ marginTop: 2 }}
                        >
                            <option value="antiguo">Lote más antiguo con stock (recomendado)</option>
                            <option value="maximo">Precio máximo con stock</option>
                            <option value="reciente">Lote más reciente con stock</option>
                        </select>
                        <span className="ajustes-ayuda">
                            {guardandoModo ? "Guardando…" : "Se guarda automáticamente."}
                        </span>
                    </label>
                </div>

                {modoLocal && (
                    <p className="ajustes-ayuda">
                        En modo offline el logo se optimiza en el dispositivo; si no tienes conexión, la subida puede fallar.
                    </p>
                )}
            </AjustesPagina>

            {logoCrop && (
                <ImageCropperModal
                    imageUrl={logoCrop.url}
                    aspectRatio={1}
                    dimensionLabel="1:1 · logo circular"
                    onCropComplete={handleLogoCropComplete}
                    onCancel={cancelarLogoCrop}
                />
            )}
        </>
    )
}
