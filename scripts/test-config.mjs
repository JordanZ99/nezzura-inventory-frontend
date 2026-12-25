// ==============================================================================
// frontend/scripts/test-config.mjs
// Pruebas unitarias de src/lib/config.ts sin red ni dependencias externas.
// Uso: npm run test:config
// ==============================================================================

import test from "node:test"
import assert from "node:assert/strict"
import {
    API_URL,
    DEFAULT_API_URL,
    DEFAULT_SITE_URL,
    SITE_URL,
    normalizarUrlConfig,
    urlActualDesarrollo,
    urlSitio,
} from "../src/lib/config.ts"

test("normaliza URLs base sin barra final ni puerto por defecto", () => {
    assert.equal(
        normalizarUrlConfig("https://productos.nezzura.digital/", DEFAULT_SITE_URL, "SITE"),
        "https://productos.nezzura.digital",
    )
    assert.equal(
        normalizarUrlConfig("https://productos.nezzura.digital:443/", DEFAULT_SITE_URL, "SITE"),
        "https://productos.nezzura.digital",
    )
    assert.equal(
        normalizarUrlConfig("http://localhost:3000/", DEFAULT_API_URL, "API"),
        "http://localhost:3000",
    )
})

test("usa los defaults locales y de produccion cuando falta la variable", () => {
    assert.equal(normalizarUrlConfig(undefined, DEFAULT_API_URL, "API"), "http://127.0.0.1:8000")
    assert.equal(normalizarUrlConfig("", DEFAULT_SITE_URL, "SITE"), "https://productos.nezzura.digital")
    assert.ok(API_URL.startsWith("http"))
    assert.ok(SITE_URL.startsWith("http"))
    if (process.env.NEXT_PUBLIC_SITE_URL) {
        assert.equal(SITE_URL, normalizarUrlConfig(process.env.NEXT_PUBLIC_SITE_URL, DEFAULT_SITE_URL))
    } else {
        assert.equal(SITE_URL, DEFAULT_SITE_URL)
    }
})

test("rechaza URLs con ruta, query, fragmento, credenciales, comodines o esquema invalido", () => {
    const invalidas = [
        "https://productos.nezzura.digital/catalogo",
        "https://productos.nezzura.digital/?x=1",
        "https://productos.nezzura.digital/#tema",
        "https://user:pass@productos.nezzura.digital",
        "https://*.nezzura.digital",
        "ftp://productos.nezzura.digital",
        "productos.nezzura.digital",
        "https://",
    ]
    for (const valor of invalidas) {
        assert.throws(() => normalizarUrlConfig(valor, DEFAULT_SITE_URL, "SITE"), undefined, valor)
    }
})

test("urlSitio construye enlaces absolutos sobre SITE_URL", () => {
    assert.equal(urlSitio("/catalogo/mi-tienda"), `${SITE_URL}/catalogo/mi-tienda`)
    assert.equal(urlSitio("catalogo/mi-tienda"), `${SITE_URL}/catalogo/mi-tienda`)
    assert.equal(urlSitio(""), SITE_URL)
    // En tests (NODE_ENV != development) la recuperacion usa la URL canonica.
    assert.equal(urlActualDesarrollo("/restablecer"), `${SITE_URL}/restablecer`)
})
