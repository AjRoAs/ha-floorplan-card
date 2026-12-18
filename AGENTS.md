# PROJECT KNOWLEDGE BASE

**Generated:** 2026-02-18
**Branch:** main
**Commit:** d781bc6

## OVERVIEW

HA Floorplan Card es una **suite dual**: una tarjeta custom de Home Assistant (Lit + Three.js) y un editor visual standalone (Konva.js + CodeMirror 6). **Card y editor son un solo proyecto** — toda feature del config schema debe implementarse en ambos extremos.

## STRUCTURE

```
ha-floorplan-card/
├── src/              # Tarjeta HA — compila a dist/floorplan-card.js
│   ├── main.js       # FloorplanCard (LitElement, entry point HA)
│   ├── constants.js  # ÚNICA fuente de verdad: dimensiones, colores, defaults
│   ├── mockData.js   # Mock hass/config para dev local
│   ├── components/   # floorplan-view-2d.js, floorplan-view-3d.js
│   ├── scene/        # Módulos Three.js: SceneBuilder, LightingManager, WallManager, CameraManager
│   ├── utils/        # Lógica pura compartida 2D/3D
│   └── i18n/         # en.js, es.js — todas las strings via t()
├── editor/           # Editor visual — compila a dist/editor/ (SPA standalone)
│   ├── editor-app.js # Shell: CSS Grid layout, shortcuts, autosave
│   ├── constants.js  # Mirrors src/constants.js FLOOR_DEFAULTS (mantener sincronizado)
│   ├── components/   # Toolbar, Canvas, Sidebar, Statusbar, panels
│   ├── state/        # editor-store.js (EventTarget), history.js (undo/redo)
│   ├── canvas/layers/# Capas Konva: room, door, window, entity, grid, bg-image
│   ├── tools/        # select, room, door, window, entity, wall-placement
│   └── utils/        # yaml-parser, yaml-serializer, snap, hit-test, geometry, wall-detector
├── dist/             # Build output (gitignored)
├── docs/             # CONFIG_FORMAT.md — schema oficial
├── vite.config.js    # Dual-target: VITE_TARGET=card|editor
└── vitest.config.js  # jsdom, cubre src/**/*.test.js + editor/**/*.test.js
```

## WHERE TO LOOK

| Task | Location |
|------|----------|
| Config schema (rooms/doors/windows/entities) | `docs/CONFIG_FORMAT.md` + `src/utils/configResolver.js` |
| Agregar propiedad al config | `src/utils/configResolver.js` → `editor/utils/yaml-parser.js` → `editor/utils/yaml-serializer.js` → properties-panel.js |
| Dimensiones físicas / defaults | `src/constants.js` (DIMENSIONS, FLOOR_DEFAULTS) — también `editor/constants.js` |
| Strings UI | `src/i18n/en.js` + `src/i18n/es.js` — usar `t('key')` siempre |
| Lógica compartida 2D/3D | `src/utils/floorplanLogic.js` |
| Renderizado 3D | `src/scene/SceneBuilder.js` (geometrías), `LightingManager.js`, `WallManager.js`, `CameraManager.js` |
| Renderizado 2D | `src/components/floorplan-view-2d.js` |
| Estado del editor | `editor/state/editor-store.js` |
| Persistencia editor | `editor/utils/auto-save.js` (localStorage + IndexedDB) |
| Tests | Co-localizados: `*.test.js` junto al módulo |

## INVARIANTE CRÍTICO: DUALIDAD CARD ↔ EDITOR

**Toda feature nueva debe implementarse en AMBOS extremos:**

1. **Config schema** → `src/utils/configResolver.js` (card lee) + `editor/utils/yaml-parser.js` (editor importa) + `editor/utils/yaml-serializer.js` (editor exporta)
2. **Renderizado** → `src/components/floorplan-view-2d.js` Y `src/scene/SceneBuilder.js`
3. **UI de edición** → `editor/components/properties-panel.js` + capa Konva correspondiente en `editor/canvas/layers/`
4. **Defaults** → `src/constants.js` DIMENSIONS.ENTITY_POSITION_DEFAULTS (y mirror en `editor/constants.js` si aplica)
5. **Strings** → `src/i18n/en.js` + `src/i18n/es.js`

