# TODO - ha-floorplan-card

Archivo centralizado de tareas, features, deuda tecnica y mejoras del proyecto.
Organizado en etapas secuenciales por prioridad y dependencias.

> Ultima actualizacion: 2026-02-18 21:45

---

## Resumen de Etapas

| Etapa | Foco | Tareas | Objetivo |
|-------|------|--------|----------|
| **0** | Deuda tecnica y estabilidad | ✅ **Completada** | Base solida antes de agregar features |
| **1** | Imagen de fondo + YAML core | ✅ **Completada** | Habilitar el workflow real de trazado |
| **2** | Edicion avanzada | ✅ **Completada** | Herramientas de edicion eficientes |
| **3** | Multi-pisos + Preview | 18 pendientes | Features estructurales grandes |
| **4** | Pulido, tests y extras | 5 extras pendientes | ✅ **Core completado** |
|| | **Total** | **23 pendientes** (~~49 completados~~) | |

---

## ✅ Progreso Reciente (2026-02-18)

**Completadas Etapas 0, 1 y 2** en una sesión:

### Etapa 0 — Deuda Técnica (3 refactors)
- ✅ **C-6** · Extraer lógica compartida 2D/3D → `src/utils/floorplanLogic.js` (6 funciones puras)
- ✅ **C-5** · Modularizar `floorplan-view-3d.js` → 4 módulos `src/scene/` (1675→744 líneas, -56%)
- ✅ **C-10** · Lazy-load Three.js via `import()` dinámico

### Etapa 1 — Imagen de Fondo + YAML Core (16 tareas)
- ✅ **1.1-1.9** · Background image: store, layer Konva, import, opacity slider, properties panel, lock/drag/resize, IndexedDB persistence
- ✅ **1.10-1.13** · CodeMirror 6 YAML editor: syntax highlighting, bidirectional editing (Config↔YAML), debounce sync
- ✅ **1.14-1.16** · Parser/serializer: `walls`, `center`, `height`, `icon`, `name_override`, `rot`, `length`, `fov_range` + Export button

### Etapa 2 — Edición Avanzada (16 tareas)
- ✅ **2.1-2.2** · Multi-selección infraestructura: store `multiSubSelection[]` + `hitVerticesInRect()`/`hitWallsInRect()`
- ✅ **2.3-2.5** · Box-select marquee + Ctrl/Shift modifiers + visual feedback (dorado/cyan)
- ✅ **2.6-2.11** · Mover múltiples, eliminar atómico, properties panel, shortcuts (Ctrl+A/D), undo atómico
- ✅ **2.12-2.16** · `@codemirror/lint` inline errors, import con preview, drag&drop YAML, validación estricta

**422 tests ✅ all passing** (sin cambios en tests, solo features y refactors)

**Próximo paso**: Etapa 3 (Multi-Pisos + Preview de Tarjeta)

---

## ✅ Etapa 0 — Deuda Tecnica y Estabilidad

> Completada 2026-02-17. Todos los issues de rendimiento y refactors arquitectónicos resueltos.

- ✅ **0.1** (E-2) · Properties panel `shouldUpdate()` — Ya verificado como implementado
- ✅ **0.2** (E-3) · Layer dirty flags — Sistema de hash JSON implementado
- ✅ **0.3** (C-3) · Wall obstructions optimization — `_lastOpacity` tracking implementado
- ✅ **0.4** (C-6) · **Extraer lógica compartida 2D/3D** → `src/utils/floorplanLogic.js`
- ✅ **0.5** (C-5) · **Modularizar floorplan-view-3d.js** → `src/scene/{SceneBuilder,LightingManager,WallManager,CameraManager}.js`
- ✅ **0.6** (C-10) · **Lazy-load Three.js** — Dynamic `import()` en `main.js`

---

## ✅ Etapa 1 — Imagen de Fondo + YAML Core

> Completada 2026-02-18. Background image + CodeMirror YAML editor + parser/serializer mejorado.

