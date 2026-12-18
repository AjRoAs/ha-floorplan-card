# Changelog

All notable changes to the project are documented here.

---

## [1.1.0] — 2026-12-18

### Added
- Editor visual integrado en Lovelace (`getConfigElement()` → `floorplan-card-editor`), con `hass`
  real, selector de entidades por área, inferencia de `type` y modo pantalla completa.
- Asistente: vincular salas con áreas (`rooms[].area_id`), agregar entidades del área, sugerencias
  de `cover`/`binary_sensor` para puertas y ventanas.
- `default_view` opcional (`2d`/`3d`/`pixel`).
- Posicionamiento automático sin solapes para entidades sin `x`/`z` (polo de inaccesibilidad en salas L/U).
- `setConfig` acepta `rooms`/`doors`/`windows`/`floors`/`aesthetics` en la raíz (los mueve a `floorplan:` con aviso).
- Editor: arrastrar puertas/ventanas con snap a cualquier muro.
- CI (tests + build + check de bundle), release por tag y validación HACS.

### Changed
- Three.js y la vista 3D en un chunk diferido; carga inicial 2D ≈ 250 kB.
- `hacs.json` solo con campos de plugin; `engines.node` según Vite 8/Vitest 5/jsdom 31.

### Fixed
- Ángulos de puerta (hoja, arco y sentido) coherentes entre 2D, editor, Pixel y 3D; rotación de
  entidades, cámaras y escaleras alineada entre vistas.
- `floorplan-home.yaml`: anidado bajo `floorplan:` y ventana duplicada eliminada.

---

## [Unreleased] — 2026-05-27 (batch 4)

### Refactor — Reorganización de assets (`src/assets/`)

Todos los assets visuales extraídos de `src/utils/` y `src/scene/` a carpetas independientes y editables:

**`src/assets/icons/`**
- `index.js`: registro de iconos SVG (movido desde `src/utils/icons.js`)
- `*.svg`: archivos SVG sin cambios

**`src/assets/models2d/`**
- `doors.js`: definiciones `ShapePrimitive[]` de 6 tipos de puerta (extraídas de `graphics.js`)
- `windows.js`: definiciones `ShapePrimitive[]` de 9 tipos de ventana (extraídas de `graphics.js`)
- `renderer.js`: renderizador SVG con Lit (movido desde `graphics-svg.js`)
- `index.js`: re-exporta todo lo anterior

**`src/assets/models3d/`**
- `rooms.js`: `buildRoom`, `buildCeilingSlab`
- `entities.js`: `buildEntities` + builders privados de luz, cámara, sensor, clima
- `windows.js`: `buildWindows` + 8 tipos de ventana 3D
- `doors.js`: `buildDoors` + 5 tipos de puerta 3D
- `aesthetics.js`: `buildAesthetics` con InstancedMesh batching y escaleras
- `index.js`: re-exporta todos los builders

**`src/assets/index.js`**: índice maestro de todos los assets

**Compatibilidad** — archivos originales convertidos en re-exports sin lógica propia:
- `src/utils/icons.js` → re-export de `assets/icons/index.js`
- `src/utils/graphics.js` → re-export de `assets/models2d/`
- `src/utils/graphics-svg.js` → re-export de `assets/models2d/renderer.js`
- `src/scene/SceneBuilder.js` → orquestador delgado (~70 líneas) que importa de `assets/models3d/`

Ningún consumidor externo requirió cambio en sus imports. 723 tests: ✓

---

## [Unreleased] — 2026-05-27 (batch 3)

### Fix — Auditoría de consistencia (18 correcciones)

**Crítico**
- `floorplan-view-2d.js`: import `t` faltante → `ReferenceError` en tooltips de entidades sin estado
- `floorplan-view-2d.js`: `open_walls` ignorados en SVG — paredes abiertas ahora se renderizan con línea discontinua (igual que en el canvas del editor)

**Undo/Redo** — `pushHistory()` faltaba en casi todos los flujos de mutación:
- `select-tool.js`: push al inicio de cada drag (una vez por arrastre); push al borrar con `Delete`
- `room-layer.js`: push en `dragstart` de vertex y wall, y en `dblclick` (eliminar/insertar vértice)
- `entity-tool.js`: push al colocar entidad
- `room-tool.js`: push al cerrar polígono
- `editor-toolbar.js`: push en `_deleteSelection`
- `editor-store.duplicateMultiSelection`: push propio; aesthetics ahora en batch único con el resto

