# Arquitectura — HA Floorplan Card

Visión general del sistema para contribuidores y mantenedores.

---

## Estructura del repositorio

```
ha-floorplan-card/
├── src/              # Tarjeta (Web Component para Lovelace)
├── editor/           # Editor visual (app independiente)
├── docs/             # Documentación
├── dist/             # Artefactos de build (no editar a mano)
├── vite.config.js    # Build: src/ → dist/floorplan-card.js
│                     #        editor/ → dist/editor/
└── vitest.config.js  # Test runner
```

La tarjeta (`src/`) y el editor (`editor/`) son dos aplicaciones distintas que comparten el formato de configuración. El editor exporta YAML que el usuario pega en Lovelace; la tarjeta lo recibe como objeto JavaScript vía `setConfig()`.

---

## Flujo de datos — tarjeta

```
Lovelace YAML
    │  HA parsea YAML → objeto JS
    ▼
setConfig(config)          ← FloorplanCard (main.js)
    │  configResolver normaliza single/multi-floor
    ▼
resolvedConfig
    ├─▶ FloorplanView2D    ← SVG + pan/zoom + heatmap
    └─▶ FloorplanView3D    ← Three.js, lazy-loaded

hass.states                ← se inyecta en cada ciclo
    ├─▶ LightingManager    ← estado de luces
    ├─▶ WallManager        ← transparencia de muros
    └─▶ heatmap / doors    ← cálculo de colores / estado
```

---

## Módulos de la tarjeta (`src/`)

### `main.js` — FloorplanCard

Lit Web Component raíz. Gestiona:
- Selector de pisos y modo de vista (2D/3D)
- Filtros de dispositivos y tipo de heatmap
- Panel lateral con entidades de la habitación seleccionada
- Lazy-load de Three.js (`import()` dinámico) al activar vista 3D
- Llamadas a `hass.callService()` para toggle de luces/switches

### `components/floorplan-view-2d.js`

Rendering SVG con Lit. Responsabilidades:
- **Pan/zoom**: pointer events + rueda de ratón + pinch touch
- **Geometría**: rooms (polígonos rellenos), muros con cutouts de puertas, ventanas, puertas con arcos
- **Heatmap**: gradiente radial por habitación usando LUTs de color
- **Entidades**: iconos SVG coloreados por estado
- **Cámara FOV**: triángulo escalado con gradiente de transparencia

Memoiza los bounds y posiciones de entidades para evitar recalcular en cada render de Lit.

### `components/floorplan-view-3d.js`

Three.js con `OrbitControls`. El template Lit solo contiene el `<div id="mount">`; la escena se construye imperativamente. Usa `shouldUpdate()` para evitar re-renders cuando solo cambian las entidades.

Delega en cuatro módulos de `src/scene/`:

| Módulo | Responsabilidad |
|--------|----------------|
| `SceneBuilder.js` | Geometría: rooms (ExtrudeGeometry), muros, ventanas, puertas, entidades 3D, aesthetics 3D, multi-floor stacking |
| `LightingManager.js` | Luces: sol (HA sun entity), ambiente, luces de entidades (bulb/spot/strip) |
| `WallManager.js` | Transparencia dinámica de muros según obstrucción de cámara |
| `CameraManager.js` | Órbita, centering en habitación seleccionada, transiciones suaves |

### `utils/` — utilidades

| Archivo | Qué hace |
|---------|---------|
| `configResolver.js` | Normaliza la config: distribuye entidades a floors, aplica defaults, calcula centroides |
| `floorplanLogic.js` | Funciones puras compartidas 2D/3D (posición de entidades, heatmap, estado de puertas, FOV) |
| `filterUtils.js` | Clasifica entidades por tipo y aplica filtros del usuario |
| `luts.js` | Tablas de color para temperatura, humedad, CO₂ y calidad del aire |
| `cameraDirection.js` | Vector de dirección para cámaras/spots (target_offset o rot) |
| `helpers.js` | Proyección geométrica de punto sobre segmento (base para detección de muros) |
| `icons.js` | Definiciones SVG de iconos de entidades |
| `graphics-svg.js` | Paths SVG para puertas y ventanas (reutilizado en 2D y tests) |

### `i18n/`

Sistema de traducción con detección automática de idioma (desde HA o navegador). `t(key, params)` con fallback en cascada (idioma actual → inglés → clave literal).

---

## Módulos del editor (`editor/`)

### Estado: `state/editor-store.js`

Store reactivo basado en `EventTarget`. No hay dependencia externa (no Redux, no MobX). Emite eventos `change` con `{ type: 'config' | 'ui' }`. Los componentes escuchan solo los cambios relevantes.

