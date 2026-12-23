// ==============================================================================
// src/lib/local/demo/imagenes/bolsas.ts
// Bolsas de café en grano (café de origen y mezclas de la casa).
// ==============================================================================

import {
    type Escena, FUENTE_SERIF, texto, bean, motivoMontana, motivoOlas, motivoSol,
    motivoFlor, motivoTaza, motivoGota, motivoAmanecer,
} from "./base"

interface OpcionesBolsaGrano {
    claro: string
    base: string
    oscuro: string
    acento: string
    titulo: string[]
    subtitulo: string
    motivo: string
    sello?: { texto: string; fondo: string; tinta: string }
    fondoEtiqueta?: string
}

/** Bolsa de pie con válvula, etiqueta de papel y sello opcional. */
export function bolsaGrano(o: OpcionesBolsaGrano): string {
    const muchas = o.titulo.length > 1
    const masLargo = Math.max(...o.titulo.map(t => t.length))
    const sizeTitulo = muchas ? (masLargo > 8 ? 14 : 18) : (masLargo > 11 ? 14 : 21)
    const titulos = o.titulo.map((t, i) => {
        const y = muchas ? 194 + i * 21 : 204
        return texto(200, y, t, { size: sizeTitulo, family: FUENTE_SERIF, fill: "#35231a", weight: 700, spacing: 0.4 })
    }).join("")
    const ySub = muchas ? 232 : 226
    const sello = o.sello
        ? `<g><rect x="144" y="116" width="112" height="18" rx="9" fill="${o.sello.fondo}"/>${texto(200, 129, o.sello.texto, { size: 7.2, fill: o.sello.tinta, spacing: 1.1 })}</g>`
        : ""
    const valvula = o.sello
        ? ""
        : `<circle cx="252" cy="128" r="7" fill="${o.oscuro}" opacity=".85"/><circle cx="252" cy="128" r="3" fill="${o.claro}" opacity=".55"/>`
    const crimp = Array.from({ length: 11 }, (_, i) => `<line x1="${140 + i * 12}" y1="80" x2="${140 + i * 12}" y2="92"/>`).join("")

    return `<defs>
<linearGradient id="bolsa" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${o.claro}"/><stop offset=".42" stop-color="${o.base}"/><stop offset="1" stop-color="${o.oscuro}"/></linearGradient>
</defs>
<ellipse cx="200" cy="348" rx="106" ry="14" fill="#2b1a10" opacity=".16"/>
<path d="M128 74 L272 74 Q278 74 278 80 L278 98 L122 98 L122 80 Q122 74 128 74 Z" fill="${o.oscuro}"/>
<g stroke="#ffffff" stroke-opacity=".16" stroke-width="2">${crimp}</g>
<path d="M122 98 L278 98 L286 322 Q286 346 262 346 L138 346 Q114 346 114 322 Z" fill="url(#bolsa)"/>
<path d="M136 100 L128 326" fill="none" stroke="#000000" stroke-opacity=".12" stroke-width="10" stroke-linecap="round"/>
<path d="M264 100 L272 326" fill="none" stroke="#ffffff" stroke-opacity=".12" stroke-width="10" stroke-linecap="round"/>
<line x1="122" y1="112" x2="278" y2="112" stroke="#000000" stroke-opacity=".14" stroke-width="2"/>
${valvula}
${sello}
<rect x="144" y="145" width="116" height="152" rx="10" fill="#24140c" opacity=".18"/>
<rect x="142" y="142" width="116" height="152" rx="10" fill="${o.fondoEtiqueta ?? "#fbf3e6"}"/>
${texto(200, 161, "CUMBRE", { size: 8, fill: o.acento, spacing: 2.2 })}
<line x1="178" y1="168" x2="222" y2="168" stroke="${o.acento}" stroke-opacity=".45" stroke-width="1.2"/>
${titulos}
${texto(200, ySub, o.subtitulo, { size: 7.2, fill: o.acento, spacing: 0.6, weight: 800 })}
${o.motivo}`
}

export function escenaChiapasGrano(): Escena {
    return {
        fondo: ["#f7ead9", "#e6c8a4"],
        cuerpo: bolsaGrano({
            claro: "#b07a52", base: "#8a5a3b", oscuro: "#643d26", acento: "#55724a",
            titulo: ["CHIAPAS"], subtitulo: "GRANO · TUESTE MEDIO",
            motivo: motivoMontana("#55724a"),
        }) + bean(98, 334, -26, "#4a2c1a", 0.9) + bean(118, 352, 16, "#6a4429", 0.72) + bean(304, 334, 22, "#4a2c1a", 0.85),
    }
}

