# editor/components/ — Componentes Lit del Editor

## OVERVIEW
Componentes LitElement que forman el shell del editor. Consumen `store` y delegan lógica a `utils/` y `canvas/`.

## COMPONENTES

| Archivo | Responsabilidad |
|---------|----------------|
| `editor-toolbar.js` | Ribbon: selector de herramientas (1-5), undo/redo, selector de pisos, import/export YAML, calibración |
| `editor-canvas.js` | Konva Stage: inicializa layers, conecta tools, maneja zoom/pan, eventos de selección |
| `editor-sidebar.js` | Tabs: Properties / YAML / Preview — gestiona qué panel mostrar |
| `properties-panel.js` | Forms contextuales por tipo seleccionado (room, door, window, entity, floor) |
| `yaml-panel.js` | CodeMirror 6 con YAML live, sync bidireccional, indicador de estado (verde/amarillo/rojo) |
| `preview-panel.js` | `<floorplan-card>` embebido con mock-hass; click-to-select sincronizado con editor |
| `editor-statusbar.js` | Zoom %, posición del cursor, tamaño de grid, estado de snap |

## CONVENCIONES

- Cada componente suscribe a `store.addEventListener('change', ...)` en `connectedCallback`
- Desuscribir en `disconnectedCallback` para evitar memory leaks
- Lógica de negocio → `utils/`; lógica de canvas → `canvas/layers/`; estado → `state/`
- `properties-panel.js` es el punto de entrada para **editar propiedades del config** — toda nueva propiedad del schema debe aparecer aquí

## INVARIANTE DUALIDAD

`properties-panel.js` debe tener campos para **todas** las propiedades que `src/utils/configResolver.js` soporta:
- Nueva propiedad en config schema → agregar campo en el panel correspondiente
- Nuevo tipo de entidad → agregar sección en el panel de entidades

## ANTI-PATTERNS

- **NO** lógica de geometría en componentes — va en `utils/geometry.js` o `utils/wall-detector.js`
- **NO** acceder a Konva directamente desde componentes que no sean `editor-canvas.js`
- **NO** llamar a `yaml-parser` / `yaml-serializer` fuera de `yaml-panel.js` y `editor-toolbar.js`