- ✅ **1.1** · Store: `ui.backgroundImage` con `setBackgroundImage(updates)`
- ✅ **1.2** · `BackgroundImageLayer` — capa Konva con `setImage()`, `clear()`, handles de resize
- ✅ **1.3** · Integrado en `editor-canvas.js` entre Grid y Content
- ✅ **1.4** · Botón import imagen en toolbar (PNG, JPG, SVG, WebP)
- ✅ **1.5** · Carga con cálculo de dimensiones iniciales y centro de viewport
- ✅ **1.6** · Slider opacidad en toolbar (0-100%)
- ✅ **1.7** · Panel de controles en Properties (opacity, visible, locked, x/y, scale, rotation)
- ✅ **1.8** · Lock/unlock con drag + handles esquinas (aspect ratio)
- ✅ **1.9** · IndexedDB para blob de imagen + localStorage para metadata
- ✅ **1.10** · CodeMirror 6 (`@codemirror/view`, `@codemirror/state`, `@codemirror/lang-yaml`)
- ✅ **1.11** · Syntax highlighting, line numbers, line wrapping, bracket matching, dark theme
- ✅ **1.12** · Config→YAML bidireccional con `EditorView.dispatch`
- ✅ **1.13** · YAML→Config bidireccional con debounce 500ms + `_updatingFromYaml` flag
- ✅ **1.14** · Parser: `walls`, `center`, `height`, `icon`, `name_override`, `rot`, `length`, `fov_range`, `angle`
- ✅ **1.15** · Serializer: mismos campos
- ✅ **1.16** · Export YAML button en top bar

---

## ✅ Etapa 2 — Edicion Avanzada

> Completada 2026-02-18. Multi-selección completa + YAML avanzado con validación.

