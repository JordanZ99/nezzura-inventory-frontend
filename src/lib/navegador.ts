// ==============================================================================
// src/lib/navegador.ts
// Utilidades de navegador para los flujos de passkey/QR.
//
// WebAuthn (navigator.credentials) suele estar bloqueado en los WebViews
// integrados de WhatsApp, Instagram, Facebook, TikTok, etc. Si el empleado
// abre el enlace del QR ahí, la passkey falla; hay que avisarle que lo abra
// en Chrome o Safari (el menú del WebView permite “Abrir en navegador”).
// ==============================================================================

export function esWebViewIntegrado(agent?: string): boolean {
    const ua = (
        agent ?? (typeof navigator !== "undefined" ? navigator.userAgent : "")
    ).trim().toLowerCase()
    if (!ua) return false

    // Apps con WebView propio o navegador embebido conocido.
    if (/(fbav|fban|fb_iab|fb4a|instagram|line\/|whatsapp|micromessenger|tiktok|snapchat|twitter|linkedin|gsa\/|; wv\)|webview)/.test(ua)) {
        return true
    }
    // WKWebView en iOS suele omitir el token Safari/ (salvo navegadores reales).
    if (/(iphone|ipad|ipod)/.test(ua) && !/(safari\/|crios|fxios|edgios)/.test(ua)) {
        return true
    }
    // WebView clásico de Android: incluye Version/x.0 además de Chrome/.
    if (/android/.test(ua) && /version\/[\d.]+/.test(ua) && /chrome\//.test(ua)) {
        return true
    }
    return false
}

/** Copia texto al portapapeles con fallback para navegadores sin Clipboard API. */
export async function copiarTexto(texto: string): Promise<boolean> {
    try {
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(texto)
            return true
        }
    } catch {
        // Seguimos con el fallback.
    }
    try {
        const textarea = document.createElement("textarea")
        textarea.value = texto
        textarea.setAttribute("readonly", "")
        textarea.style.position = "fixed"
        textarea.style.opacity = "0"
        document.body.appendChild(textarea)
        textarea.select()
        const ok = document.execCommand("copy")
        document.body.removeChild(textarea)
        return ok
    } catch {
        return false
    }
}
