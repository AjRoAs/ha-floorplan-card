# src/ — Tarjeta Home Assistant

## OVERVIEW
Código de la tarjeta Lovelace. Compila a `dist/floorplan-card.js` (ES module único, sin Konva ni js-yaml).

## STRUCTURE
```
src/
├── main.js              # FloorplanCard (LitElement) — entry point, HA API, lazy-load 3D
├── constants.js         # ÚNICA fuente de verdad: DIMENSIONS, FLOOR_DEFAULTS, COLORS, THEME, COMPASS
├── mockData.js          # MOCK_HASS + MOCK_CONFIG — solo activos en import.meta.env.DEV
├── components/
│   ├── floorplan-view-2d.js  # Vista SVG: zoom/pan, rooms, doors, windows, entities, heatmap
│   └── floorplan-view-3d.js  # Vista Three.js (lazy-loaded) — delega a src/scene/
├── scene/               # Módulos 3D (ver scene/AGENTS.md)
├── utils/               # Lógica pura (ver utils/AGENTS.md)
└── i18n/
    ├── en.js            # Strings en inglés
    ├── es.js            # Strings en español
    └── index.js         # t(key, vars?) + detectLanguage(hass?)
```

## WHERE TO LOOK

| Task | File |
|------|------|
| HA Lovelace API (`setConfig`, `hass`, `getCardSize`) | `main.js` |
| Agregar propiedad al config schema | `utils/configResolver.js` → también `editor/utils/yaml-parser.js` + `yaml-serializer.js` |
| Nueva constante física | `constants.js` DIMENSIONS — NO hardcodear |
| Nueva string UI | `i18n/en.js` + `i18n/es.js` — usar `t('key')` |
| Renderizado 2D de nuevo elemento | `components/floorplan-view-2d.js` |
| Renderizado 3D de nuevo elemento | `scene/SceneBuilder.js` |
| Lógica geométrica compartida | `utils/floorplanLogic.js` |

## INVARIANTE DUALIDAD

Cualquier cambio en el config schema o en el renderizado **debe reflejarse en `editor/`**:
- `configResolver.js` cambia → actualizar `editor/utils/yaml-parser.js` y `yaml-serializer.js`
- Nueva propiedad visual → actualizar `editor/components/properties-panel.js` + capa Konva

## ANTI-PATTERNS

- **NO** importar Konva, js-yaml, o CodeMirror — editor-only
- **NO** importar Three.js en `main.js` — lazy-load via `import('./components/floorplan-view-3d')`
- **NO** strings hardcodeadas — `t('key')` siempre
- **NO** constantes numéricas inline — `DIMENSIONS.*` o `COLORS.*`
- **NO** lógica de negocio en `main.js` — va en `utils/` o `scene/`

## NOTAS

- `floorplan-view-3d.js` se carga solo cuando `_viewMode === '3D'` (primera vez)
- `configResolver.resolveConfig()` se llama en `willUpdate()` cuando cambia `config`
- `getFloorConfig(resolvedConfig, floorIndex)` extrae el piso activo para las vistas
- `detectLanguage(hass)` se llama en `willUpdate()` cuando cambia `hass`
