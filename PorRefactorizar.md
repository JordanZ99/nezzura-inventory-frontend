# Por refactorizar

## Centralizar queries de inventario

`usePosDatos.ts` y `useInventarioData.ts` repiten la configuracion de las
queries de productos, lotes y configuracion del catalogo. Podria extraerse un
hook compartido, por ejemplo `useInventarioQueries`, para reducir duplicacion y
evitar que ambos modulos tengan configuraciones distintas en el futuro.

## Centralizar invalidacion de cache

Las mutaciones de inventario llaman a `recargar()` desde varios sub-hooks y
otras mutaciones invalidan categorias o configuracion directamente. Podria
crearse un modulo de comandos o mutation hooks para concentrar las
invalidaciones y hacer mas dificil olvidar una query relacionada.

## Control de concurrencia para ediciones

Cuando existan varios usuarios o dispositivos por negocio, conviene agregar al backend
un `updated_at` o numero de version en productos y lotes. Asi una edicion
basada en datos viejos puede rechazarse en lugar de sobrescribir cambios de
otro usuario.

## Estadísticas y Gastos

Resuelto: Estadísticas y la pestaña Gastos comparten las mismas queries de
TanStack Query (claves por tenant y rango), y cualquier mutación de gastos
invalida los agregados de `/stats/*` desde `GastosTab`.
