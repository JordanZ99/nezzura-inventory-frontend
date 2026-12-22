"use client"
// ==============================================================================
// src/components/ui/MontoInput.tsx
// Entrada de dinero estilo cajero/banco: se teclea en centavos (los "00" del
// final son los centavos) y siempre se muestra con dos decimales.
//
// Evita <input type="number">: el navegador borra estados intermedios como
// "12." y pelea con el punto decimal. Aquí el valor vive como texto normalizado
// y el cursor siempre trabaja desde la derecha, esté donde esté el foco.
// ==============================================================================

import {
    useRef,
    useState,
    type ChangeEvent,
    type ClipboardEvent,
    type FocusEvent,
    type InputHTMLAttributes,
    type KeyboardEvent,
    type MouseEvent,
} from "react"

const MAX_DIGITOS = 12 // hasta 9,999,999,999.99

interface MontoInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type" | "inputMode" | "min" | "max" | "step" | "defaultValue"> {
    /** Monto como texto ("25.00", "0", "" = vacío). Se normaliza a centavos. */
    value: string
    /** Recibe el monto normalizado con 2 decimales ("25.00") o "" si allowEmpty. */
    onChange: (valor: string) => void
    /** Permite dejar el campo vacío (montos opcionales, p. ej. "¿Con cuánto pagó?"). */
    allowEmpty?: boolean
}

/** Convierte un monto de texto a centavos enteros (evita decimales flotantes). */
function aCentavos(texto: string): number {
    const n = Number(texto.trim().replace(",", "."))
    if (!Number.isFinite(n) || n <= 0) return 0
    return Math.round(n * 100)
}

/** Formatea centavos como "1234.56" (sin separador de miles, editable). */
function formatear(centavos: number): string {
    const seguro = Math.max(0, Math.round(centavos))
    const entero = Math.floor(seguro / 100)
    const fraccion = seguro % 100
    return `${entero}.${fraccion.toString().padStart(2, "0")}`
}

/** Normaliza el valor que llega del padre al texto visible del input. */
function normalizar(value: string, allowEmpty: boolean): string {
    if (allowEmpty && value.trim() === "") return ""
    return formatear(aCentavos(value))
}

export function MontoInput({
    value,
    onChange,
    allowEmpty = false,
    onFocus,
    onClick,
    onKeyDown,
    onPaste,
    ...rest
}: MontoInputProps) {
    const ref = useRef<HTMLInputElement>(null)
    // Fuerza un render para reafirmar el valor controlado cuando el padre
    // ignora un cambio (p. ej. subtotal sin carrito) o cuando el navegador
    // dejó texto que no corresponde (un "." que se descarta).
    const [, setVersion] = useState(0)
    const mostrado = normalizar(value, allowEmpty)

    /** Emite una secuencia de dígitos interpretada como centavos. */
    function emitirDigitos(digitos: string) {
        const limitados = digitos.replace(/\D/g, "").slice(-MAX_DIGITOS)
        const texto = limitados === ""
            ? (allowEmpty ? "" : "0.00")
            : formatear(Number(limitados))
        const el = ref.current
        if (el) {
            if (el.value !== texto) el.value = texto
            el.setSelectionRange(texto.length, texto.length)
        }
        if (texto !== mostrado) onChange(texto)
        setVersion(v => v + 1)
    }

    function handleChange(e: ChangeEvent<HTMLInputElement>) {
        // Fallback para teclados virtuales que no exponen la tecla en keydown:
        // los dígitos del texto completo se interpretan como centavos.
        emitirDigitos(e.target.value)
    }

    function handleFocus(e: FocusEvent<HTMLInputElement>) {
        // Seleccionar todo al enfocar hace que teclear reemplace el monto
        // completo (y evita que el cursor quede en medio del punto decimal).
        e.target.select()
        onFocus?.(e)
    }

    function handleClick(e: MouseEvent<HTMLInputElement>) {
        onClick?.(e)
        const el = e.currentTarget
        const todoSeleccionado = el.selectionStart === 0 && el.selectionEnd === el.value.length
        if (todoSeleccionado) return
        // Un clic posterior sobre un campo ya enfocado siempre deja el cursor
        // al final: escribir agrega dígitos desde los centavos.
        el.setSelectionRange(el.value.length, el.value.length)
    }

    function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
        if (e.ctrlKey || e.metaKey || e.altKey) {
            onKeyDown?.(e)
            return
        }
        if (e.key === "Backspace" || e.key === "Delete") {
            e.preventDefault()
            const el = e.currentTarget
            const todoSeleccionado = el.selectionStart === 0 && el.selectionEnd === el.value.length
            if (todoSeleccionado) {
                emitirDigitos("")
            } else {
                emitirDigitos(mostrado.replace(/\D/g, "").slice(0, -1))
            }
            return
        }
        onKeyDown?.(e)
    }

    function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
        const texto = e.clipboardData.getData("text")
        const digitos = texto.replace(/\D/g, "")
        onPaste?.(e)
        if (e.defaultPrevented) return
        e.preventDefault()
        // Pegar reemplaza el monto completo: "1,234.56" → 1234.56.
        emitirDigitos(digitos)
    }

    return (
        <input
            {...rest}
            ref={ref}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={mostrado}
            onChange={handleChange}
            onFocus={handleFocus}
            onClick={handleClick}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
        />
    )
}
