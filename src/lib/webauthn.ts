// ==============================================================================
// src/lib/webauthn.ts
// Utilidades cliente para WebAuthn/passkeys (migración 107).
//
// Preferimos las APIs nativas `PublicKeyCredential.parse*OptionsFromJSON()` y
// `credential.toJSON()` cuando existen (navegadores modernos) y caemos a una
// conversión manual base64url ↔ ArrayBuffer para navegadores anteriores.
// El servidor verifica la firma con py_webauthn; aquí solo se prepara/serializa.
// ==============================================================================

function b64urlToBuf(valor: string): ArrayBuffer {
    const normal = valor.replace(/-/g, "+").replace(/_/g, "/")
    const relleno = "=".repeat((4 - (normal.length % 4)) % 4)
    const binario = atob(normal + relleno)
    const bytes = new Uint8Array(binario.length)
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i)
    return bytes.buffer
}

function bufToB64url(buf: ArrayBuffer | null | undefined): string | null {
    if (!buf) return null
    const bytes = new Uint8Array(buf)
    let binario = ""
    for (let i = 0; i < bytes.length; i++) binario += String.fromCharCode(bytes[i])
    return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

function tieneMetodo(obj: unknown, nombre: string): boolean {
    return Boolean(obj && typeof (obj as Record<string, unknown>)[nombre] === "function")
}

export function soportaPasskeys(): boolean {
    return (
        typeof window !== "undefined" &&
        typeof navigator !== "undefined" &&
        Boolean(navigator.credentials) &&
        typeof (window as unknown as { PublicKeyCredential?: unknown }).PublicKeyCredential === "function"
    )
}

function serializarCredencial(cred: PublicKeyCredential): Record<string, unknown> {
    // Caminho nativo moderno: produce el JSON que espera py_webauthn.
    if (tieneMetodo(cred, "toJSON")) {
        return (cred as unknown as { toJSON: () => Record<string, unknown> }).toJSON()
    }
    const respuesta = cred.response as AuthenticatorResponse
    const extensiones = tieneMetodo(cred, "getClientExtensionResults")
        ? (cred as unknown as { getClientExtensionResults: () => Record<string, unknown> }).getClientExtensionResults()
        : {}
    if ("attestationObject" in respuesta) {
        const att = respuesta as AuthenticatorAttestationResponse
        const transports = tieneMetodo(att, "getTransports")
            ? (att as unknown as { getTransports: () => string[] }).getTransports()
            : undefined
        return {
            id: cred.id,
            rawId: bufToB64url(cred.rawId),
            type: cred.type,
            authenticatorAttachment: (cred as unknown as { authenticatorAttachment?: string }).authenticatorAttachment || undefined,
            clientExtensionResults: extensiones,
            response: {
                clientDataJSON: bufToB64url(att.clientDataJSON),
                attestationObject: bufToB64url(att.attestationObject),
                transports,
            },
        }
    }
    const aser = respuesta as AuthenticatorAssertionResponse
    return {
        id: cred.id,
        rawId: bufToB64url(cred.rawId),
        type: cred.type,
        authenticatorAttachment: (cred as unknown as { authenticatorAttachment?: string }).authenticatorAttachment || undefined,
        clientExtensionResults: extensiones,
        response: {
            authenticatorData: bufToB64url(aser.authenticatorData),
            clientDataJSON: bufToB64url(aser.clientDataJSON),
            signature: bufToB64url(aser.signature),
            userHandle: aser.userHandle ? bufToB64url(aser.userHandle) : null,
        },
    }
}

function opcionesCreacionManual(options: Record<string, unknown>): PublicKeyCredentialCreationOptions {
    const o = options as Record<string, any>
    return {
        ...(o as PublicKeyCredentialCreationOptions),
        challenge: b64urlToBuf(String(o.challenge)),
        user: { ...(o.user || {}), id: b64urlToBuf(String(o.user?.id || "")) },
        excludeCredentials: Array.isArray(o.excludeCredentials)
            ? o.excludeCredentials.map((c: any) => ({ ...c, id: b64urlToBuf(String(c.id)) }))
            : undefined,
    } as PublicKeyCredentialCreationOptions
}

function opcionesSolicitudManual(options: Record<string, unknown>): PublicKeyCredentialRequestOptions {
    const o = options as Record<string, any>
    return {
        ...(o as PublicKeyCredentialRequestOptions),
        challenge: b64urlToBuf(String(o.challenge)),
        allowCredentials: Array.isArray(o.allowCredentials)
            ? o.allowCredentials.map((c: any) => ({ ...c, id: b64urlToBuf(String(c.id)) }))
            : undefined,
    } as PublicKeyCredentialRequestOptions
}

/** Crea una passkey en el dispositivo y devuelve la credencial serializada. */
export async function crearPasskey(options: Record<string, unknown>): Promise<Record<string, unknown>> {
    if (!soportaPasskeys()) {
        throw new Error("Este navegador no permite passkeys. Usa Chrome o Safari actualizado.")
    }
    const PKC = (window as unknown as { PublicKeyCredential: any }).PublicKeyCredential
    let publicKey: PublicKeyCredentialCreationOptions
    if (typeof PKC.parseCreationOptionsFromJSON === "function") {
        publicKey = PKC.parseCreationOptionsFromJSON(options)
    } else {
        publicKey = opcionesCreacionManual(options)
    }
    const cred = await navigator.credentials.create({ publicKey }) as PublicKeyCredential | null
    if (!cred) throw new Error("No se pudo crear la passkey en este teléfono.")
    return serializarCredencial(cred)
}

/** Pide una aserción de passkey (login descubrible) y la devuelve serializada. */
export async function obtenerPasskey(options: Record<string, unknown>): Promise<Record<string, unknown>> {
    if (!soportaPasskeys()) {
        throw new Error("Este navegador no permite passkeys. Usa Chrome o Safari actualizado.")
    }
    const PKC = (window as unknown as { PublicKeyCredential: any }).PublicKeyCredential
    let publicKey: PublicKeyCredentialRequestOptions
    if (typeof PKC.parseRequestOptionsFromJSON === "function") {
        publicKey = PKC.parseRequestOptionsFromJSON(options)
    } else {
        publicKey = opcionesSolicitudManual(options)
    }
    const cred = await navigator.credentials.get({ publicKey }) as PublicKeyCredential | null
    if (!cred) throw new Error("No se recibió ninguna passkey.")
    return serializarCredencial(cred)
}

/** Traduce errores WebAuthn a mensajes claros para el empleado. */
export function mensajeErrorPasskey(error: unknown): string {
    if (error instanceof DOMException) {
        if (error.name === "NotAllowedError") {
            return "Cancelaste la verificación o el teléfono no la completó. Intenta de nuevo."
        }
        if (error.name === "InvalidStateError") {
            return "Este teléfono ya tiene una passkey vinculada a tu cuenta."
        }
        if (error.name === "NotSupportedError" || error.name === "SecurityError") {
            return "Este navegador o dirección no permite passkeys. Entra desde https://productos.nezzura.digital con Chrome o Safari actualizado."
        }
        if (error.name === "AbortError") {
            return "La verificación fue cancelada. Intenta de nuevo."
        }
    }
    if (error instanceof Error && error.message) return error.message
    return "No se pudo completar la verificación con passkey."
}