El store tiene dos "slices":
- `config`: datos del plano (rooms, doors, windows, entities, aesthetics, floors)
- `ui`: estado de la interfaz (herramienta activa, selección, grid, zoom, pan)

El mouse position se maneja por separado (`setMousePos()` / evento `mousepos`) para evitar re-renders de toda la UI a 60fps.

### `state/history.js`

Undo/redo con stack de hasta 30 snapshots. Solo persiste el slice `config` (no el estado de UI).

### Canvas: `canvas/layers/`

Cada layer es un `Konva.Group` con lógica de dirty flag: serializa sus datos a JSON y solo llama `destroyChildren()` + redibuja cuando el hash cambia. Esto evita destruir y recrear shapes de Konva en cada evento de UI.

### Herramientas: `tools/`

Todas extienden la clase base `Tool` con `onPointerDown / onPointerMove / onPointerUp`. `WallPlacementTool` es una clase base intermedia para `DoorTool` y `WindowTool` (comparten lógica de snap a muro).

### Importadores: `importers/`

`importer-registry.js` hace dispatch por extensión de archivo. Todos los importadores devuelven `{ config, errors }` en formato floorplan-only (sin entidades). Las unidades se convierten a cm.

### Serialización: `utils/yaml-parser.js` + `yaml-serializer.js`

Roundtrip bidireccional Config ↔ YAML. El parser acepta tanto card YAML (con `floorplan:`) como floorplan-only YAML. El serializer produce ambos formatos.

---

## Sistema de coordenadas

- **Unidad base**: 1 unidad = 1 centímetro
- **Ejes**: X (horizontal), Z (profundidad), Y (altura)
- **Origen**: esquina inferior izquierda del plano
- **Rotaciones**: grados en config (0 = paralelo a X, 90 = paralelo a Z); Three.js usa radianes internamente
- **SVG**: Y-flip aplicado al importar (SVG tiene Y hacia abajo; la tarjeta usa Y hacia arriba en la configuración visual)

---

## Build

Hay dos targets de Vite:

| Target | Entrada | Salida | Bundles |
|--------|---------|--------|---------|
| `build:card` | `src/main.js` | `dist/floorplan-card.js` | Lit + utilidades (sin Three.js) |
| `build:editor` | `editor/index.html` | `dist/editor/` | Todo (Three.js, Konva, CodeMirror, js-yaml) |

Three.js se excluye del bundle de la tarjeta y se carga de forma lazy en un chunk separado (`dist/floorplan-view-3d-*.js`) solo cuando el usuario activa la vista 3D.

---

## Tests

Framework: Vitest 4.x con jsdom.

Los tests son **unitarios puros** — no hay dependencias del DOM de HA ni de Konva/Three.js. Los componentes visuales no tienen tests directos (son difíciles de testear con jsdom); toda la lógica compleja vive en utilidades con cobertura completa.

```
pnpm test           # watch mode
pnpm test:ui        # interfaz gráfica Vitest
pnpm test:coverage  # reporte de cobertura
```

723 tests en total (el recuento creció con la cobertura acumulada de todas las etapas).

---

## Puntos de extensión

Para agregar un nuevo tipo de entidad:
1. `src/utils/filterUtils.js` — añadir clasificación en `getEntityFilterType()`
2. `src/constants.js` — añadir defaults de posición en `ENTITY_POSITION_DEFAULTS`
3. `src/utils/icons.js` — añadir icono SVG
4. `src/scene/SceneBuilder.js` — añadir geometría 3D en `_buildEntities()`
5. `src/components/floorplan-view-2d.js` — añadir rendering SVG
6. `src/i18n/en.js` + `es.js` — añadir string de tipo
7. `editor/tools/entity-tool.js` — añadir al type picker

Para agregar un nuevo tipo de puerta o ventana:
1. `docs/CONFIG_FORMAT.md` — documentar el tipo
2. `src/utils/configResolver.js` — añadir defaults si aplica
3. `src/utils/graphics-svg.js` — añadir rendering 2D
4. `src/scene/SceneBuilder.js` — añadir geometría 3D
5. `src/i18n/en.js` + `es.js` — añadir string

Para agregar un nuevo tipo de elemento estético:
1. `src/constants.js` — añadir entrada en `AESTHETIC_TYPES` con `id`, `label`, `w`, `d`, `h3d`, `color`
2. `editor/canvas/layers/aesthetic-layer.js` — añadir `case` en `_addTypeDetail()` si necesita detalle visual
3. `src/scene/SceneBuilder.js` — añadir rama en `_buildAesthetics()` si necesita geometría 3D especial
4. `src/i18n/en.js` + `es.js` — añadir `aesthetic.type.<id>`
5. `docs/CONFIG_FORMAT.md` — añadir fila en la tabla de tipos
