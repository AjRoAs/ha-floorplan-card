# editor/tools/ — Herramientas de Dibujo

## OVERVIEW
Cada herramienta maneja eventos de mouse/touch en el canvas Konva para crear o modificar elementos del plano.

## HERRAMIENTAS

| Archivo | Shortcut | Acción |
|---------|----------|--------|
| `select-tool.js` | `1` | Click para seleccionar, drag para mover rooms, box-select con Ctrl/Shift |
| `room-tool.js` | `2` | Click para colocar vértices del polígono; cerrar en primer punto o prompt de nombre |
| `door-tool.js` | `3` | Click cerca de un muro → snap al segmento más cercano → coloca puerta |
| `window-tool.js` | `4` | Click cerca de un muro → snap al segmento más cercano → coloca ventana |
| `entity-tool.js` | `5` | Click dentro de habitación → popup de tipo (light/sensor/camera/switch) → coloca entidad |
| `wall-placement-tool.js` | — | Herramienta auxiliar para edición de vértices/muros de rooms existentes |

## CONVENCIONES

- Cada tool exporta una clase con métodos: `activate(stage, store)`, `deactivate()`, `onMouseDown`, `onMouseMove`, `onMouseUp`
- Tools usan `utils/snap.js` para snap a grid y smart snap
- `door-tool` y `window-tool` usan `utils/wall-detector.js` para encontrar el muro más cercano
- `entity-tool` usa `utils/geometry.js` (`findContainingRoom`) para asociar entidad a habitación
- Al crear un elemento, el tool llama a `store.setConfig(...)` para persistir y registrar en history

## INVARIANTE DUALIDAD

Los tipos de entidades que `entity-tool.js` permite crear deben coincidir con:
- `src/constants.js` → `DIMENSIONS.ENTITY_POSITION_DEFAULTS` (tipos soportados)
- `src/utils/configResolver.js` → `resolveEntities()` (defaults aplicados)
- `editor/components/properties-panel.js` → sección de entidades

## ANTI-PATTERNS

- **NO** renderizar directamente en tools — delegar a `canvas/layers/`
- **NO** modificar `store.state` directamente — usar `store.setConfig()` o `store.setUI()`
- **NO** lógica de snap inline — usar `utils/snap.js`
- **NO** lógica de detección de muro inline — usar `utils/wall-detector.js`