## SISTEMA DE COORDENADAS

- **1 unidad = 1 centímetro** (invariante absoluto)
- Ejes: X (horizontal), Z (profundidad), Y (altura)
- Origen: esquina inferior izquierda del plano
- Rotaciones: grados en config YAML, radianes internamente en Three.js
- Entidades: coordenadas **relativas a la habitación** (`entity.x = absX - room.minX`)

## MULTI-PISO

- Config flat (sin `floors[]`) → `configResolver` normaliza a `floors[0]`
- Config multi-piso: `floors[]` con `elevation`, `height` por piso
- `FLOOR_DEFAULTS.FLOOR_HEIGHT = 300` cm (slab a slab)
- Editor: `currentFloorIndex` en store; cada piso tiene su `backgroundImage`
- Card: selector de pisos en header; 3D apila por `elevation`

## COMMANDS

```bash
pnpm dev              # Dev server tarjeta (http://localhost:5173)
pnpm dev:editor       # Dev server editor (http://localhost:5173/editor/)
pnpm build            # Build card + editor
pnpm build:card       # Solo tarjeta → dist/floorplan-card.js
pnpm build:editor     # Solo editor → dist/editor/
pnpm test             # Vitest (jsdom)
pnpm test:ui          # Vitest UI interactivo
pnpm test:coverage    # Coverage con v8
```

## ANTI-PATTERNS

- **NO** agregar strings hardcodeadas — usar `t('key')` de `src/i18n/`
- **NO** duplicar constantes físicas entre `src/constants.js` y `editor/constants.js` — `editor/constants.js` importa o espeja explícitamente
- **NO** implementar una feature solo en card o solo en editor — siempre ambos
- **NO** usar TypeScript — proyecto en JS puro (ES Modules, `"type": "module"`)
- **NO** importar Konva o js-yaml desde `src/` — son dependencias editor-only
- **NO** importar Three.js directamente en `src/main.js` — lazy-load via `import()` dinámico en `_loadView3D()`
- **NO** hardcodear dimensiones — usar `DIMENSIONS.*` de `src/constants.js`

## NOTAS

- **Mock en dev**: `import.meta.env.DEV` activa `MOCK_HASS` / `MOCK_CONFIG` en la tarjeta; `editor/utils/mock-hass.js` para el preview del editor
- **HA API**: `setConfig(config)`, `set hass(value)`, `getCardSize()`, `getStubConfig()` — métodos obligatorios del Lovelace API
- **Registro**: `customElements.define('floorplan-card', ...)` + `window.customCards.push(...)` en `src/main.js`
- **Editor dual**: SPA standalone (`editor/main.js`) **y** editor de Lovelace (`editor/ha/floorplan-card-editor.js`, devuelto por `getConfigElement()` vía `import()` dinámico — única excepción a "no importar Konva desde src/": siempre dinámico, nunca estático). `editor-app embedded` desactiva autosave; `editor/ha/hass-context.js` expone el `hass` real (null en standalone → mock)
- **Chunks del card**: `dist/floorplan-card*.js` — el release debe adjuntarlos TODOS (HACS descarga todos los .js del release). `node scripts/check-bundle.mjs` valida carga inicial ≤ 400 kB sin Three.js
- **Harness HA local**: `node scripts/ha-harness/server.mjs` sirve `dist/` como `/hacsfiles/...` y `/local/...` e imita el flujo `getConfigElement`/`config-changed`
- **Tests co-localizados**: `src/utils/foo.js` → `src/utils/foo.test.js`; vitest los descubre automáticamente
- **Auto-save**: editor guarda cada 5s en localStorage; IndexedDB para imágenes de fondo
