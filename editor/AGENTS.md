# editor/ — Editor Visual Standalone

## OVERVIEW
SPA standalone (Lit + Konva.js + CodeMirror 6) para diseñar planos y generar YAML para la tarjeta. **No es `getConfigElement()`** — es una aplicación independiente en `dist/editor/`.

## STRUCTURE
```
editor/
├── index.html          # Entry point SPA
├── main.js             # Importa editor-app
├── editor-app.js       # Shell: CSS Grid (toolbar/canvas/sidebar/status), shortcuts, autosave
├── constants.js        # FLOOR_DEFAULTS mirror de src/constants.js — mantener sincronizado
├── components/         # Componentes Lit del editor (ver components/AGENTS.md)
├── state/              # Store reactivo + undo/redo (ver state/AGENTS.md)
├── canvas/layers/      # Capas Konva (ver canvas/layers/AGENTS.md)
├── tools/              # Herramientas de dibujo (ver tools/AGENTS.md)
└── utils/              # Utilidades editor-only (ver utils/AGENTS.md)
```

## WHERE TO LOOK

| Task | Archivo |
|------|---------|
| Layout general del editor | `editor-app.js` |
| Estado global (config, UI, selección) | `state/editor-store.js` |
| Undo/redo | `state/history.js` |
| Toolbar (herramientas, pisos, import/export) | `components/editor-toolbar.js` |
| Canvas Konva (zoom, pan, layers, tools) | `components/editor-canvas.js` |
| Panel propiedades (forms por tipo) | `components/properties-panel.js` |
| Editor YAML bidireccional | `components/yaml-panel.js` |
| Preview embebido de la tarjeta | `components/preview-panel.js` |
| Persistencia auto-save | `utils/auto-save.js` |
| Shortcuts de teclado | `utils/shortcuts.js` |

## INVARIANTE DUALIDAD

El editor **debe reflejar todo lo que la tarjeta soporta**:
- Nueva propiedad en `src/utils/configResolver.js` → `editor/utils/yaml-parser.js` + `yaml-serializer.js` + `properties-panel.js`
- Nueva constante física en `src/constants.js` → evaluar si `editor/constants.js` necesita mirror
- Nuevo tipo de entidad → `editor/canvas/layers/entity-layer.js` + `editor/tools/entity-tool.js`

## ESTADO DEL EDITOR

```javascript
store.getState() = {
  config: {
    title, north_offset, levels, scale_factor,
    rooms[], doors[], windows[], entities[],  // flat (single-floor)
    floors[]                                   // multi-floor
  },
  ui: {
    activeTool, selection, currentFloorIndex,
    grid: { size, snap, visible },
    angleSnap, editPoints, zoom, pan,
    backgroundImage, importPending,
    calibrationMode, calibrationPoints
  }
}
```

Suscripción: `store.addEventListener('change', cb)` — leer con `store.getState()`.

## ANTI-PATTERNS

- **NO** importar Three.js aquí — editor usa Konva para canvas 2D
- **NO** modificar `config` directamente — usar métodos del store (`store.setConfig()`, `store.updateFloor()`, etc.)
- **NO** lógica de negocio en componentes Lit — va en `utils/` o `state/`
- **NO** duplicar constantes de `src/constants.js` — importar o espejear explícitamente en `editor/constants.js`

## NOTAS

- `editor/constants.js` espeja `FLOOR_DEFAULTS` de `src/constants.js` — si cambia uno, cambiar el otro
- El editor importa `src/i18n/index.js` directamente para compartir strings
- Auto-save: cada 5s a localStorage; imágenes de fondo en IndexedDB
- Calibración de escala: dos puntos en canvas → longitud real en cm → `scale_factor` en config