**Cobertura del tipo `cover`**
- `entity-layer.js`: color `cover: '#fb923c'` añadido a `ENTITY_COLORS`
- `entity-tool.js`: tipo `cover` añadido al picker; labels usan `t()` en lugar de strings EN hardcodeados
- `editor-toolbar.js`: leyenda de tipos incluye `climate` (#03a9f4) y `cover` (#fb923c)

**Aesthetic layer**
- Dirty-flag incluye `multiSelection` de aesthetics → la selección múltiple ahora resalta en amarillo (#f59e0b)

**Hit-test**
- `hitAnyInRect` incluye aesthetics (misma prioridad que `hitAny` por punto)

**Schema round-trip**
- `yaml-parser.js`: parsea `scale_factor` (número, default 1) y `door.offset`
- `yaml-serializer.js`: serializa `scale_factor` (si ≠ 1) en card YAML y floorplan YAML; serializa `door.offset`

**Estado del editor**
- `_clearState` (nuevo proyecto) reinicia `aesthetics: []`
- `duplicateMultiSelection`: una sola llamada `setConfig` para todos los tipos (no N llamadas separadas para aesthetics)

**3D — sombras**
- Ceiling slab: `castShadow = true` (antes solo `receiveShadow`)
- Sensor, climate panel/dial, camera body/lens, light fixtures: `castShadow + receiveShadow = true`

**Limpieza**
- `room-tool.js`: eliminados imports muertos (`findSharedEdgePoints`, `areSegmentsColinear`, `isPointOnSegment`)
- `hit-test.js`: `hitAnyInRect` incluye aesthetics (consistente con `hitAny`)

---

## [Unreleased] — 2026-05-27 (batch 2)

### Feature — 12 mejoras y optimizaciones

1. **Rotation + resize handles en muebles** (`editor/canvas/layers/aesthetic-layer.js`): `Konva.Transformer` con 8 handles de escala y handle de rotación (snaps a 45°). Al soltar, el scale se hornea en `w`/`d` y la rotación queda en `rot`.
2. **Smart alignment snap entre muebles** (`editor/tools/select-tool.js`): Mientras se arrastra un mueble, se comparan sus 3 bordes (izq/centro/der y arr/centro/abaj) con los de todos los demás muebles. En la zona de 15 cm el elemento se imanta a la línea y se dibujan guías cian en `marqueeLayer`. Las guías se borran al soltar.
3. **Adaptive YAML debounce** (`editor/components/yaml-panel.js`): Antes fijo a 500 ms. Ahora `300 + nLineas×3` ms (máx 1200 ms) — configs grandes tardan menos en bloquearse, configs pequeñas siguen ágiles.
4. **Tooltip de estado en entidades 2D** (`src/components/floorplan-view-2d.js`): Cada entidad en el SVG envuelve un `<title>` nativo con `nombre: estado unidad`. Se muestra al hacer hover sin JS adicional.
5. **Wall dimension labels** (`src/components/floorplan-view-2d.js`): Cuando la habitación es la seleccionada en el editor, cada segmento de pared muestra su longitud en cm. Las etiquetas están orientadas paralelo a la pared con `paint-order: stroke` para legibilidad.
6. **THREE.InstancedMesh para muebles 3D** (`src/scene/SceneBuilder.js`): Los muebles 3D se agrupan por geometría+color. Cada grupo se renderiza con un `InstancedMesh` (1 draw call por grupo). Las escaleras siguen con mallas individuales por su complejidad.
7. **Disposal de geometrías y materiales 3D** (`src/scene/SceneBuilder.js`): Los aesthetics se añaden a `view.modelGroup` (antes `view.scene`). `modelGroup.traverse` en rebuild destruye todas las mallas, incluyendo muebles.
8. **Lazy render de capas canvas** (`editor/canvas/layers/*.js` + `editor/state/editor-store.js`): El store emite `{ type:'config', keys:[...] }` con las claves modificadas. Cada layer filtra por sus claves relevantes y omite el repintado si no le afecta.
9. **Exportar PNG desde el editor** (`editor/components/editor-canvas.js` + `editor-toolbar.js`): Botón 🖼 en toolbar. Oculta la grid y la capa de calibración, llama `stage.toDataURL({ pixelRatio:2 })` y descarga `floorplan.png`.
10. **Entidad `climate.*`** (`src/utils/filterUtils.js`, `editor/tools/entity-tool.js`, `src/scene/SceneBuilder.js`, `src/components/floorplan-view-3d.js`, `src/utils/icons.js`, `src/i18n/*.js`): Nuevo tipo climate completo. Panel mural + dial 3D. El dial cambia de color según el estado de HA (heat/cool/heat_cool/auto/fan_only/dry/idle/off).

### Fix — Actualización de test

- `src/utils/filterUtils.test.js`: Añade `'climate'` al array esperado de `FILTER_TYPES`.

---

## [Unreleased] — 2026-05-27

### Improve — Mejoras a capa estética (post-review)

- **`src/scene/SceneBuilder.js` — Escaleras escalonadas**: Las escaleras ya no se renderizan como un bloque plano. Se generan `n` peldaños individuales (BoxGeometry) que crecen en altura y profundidad usando la altura del piso (`floorConfig.height` o 300 cm por defecto). El número de peldaños se ajusta automáticamente al tamaño del elemento (`round(d / 20)`, mín. 4).
- **`src/scene/SceneBuilder.js` — Rug shadow**: Las alfombras no emiten sombra (`castShadow = false`) — eliminada la sombra fantasma que proyectaban sobre las paredes.
- **`editor/tools/select-tool.js` — Room-constraint clamping**: Al arrastrar un mueble, su posición queda limitada al bounding box de su habitación. El mueble no puede salirse de los límites de la habitación que lo contiene.

### Fix — Bugs en capa estética (post-review)

- **`editor/state/editor-store.js`**: `layerLocked.aesthetics` corregido a `false` — los muebles ya no están bloqueados por defecto al abrir el editor.
- **`editor/utils/hit-test.js`**: Nueva función `hitAesthetic()` (hit-test por punto con `pointInRotatedRect`) y `hitAestheticsInRect()` (para marquee). `hitAny()` incluye ahora aesthetics antes de entidades.
- **`editor/tools/select-tool.js`**: `_layerKeyForHit` y `_hitMatchesLayer` reconocen `aesthetic`. Drag-move y snap post-drag añadidos para aesthetics. Marquee multi-selección incluye la capa aesthetics.
- **`src/scene/SceneBuilder.js`**: Eliminada la división `/100` errónea en `_buildAesthetics()`. Coordenadas y dimensiones ahora en cm raw (igual que el resto de SceneBuilder). Añadida guardia `Math.max(h3d, 1)` para tipos con altura cero. Rug cambia de `0.02` hardcoded a `2` cm de espesor (consistente con el sistema de unidades).
- **`editor/components/properties-panel.js`**: Color picker usa `typeInfo.color` del tipo seleccionado como fallback antes de `#607d8b`.
- **`editor/canvas/layers/aesthetic-layer.js`**: Labels en canvas usan `t('aesthetic.type.*')` en lugar del string en inglés del objeto `AESTHETIC_TYPES`.

### Feature — Capa estética (muebles y elementos decorativos)

- **`src/constants.js` — `AESTHETIC_TYPES`**: 13 tipos predefinidos (sofá, cama, mesa redonda/rect, silla, bañera, inodoro, lavabo, armario, escaleras, planta, alfombra, personalizado) con dimensiones default, color y altura 3D.
- **`editor/tools/aesthetic-tool.js`**: Nueva herramienta (tecla `6`). Muestra un picker de tipos al hacer clic dentro de una habitación. Snap a grid, centrado automático sobre el punto de clic. Auto-selecciona el elemento al colocarlo.
- **`editor/canvas/layers/aesthetic-layer.js`**: Layer Konva que renderiza cada elemento estético como `Konva.Group` con forma base (rectángulo o círculo según tipo) y detalle visual específico por tipo (respaldo del sofá, almohadas de cama, paneles del armario, escalones, etc.). Dirty flag por `configRevision + selectionId`.
- **`editor/components/editor-toolbar.js`**: Botón `🛋 Furniture` en la tab Entidades (tecla `6`). Auto-switch de tab al seleccionar un aesthetic.
- **`editor/components/properties-panel.js`**: Panel de propiedades con selector de tipo, nombre, ancho/profundidad, posición X/Z relativa, rotación y color picker.
- **`editor/utils/shortcuts.js`**: Tecla `6` → herramienta aesthetic.
- **`editor/utils/yaml-parser.js`**: Parsea `aesthetics:` en YAML card y floorplan-only (single y multi-floor).
- **`editor/utils/yaml-serializer.js`**: Serializa `aesthetics:` en ambos formatos de salida.
- **`editor/state/editor-store.js`**: `aesthetics` añadido a working-set pattern (FLOOR_DATA_KEYS), `deleteSelection`, `duplicateSelection`, `duplicateFloor`, `mergeConfig`, `deleteMultiSelection`.
- **`src/utils/configResolver.js`**: `resolveAesthetics()` aplica defaults de `w`/`d`/`rot`. Integrado en `resolveConfig()` (single y multi-floor) y `getFloorConfig()`.
- **`src/components/floorplan-view-2d.js`**: Renderiza aesthetics como SVG semitransparentes entre la capa de puertas/ventanas y la de entidades. Los elementos redondos (`table_round`, `plant`) usan `<circle>`.
- **`src/scene/SceneBuilder.js`**: `_buildAesthetics()` crea geometría 3D: `BoxGeometry` para la mayoría, `CylinderGeometry` para tipos redondos, slab de 2 cm para alfombras. Usa `h3d` del tipo para la altura. Llamado desde `_buildSingleFloor()`.
- **`src/i18n/en.js` + `es.js`**: Strings para la herramienta, propiedades y los 13 tipos estéticos.
- **`docs/CONFIG_FORMAT.md`**: Nueva sección 6 documenta el schema de aesthetics, posicionamiento, tabla de tipos y ejemplo completo.
- **`docs/EDITOR_GUIDE.md`**: Herramienta Muebles añadida a la tabla de herramientas y atajos.
- **723 tests** pasando (sin cambios en tests existentes; la nueva funcionalidad es 100% visual).

---

## [Unreleased] — 2026-03-04

### Performance — Card (3D & 2D views)

- **`src/components/floorplan-view-3d.js` — Heatmap canvas texture caching**: Las texturas de gradiente radial de heatmap ahora se cachean por `(roomId, roomVal, extVal, sensorType)` usando `floorMesh.userData._heatmapKey`. El canvas solo se recrea cuando alguno de esos valores cambia con una resolución de 0.1°, evitando la creación de CanvasTexture (+ upload GPU) en cada actualización de estado HA. Al salir del modo heatmap, las texturas se disposen y la key se resetea para garantizar recreación correcta al volver.

- **`src/components/floorplan-view-3d.js` — Light visibility guard**: La iteración sobre `lightsMap` para actualizar `visible` en luces y bulbMeshes ahora está guardada por `this._lastShowLights`. El bucle solo corre cuando `showLights` cambia de valor, eliminando trabajo redundante en cada llamada a `updateLayerVisuals()`.

- **`src/components/floorplan-view-2d.js` — Entity position memoization**: `resolveEntityWorldPosition()` se cacheaba en cada re-render de Lit (pan, zoom, cambio de estado HA). Añadido `_entityPosCache: Map<entity_id, pos>` en el constructor, que se invalida automáticamente por referencia cuando `config` cambia. Las posiciones solo dependen del config arquitectónico, por lo que el cache es exacto y sin stale data.

---

## [Unreleased] — 2026-02-18

### Config schema — Separación plano / entidades (v1.4)

- **Nuevo schema**: Los datos arquitectónicos se mueven bajo la clave `floorplan:` en el YAML de la tarjeta. Las entidades HA permanecen al nivel raíz. Sin backward compatibility.
- **`src/utils/configResolver.js`**: Lee `config.floorplan.rooms/doors/windows/floors`. En multi-floor, entidades del card level se distribuyen automáticamente al piso correcto por `room` membership.
- **`src/main.js`**: `setConfig()` y `getStubConfig()` actualizados al nuevo schema.
- **`src/mockData.js`**: `MOCK_CONFIG` y `MOCK_CONFIG_MULTI_LEVEL` reestructurados.
- **`editor/utils/yaml-parser.js`**: Acepta card YAML con `floorplan:` wrapper y floorplan-only YAML (sin wrapper) mediante fallback.
- **`editor/utils/yaml-serializer.js`**: `configToYaml()` genera `floorplan:` key; nueva función `configToFloorplanYaml()` exporta solo arquitectura.
- **Tests**: Todos los tests de card y editor actualizados al nuevo schema. Añadidos 5 tests nuevos de yaml-parser cubriendo el formato `floorplan:`.

### Editor — Importadores de planos externos

- **`editor/importers/sh3d-importer.js`**: Importa Sweet Home 3D (`.sh3d`). Extrae rooms desde `<room>` y puertas/ventanas desde `<doorOrWindow>` (heurística por altura). Convierte colores SH3D a `#RRGGBB`. 12 tests.
- **`editor/importers/dxf-importer.js`**: Importa DXF (`.dxf`). `LWPOLYLINE` cerradas → rooms; `INSERT` con nombre `door`/`window` → aperturas. Auto-detecta `$INSUNITS` y convierte a cm (mm/cm/m/pulgadas/pies). 10 tests.
- **`editor/importers/svg-importer.js`**: Importa SVG (`.svg`, sin deps externas). `<polygon>` y `<path Z>` → rooms con Y-flip. `<rect id="door...">` / `class="window..."` → aperturas. Soporta `scaleFactor` y `viewBox`. 14 tests.
- **`editor/importers/importer-registry.js`**: Dispatcher por extensión de archivo que devuelve `{ config, errors }` compatible con el flujo existente de import/merge.
- **`editor/components/editor-toolbar.js`**: `_importYaml` usa el registry; `input.accept` ampliado a `.yaml,.yml,.txt,.sh3d,.dxf,.svg`.
- **`docs/CONFIG_FORMAT.md`**: Reescrito para documentar el nuevo schema y tabla de importadores.
- **Deps**: `jszip@3.10.1`, `dxf-parser@1.1.2` añadidas.

---

### Editor — Etapa 4 (extras)

#### Import

- **Import parcial (merge)**: Al importar YAML (toolbar o drag-and-drop) se muestra un modal con **Reemplazar todo** o **Combinar** (añade habitaciones/entidades del archivo al diseño actual). La opción Combinar evita sobrescribir el trabajo existente.

#### YAML

- **Indicador de sync en pestaña YAML**: Punto de color en la pestaña "YAML" del sidebar: verde (sincronizado), amarillo (escribiendo o con avisos), rojo (error de parseo). Permite ver el estado sin abrir el panel.

#### Escala

- **Calibración de escala**: En la pestaña Piso, botón **Calibrar**. Se hace clic en dos puntos del canvas sobre una medida conocida (p. ej. un muro) y se introduce la longitud real en cm. El factor se aplica a la barra de escala del status bar y a todas las coordenadas exportadas en YAML (rooms, doors, windows, entities). Útil cuando se trabaja sobre un plano escaneado o imagen sin escala.

#### Multi-piso e imagen de fondo

- **Múltiples imágenes por piso**: Cada piso tiene su propia imagen de fondo. Al cambiar de piso se guarda la imagen del piso actual y se carga la del piso seleccionado. Al duplicar un piso se copia también su imagen. La estructura `floors[].backgroundImage` se mantiene en el store (persistencia en IndexedDB sigue siendo por sesión para la imagen actual).

#### Preview

- **Click-to-select bidireccional**: En la pestaña Preview (vista 2D), al hacer clic en una habitación, puerta, ventana o entidad se selecciona el mismo elemento en el editor. La selección del editor se resalta en el preview (borde azul). Facilita localizar elementos entre vista previa y lienzo.

### Card (src)

- **Evento `floorplan-select`**: La vista 2D emite `floorplan-select` con `{ type, id?, index? }` para room, door, window y entity, permitiendo integración con el editor u otros consumidores.
- **Propiedad `selection`**: El card acepta una propiedad opcional `selection` que se pasa a la vista 2D como `editorSelection` para resaltar el elemento seleccionado (p. ej. desde el editor).

### Interno

- Store: `config.scale_factor`, `ui.calibrationMode`, `ui.calibrationPoints`, `ui.importPending`; `mergeConfig(imported)`; cada piso con `backgroundImage`.
- YAML serializer: todas las medidas se multiplican por `scale_factor` en la exportación.
- i18n: claves para import (replace, merge, cancel), calibración y mensajes del editor.

---

## Referencia anterior

Para historial de etapas 0–3 (deuda técnica, imagen de fondo, edición avanzada, multi-piso y preview), ver [TODO.md](TODO.md).
