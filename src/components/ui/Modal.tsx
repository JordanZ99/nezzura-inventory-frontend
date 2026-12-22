"use client"
// ==============================================================================
// src/components/ui/Modal.tsx
// Base de diálogo modal con el <dialog> nativo: showModal() atrapa el foco,
// vuelve inerte el fondo, pone el backdrop en el top layer y devuelve el foco
// al disparador al cerrar. Además soporta presentación como bottom sheet en
// pantallas chicas (data-sheet) y bloquea el scroll del documento mientras
// esté abierto. Las animaciones de entrada viven en globals.css (.ui-modal).
// ==============================================================================

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react"

interface ModalProps {
    open?: boolean
    /** Se llama con Escape o clic en el backdrop. Si se pasa, el padre decide cerrar. */
    onClose?: () => void
    /** id del elemento que titula el diálogo (accesibilidad) */
    labelledBy?: string
    ariaLabel?: string
    /** En pantallas < 640px se ancla abajo como hoja */
    sheet?: boolean
    className?: string
    /** Ancho máximo en escritorio (px); en móvil manda el ancho de pantalla */
    maxWidth?: number
    children: ReactNode
}

export function Modal({
    open = true,
    onClose,
    labelledBy,
    ariaLabel,
    sheet = false,
    className,
    maxWidth = 440,
    children,
}: ModalProps) {
    const ref = useRef<HTMLDialogElement>(null)
    // El backdrop es pseudo-elemento del propio <dialog>: los clics fuera caen
    // con target === dialog. Pero un gesto que NACE dentro (p. ej. seleccionar
    // texto en un input y soltar afuera) también sintetiza su click sobre el
    // ancestro común. Solo cerramos si el pointerdown empezó en el backdrop y
    // el click terminó fuera del rectángulo del diálogo.
    const pointerDownEnBackdrop = useRef(false)

    // Abre/cierra el diálogo nativo (showModal lo registra en el top layer)
    useEffect(() => {
        const dlg = ref.current
        if (!dlg) return
        if (open && !dlg.open) {
            if (typeof dlg.showModal === "function") dlg.showModal()
            else dlg.setAttribute("open", "")
        } else if (!open && dlg.open) {
            dlg.close()
        }
    }, [open])

    // Bloquea el scroll del documento mientras el diálogo está abierto.
    // Cuenta abiertos en <html> para que diálogos anidados (cobro → cliente)
    // no liberen el scroll antes de tiempo.
    useEffect(() => {
        if (!open) return
        const html = document.documentElement
        const abiertos = Number(html.dataset.modalAbiertos || "0")
        if (abiertos === 0) html.style.overflow = "hidden"
        html.dataset.modalAbiertos = String(abiertos + 1)
        return () => {
            const actuales = Math.max(Number(html.dataset.modalAbiertos || "1") - 1, 0)
            if (actuales === 0) {
                html.style.overflow = ""
                delete html.dataset.modalAbiertos
            } else {
                html.dataset.modalAbiertos = String(actuales)
            }
        }
    }, [open])

    // Escape dispara cancel; el padre cierra el estado y desmonta el diálogo.
    function handleCancel(e: React.SyntheticEvent<HTMLDialogElement>) {
        e.preventDefault()
        onClose?.()
    }

    // El backdrop es pseudo-elemento del propio <dialog>: el pointerdown cae
    // en currentTarget (el diálogo) con coordenadas fuera de su rectángulo.
    function handlePointerDown(e: React.PointerEvent<HTMLDialogElement>) {
        const dlg = e.currentTarget
        if (e.target !== dlg) {
            pointerDownEnBackdrop.current = false
            return
        }
        const rect = dlg.getBoundingClientRect()
        const dentro = (
            e.clientX >= rect.left && e.clientX <= rect.right &&
            e.clientY >= rect.top && e.clientY <= rect.bottom
        )
        pointerDownEnBackdrop.current = !dentro
    }

    function handleClick(e: React.MouseEvent<HTMLDialogElement>) {
        const disparoDesdeBackdrop = pointerDownEnBackdrop.current
        pointerDownEnBackdrop.current = false
        const dlg = e.currentTarget
        if (!disparoDesdeBackdrop || e.target !== dlg) return
        const rect = dlg.getBoundingClientRect()
        const dentro = (
            e.clientX >= rect.left && e.clientX <= rect.right &&
            e.clientY >= rect.top && e.clientY <= rect.bottom
        )
        if (!dentro) onClose?.()
    }

    return (
        <dialog
            ref={ref}
            className={`ui-modal ${className ?? ""}`.trim()}
            style={{ "--modal-w": `${maxWidth}px` } as CSSProperties}
            data-sheet={sheet ? "true" : undefined}
            aria-labelledby={labelledBy}
            aria-label={labelledBy ? undefined : ariaLabel}
            onCancel={handleCancel}
            onPointerDown={handlePointerDown}
            onPointerCancel={() => { pointerDownEnBackdrop.current = false }}
            onClick={handleClick}
        >
            {children}
        </dialog>
    )
}
