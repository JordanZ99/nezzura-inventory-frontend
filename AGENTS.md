# AGENTS.md — frontend (Nezzura Inventory Frontend)

Este directorio **es un repositorio git autónomo**:

- Remote: `https://github.com/JordanZ99/nezzura-inventory-frontend.git`
- Rama de trabajo y producción: `main`
- **No existe un repo padre.** El workspace que contiene esta carpeta no es un repositorio:
  nunca ejecutes `git init` ni commits desde fuera de `frontend/`.
- Antes de empezar, lee `../AGENTS.md` (contexto general del proyecto).

## Stack

Next.js 14 (App Router) + React 18 + TypeScript · TanStack Query · Supabase (`@supabase/ssr`) ·
Tailwind + CSS custom properties para temas · PWA y build nativo con Capacitor + SQLite.

## Estructura

```text
src/app/            Rutas App Router: login, inventario, pos, gastos, estadisticas,
                    personalizacion, catalogo público, posts
src/components/     Componentes por módulo + ui/ compartido
src/hooks/          Hooks de datos (fetch), UI y formularios
src/lib/api/        Un cliente por dominio; client.ts centraliza fetch + JWT + ApiError
src/lib/local/      Repositorios del modo offline (Dexie / SQLite)
src/contexts/       TenantContext (negocio, logo, plan, giro)
src/types/          Tipos compartidos con el backend
middleware.ts       Cookies de sesión de Supabase
```

## Reglas de código

1. Los componentes no llaman `fetch` directo: usan `src/lib/api/` y hooks de datos.
2. Todo dato que venga del backend se tipa en `src/types/`; si cambia un modelo del backend,
   actualiza el tipo aquí.
3. Invalidación de caché explícita en cada mutación (TanStack Query).
4. Comentarios y JSDoc en español, explicando el **porqué**.
5. El modo offline y el nativo comparten los mismos repos: no dupliques lógica de negocio
   entre `lib/api` y `lib/local` sin justificarlo.

## Comandos

```bash
npm install
npm run dev              # http://localhost:3000
npm run build            # build web / PWA
npx tsc --noEmit         # verificación de tipos

npm run build:nativo     # export estático (aparta/restaura rutas web-only)
npm run cap:sync         # build nativo + npx cap sync android
npm run android:open     # abre Android Studio
```

## Commits

En español, detallados, directamente en `main`:

```text
[ÁREA] Título descriptivo en presente

- Qué problema resuelve o qué funcionalidad implementa.
- Descripción técnica de los cambios.
- Archivos clave modificados.
- Comportamiento esperado.
```

## Documentación del repo

- `MODO_NATIVO.md` — offline híbrido, Capacitor/SQLite y publicación del catálogo.
  Es la fuente de verdad: el viejo "plan local" está retirado.
- `PorRefactorizar.md` — deuda técnica vigente (queries duplicadas, invalidación de caché,
  concurrencia, migración de Estadísticas).
