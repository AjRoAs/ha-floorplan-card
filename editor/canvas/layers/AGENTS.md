# editor/canvas/layers/ — Capas Konva

## OVERVIEW
Cada capa Konva renderiza un tipo de elemento del plano. Se apilan en orden fijo sobre el Stage.

## CAPAS (orden de apilamiento, abajo → arriba)

| Archivo | Contenido | Z-order |
|---------|-----------|---------|
| `background-image-layer.js` | Imagen de fondo por piso (opacidad, lock, resize) | 0 (fondo) |
| `grid-layer.js` | Grid mayor/menor, líneas de referencia | 1 |
| `room-layer.js` | Polígonos de habitaciones con relleno y muros | 2 |
| `door-layer.js` | Rectángulos de puertas + arcos de apertura | 3 |
| `window-layer.js` | Rectángulos semi-transparentes de ventanas | 4 |
| `entity-layer.js` | Círculos de entidades (color por tipo) | 5 (tope) |

## CONVENCIONES

- Cada capa exporta una función `create(stage, store)` que retorna la capa Konva
- Cada capa suscribe a `store.addEventListener('change', redraw)` para re-renderizar
- Coordenadas en **píxeles de canvas** — la conversión cm↔px usa `store.getState().ui.zoom` y `pan`
- Hit detection: `entity-layer` tiene mayor prioridad que `room-layer` (ver `utils/hit-test.js`)

## INVARIANTE DUALIDAD

Cada capa debe renderizar lo mismo que la tarjeta en vista 2D:
- `room-layer.js` ↔ `src/components/floorplan-view-2d.js` (rooms SVG)
- `door-layer.js` ↔ `floorplan-view-2d.js` (doors SVG)
- `window-layer.js` ↔ `floorplan-view-2d.js` (windows SVG)
- `entity-layer.js` ↔ `floorplan-view-2d.js` (entities SVG)

Nuevo elemento visual en la tarjeta → nueva capa o extensión de capa existente aquí.

## ANTI-PATTERNS

- **NO** lógica de negocio en capas — solo renderizado Konva
- **NO** acceder a `store.state` directamente — usar `store.getState()`
- **NO** mezclar coordenadas cm y px sin conversión explícita