export function escenaVeracruzGrano(): Escena {
    return {
        fondo: ["#e4f1ed", "#b7d8d1"],
        cuerpo: bolsaGrano({
            claro: "#4f938a", base: "#2f6b64", oscuro: "#1e4945", acento: "#b98524",
            titulo: ["VERACRUZ"], subtitulo: "GRANO · TUESTE MEDIO-ALTO",
            motivo: motivoOlas("#c79232"),
        }) + bean(96, 334, -24, "#3a2114", 0.9) + bean(304, 336, 24, "#3a2114", 0.85) + bean(116, 352, 14, "#5a3823", 0.7),
    }
}

export function escenaOaxacaGrano(): Escena {
    return {
        fondo: ["#fbe8d8", "#ecc4a3"],
        cuerpo: bolsaGrano({
            claro: "#c97264", base: "#a44a3f", oscuro: "#7a322a", acento: "#a8741e",
            titulo: ["OAXACA"], subtitulo: "GRANO · TUESTE CLARO",
            motivo: motivoSol("#d99b3d"),
        }) + bean(96, 334, -28, "#4a2c1a", 0.9) + bean(304, 334, 22, "#4a2c1a", 0.85) + bean(114, 352, 18, "#6a4429", 0.7),
    }
}

export function escenaGeisha(): Escena {
    const destellos = `<g fill="#e2b858" opacity=".85"><path d="M316 122 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 Z"/><path d="M70 196 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5 Z"/><path d="M322 252 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z"/></g>`
    return {
        fondo: ["#f5e6eb", "#dbb9c5"],
        cuerpo: bolsaGrano({
            claro: "#a25c76", base: "#7a3b52", oscuro: "#4e2435", acento: "#8a4b67",
            titulo: ["GEISHA"], subtitulo: "EDICIÓN LIMITADA",
            motivo: motivoFlor("#8a4b67", "#d9b45a"),
            sello: { texto: "MICRO LOTE DE ALTURA", fondo: "#d9b45a", tinta: "#4e2435" },
        }) + destellos + bean(94, 334, -24, "#4e2435", 0.9) + bean(304, 336, 22, "#4e2435", 0.85),
    }
}

export function escenaEspressoGrano(): Escena {
    const tazaMini = `<g transform="translate(86 330)"><ellipse cx="0" cy="18" rx="32" ry="8" fill="#2b1a10" opacity=".14"/><path d="M-24 0 Q-22 20 0 21 Q22 20 24 0 Z" fill="#fbf3e6"/><path d="M24 4 Q38 4 35 13 Q32 20 22 16" fill="none" stroke="#fbf3e6" stroke-width="6" stroke-linecap="round"/><ellipse cx="0" cy="0" rx="24" ry="7" fill="#e9d5bb"/><ellipse cx="0" cy="0" rx="19" ry="5" fill="#6f3d1f"/><ellipse cx="0" cy="0" rx="13" ry="3.5" fill="#c4823f"/></g>`
    return {
        fondo: ["#f2e4d7", "#d6b79b"],
        cuerpo: bolsaGrano({
            claro: "#6f4535", base: "#4a2c20", oscuro: "#2c1811", acento: "#b06a3b",
            titulo: ["ESPRESSO", "CASA"], subtitulo: "BLEND DE LA CASA",
            motivo: motivoTaza("#b06a3b"),
        }) + tazaMini + bean(300, 336, 22, "#3a2014", 0.85) + bean(318, 356, -14, "#5a3823", 0.7),
    }
}

export function escenaDescafeinadoGrano(): Escena {
    return {
        fondo: ["#e9f1ee", "#c2d9d0"],
        cuerpo: bolsaGrano({
            claro: "#8bb5a4", base: "#5f8b7a", oscuro: "#3f6355", acento: "#3f6a5c",
            titulo: ["DESCAFEINADO"], subtitulo: "GRANO · PROCESO AGUA",
            motivo: motivoGota("#3f6a5c"),
        }) + bean(96, 334, -24, "#3a2114", 0.88) + bean(304, 334, 22, "#3a2114", 0.85) + bean(116, 352, 14, "#5a3823", 0.68),
    }
}

export function escenaMananaGrano(): Escena {
    return {
        fondo: ["#eef4f8", "#c4dae8"],
        cuerpo: bolsaGrano({
            claro: "#8bb0ca", base: "#5d87a7", oscuro: "#3f627c", acento: "#b9762a",
            titulo: ["MAÑANA"], subtitulo: "FILTRO · TUESTE MEDIO",
            motivo: motivoAmanecer("#e8a04c", "#b9762a"),
        }) + bean(96, 336, -24, "#4a2c1a", 0.88) + bean(304, 336, 22, "#4a2c1a", 0.85) + bean(114, 354, 16, "#6a4429", 0.68),
    }
}