- ✅ **2.1** · Store `multiSubSelection[]` con 7 métodos
- ✅ **2.2** · `hitVerticesInRect()` y `hitWallsInRect()` en `hit-test.js`
- ✅ **2.3** · Box-select marquee (Konva.Rect punteado azul)
- ✅ **2.4** · Ctrl+Click toggle, Shift+Click agregar, click normal reemplaza
- ✅ **2.5** · Vertices dorado (#f59e0b), muros cyan (#06b6d4)
- ✅ **2.6** · Mover múltiples vertices con delta compartido
- ✅ **2.7** · Mover múltiples muros (ambos endpoints, dedup con Set)
- ✅ **2.8** · `deleteMultiSubSelection()` con `pushHistory()` atómico
- ✅ **2.9** · Properties panel multi-selección (conteo + Delete/Clear)
- ✅ **2.10** · Shortcuts: Ctrl+A (select all), Ctrl+D (deselect), Escape, Delete
- ✅ **2.11** · Undo atómico via `pushHistory()` antes de operaciones batch
- ✅ **2.12** · `@codemirror/lint` con validación inline
- ✅ **2.13** · Import con preview (confirm dialog con summary + warnings)
- ✅ **2.14** · Drag & drop YAML al canvas (overlay + preview)
- ✅ **2.15** · Validación estricta: room.id único, min 3 vertices, entity_id format, room reference
- ✅ **2.16** · Validación tiempo real integrada en linter (delay 600ms)

---

## Etapa 3 — Multi-Pisos + Preview de Tarjeta

> Features estructurales grandes que expanden las capacidades del editor.
> Multi-pisos depende de YAML mejorado (Etapa 1-2). Preview depende de config estable.

### Multi-Pisos: constantes y store

- [ ] **3.1** · Constantes de piso — `FLOOR_HEIGHT` (300cm default), `FLOOR_SLAB_THICKNESS` (20cm). (`src/constants.js`, `editor/constants.js`)

- [ ] **3.2** · Store: estado de pisos — `ui.currentFloorIndex`, `levels` y `floors[]` en initial state. Metodos: `setCurrentFloor(index)`, `addFloor()`, `removeFloor(index)`, `duplicateFloor(index)`. (`editor/state/editor-store.js`)

- [ ] **3.3** · YAML parser multi-piso — Parsear `levels` y `floors[]`. Si `levels > 1`, cada floor tiene rooms/doors/windows/entities propios. Si 1 piso, normalizar flat. (`editor/utils/yaml-parser.js`)

- [ ] **3.4** · YAML serializer multi-piso — Si `levels > 1`, serializar con `floors[]`. Si 1 piso, flat para compatibilidad. (`editor/utils/yaml-serializer.js`)

### Multi-Pisos: editor UI

- [ ] **3.5** · Toolbar: selector de pisos — Dropdown/tabs para cambiar piso. Botones agregar/eliminar/duplicar. Nombre del piso activo. (`editor/components/editor-toolbar.js`)

- [ ] **3.6** · Canvas: filtrado por piso — Renderizar solo rooms/doors/windows/entities del piso activo. Actualizar todas las layers. (`editor/components/editor-canvas.js`, `editor/canvas/layers/*.js`)

- [ ] **3.7** · Tools: operaciones por piso — Herramientas operan sobre piso activo. Nuevos rooms al floor actual. Hit-test solo contra piso activo. (`editor/tools/*.js`)

- [ ] **3.8** · Properties panel: info de piso — Mostrar piso del elemento. Opcion mover room a otro piso. (`editor/components/properties-panel.js`)

- [ ] **3.9** · Propiedades por piso — Cada floor puede tener `name`, `elevation` (override), `height` (muros). (`src/utils/configResolver.js`)

- [ ] **3.10** · Migracion single→multi — Al agregar segundo piso, migrar automaticamente rooms existentes al primer floor.

### Multi-Pisos: vista 3D

- [ ] **3.11** · Apilado vertical — Cada piso a `y = floorIndex * FLOOR_HEIGHT`. Actualizar meshes de piso, muros, techo. (`src/components/floorplan-view-3d.js`)

- [ ] **3.12** · Renderizar todos los pisos — Opcion de ver pisos apilados. Pisos inactivos con opacidad reducida o wireframe. Camara vertical. (`src/components/floorplan-view-3d.js`)

### Preview de Tarjeta: infraestructura

- [ ] **3.13** · Importar card en el editor — Resolver build: import directo, script externo, o unificar. Evaluar impacto en bundle. (`vite.config.js`, `editor/editor-app.js`)

- [ ] **3.14** · Mock data para preview — Modulo `editor/utils/mock-hass.js` con estados basicos (lights, sensors, covers). Re-exportar o extender `src/mockData.js`.

### Preview de Tarjeta: UI y sync

- [ ] **3.15** · Panel de preview — Tercer tab "Preview" en sidebar o panel split-view. Contiene `<floorplan-card>` embebido. (`editor/components/preview-panel.js`)

- [ ] **3.16** · Sync config → card — Escuchar store changes, `card.setConfig(resolvedConfig)` con debounce ~200ms. (`editor/components/preview-panel.js`)

- [ ] **3.17** · Toggle 2D/3D en preview — Mini-toggle independiente del canvas del editor. (`editor/components/preview-panel.js`)

- [ ] **3.18** · Mock entity states editables — Toggle lights, cambiar temperatura, ver reacciones de la card. Lista de entities con toggles/sliders. (`editor/components/preview-panel.js`)

---

## Etapa 4 — Pulido, Tests y Extras (Core ✅, 5 extras pendientes)

> Calidad, refactoring estructural, cobertura de tests, y nice-to-haves.

### ✅ Completados

- ✅ **4.1-4.7** · Refactoring (movido a E0), Tests (422 pasando), YAML extras

### Extras pendientes

- [ ] **4.8** · Import parcial (merge) — Agregar rooms/entities del YAML importado a los existentes en lugar de reemplazar.
- [ ] **4.9** · Indicador de estado sync YAML — Icono verde/amarillo/rojo en tab YAML.
- [ ] **4.10** · Calibracion de escala — Trazar linea sobre medida conocida para calcular factor de escala.
- [ ] **4.11** · Multiples imagenes por piso — Cada piso con su propia imagen de fondo.
- [ ] **4.12** · Click-to-select bidireccional — Click en preview selecciona en editor y viceversa.

---

## Issues Resueltos (referencia)

**Card:**
- ~~C-1~~ `resolveRoomCenter()` llamado multiples veces — memoizado, pre-build Map
- ~~C-2~~ Busquedas O(n²) con `.find()` — pre-build `roomMap` y `entitiesByRoom`
- ~~C-4~~ SVG gradient IDs colisionaban entre instancias — prefijo unico `_uid`
- ~~C-5~~ `floorplan-view-3d.js` 1675 líneas — modularizado en 4 módulos `src/scene/`
- ~~C-6~~ Duplicación lógica 2D/3D — extraído a `src/utils/floorplanLogic.js`
- ~~C-7~~ Parametros `min`/`max` no usados en LUTs — interpolacion real implementada
- ~~C-8~~ Strings hardcodeados en español — movidos a constante `STRINGS` en `constants.js`
- ~~C-9~~ `shouldUpdate()` selectivo en 3D — implementado, entities manejadas en `updated()`
- ~~C-10~~ Three.js ~600KB siempre cargado — lazy-load con `import()` dinámico
- ~~C-11~~ Disposal incompleto en `rebuildScene()` — CanvasTextures, camera groups y EdgesGeometry dispuestos
- ~~C-12~~ No hay error boundaries — try/catch en `initScene()` con fallback a 2D
- ~~C-13~~ Tests ausentes — 206 tests en 5 módulos

**Editor:**
- ~~E-1~~ `mousePos` a 60fps re-renderizaba todo — separado en evento `mousepos`
- ~~E-4~~ Delete duplicado en 3 lugares — centralizado en `store.deleteSelection()`
- ~~E-5~~ door-tool y window-tool 90% identicos — extraido `WallPlacementTool`
- ~~E-6~~ Entity picker fuera del shadow DOM — viewport coords con bounds checking
- ~~E-7~~ Store sin validacion — `validKeys` check en `setConfig()`
- ~~E-8~~ Tests ausentes — 216 tests en 7 módulos
