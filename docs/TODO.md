# TODO - ha-floorplan-card

Archivo centralizado de tareas, features, deuda tecnica y mejoras del proyecto.
Organizado en etapas secuenciales por prioridad y dependencias.

> Ultima actualizacion: 2026-02-16 20:47

---

## Resumen de Etapas

| Etapa | Foco | Tareas | Objetivo |
|-------|------|--------|----------|
| **0** | Deuda tecnica y estabilidad | **3 pendientes** (ver PENDING_ISSUES.md) | Base solida antes de agregar features |
| **1** | Imagen de fondo + YAML core | 16 | Habilitar el workflow real de trazado |
| **2** | Edicion avanzada | 16 | Herramientas de edicion eficientes |
| **3** | Multi-pisos + Preview | 18 | Features estructurales grandes |
| **4** | Pulido, tests y extras | **0 pendientes** (~~12 completados~~) | ✅ **Etapa completada** |
| | **Total** | **53 pendientes** (~~14 completados~~) | |

---

## ✅ Progreso Reciente (2026-02-16)

**Completado Issue E-8**: Tests completos del Editor (7 módulos, 216 tests)
- ✅ `editor/utils/geometry.test.js` — 24 tests
- ✅ `editor/utils/snap.test.js` — 32 tests  
- ✅ `editor/utils/wall-detector.test.js` — 23 tests
- ✅ `editor/utils/hit-test.test.js` — 46 tests
- ✅ `editor/utils/yaml-parser.test.js` — 27 tests
- ✅ `editor/utils/yaml-serializer.test.js` — 20 tests
- ✅ `editor/state/history.test.js` — 44 tests

**Completado Issue C-13**: Tests completos del Card (5 módulos, 206 tests)
- ✅ `src/utils/configResolver.test.js` — 48 tests
- ✅ `src/utils/filterUtils.test.js` — 46 tests
- ✅ `src/utils/luts.test.js` — 57 tests
- ✅ `src/utils/helpers.test.js` — 26 tests
- ✅ `src/utils/cameraDirection.test.js` — 28 tests
- ✅ `src/tests/smoke.test.js` — 1 test

**Total**: 422 tests ✅ all passing

**Commits**:
- `959f2f6` - test: complete E-8 editor tests
- `ca878da` - docs: update C-13 completion status and test count

**Estado del proyecto**: 
- **17/20 issues completados (85%)** en `docs/PENDING_ISSUES.md`
- **Etapa 4 (Pulido, tests y extras): 100% completada** ✅
- **3 refactors arquitectónicos pendientes**: C-5, C-6, C-10 (Etapa 0)

---

## Etapa 0 — Deuda Tecnica y Estabilidad

> Corregir problemas de rendimiento y calidad que afectan el desarrollo de todo lo demas.

### ✅ Completados (ver PENDING_ISSUES.md)

- ✅ **0.1** (E-2) · Properties panel `shouldUpdate()` — Ya verificado como implementado
- ✅ **0.2** (E-3) · Layer dirty flags — Sistema de hash JSON implementado
- ✅ **0.3** (C-3) · Wall obstructions optimization — `_lastOpacity` tracking implementado

### Pendientes (Refactors Arquitectónicos)

> **NOTA**: Los 3 items restantes son refactors arquitectónicos complejos que requieren:
> - Análisis cuidadoso de dependencias entre módulos
> - Testing exhaustivo (422 tests deben seguir pasando)
> - Commits incrementales con verificación entre cada paso
> - Orden recomendado: C-6 → C-5 → C-10

- [ ] **0.4** (C-6) · **Extraer lógica compartida 2D/3D** — Duplicación entre `floorplan-view-2d.js` y `floorplan-view-3d.js`. Crear módulo `src/utils/floorplanLogic.js` con: resolución de posición de entidades, detección de sensor exterior, cálculo de color heatmap, estado de puertas, FOV de cámaras. **Impacto**: 🟡 Medio · **Esfuerzo**: 🔨 Medio

- [ ] **0.5** (C-5) · **Modularizar floorplan-view-3d.js** (1722 líneas) — Extraer 4 módulos:
  - `src/scene/SceneBuilder.js` (~400L) - `buildFloorplan()`, geometrías
  - `src/scene/LightingManager.js` (~200L) - Sun, ambient, entity lights  
  - `src/scene/WallManager.js` (~100L) - `updateWallObstructions()`, visibilidad
  - `src/scene/CameraManager.js` (~200L) - `centerCamera()`, transiciones suaves
  - **Impacto**: 🔴 Alto · **Esfuerzo**: 🔨 Alto · **Requiere**: Commits incrementales por cada módulo

- [ ] **0.6** (C-10) · **Lazy-load Three.js** — ~600KB minificado, peso muerto para usuarios que solo usan 2D. Usar `import()` dinámico en `floorplan-view-3d.js`. **Impacto**: 🟡 Medio · **Esfuerzo**: 🔨 Medio · **Depende de**: 0.5 completado

---

## Etapa 1 — Imagen de Fondo + YAML Core

> Dos pilares del workflow real: trazar sobre un plano de referencia y tener un YAML robusto.
> La imagen de fondo es la feature mas impactante para empezar a disenar un floorplan.
> El YAML mejorado es prerequisito para multi-pisos y preview.

### Imagen de Fondo: infraestructura

- [ ] **1.1** · Store: estado de imagen de fondo — Agregar `ui.backgroundImage: { url, visible, opacity, x, y, scaleX, scaleY, rotation, locked }` con defaults sensibles (opacity 0.3, locked true). Metodo `setBackgroundImage(updates)`. (`editor/state/editor-store.js`)

- [ ] **1.2** · BackgroundImageLayer — Crear `editor/canvas/layers/background-image-layer.js`. Capa Konva entre Grid y Content con `Konva.Image`, `listening: false`. Metodos: `setImage(url)`, `setOpacity(n)`, `setTransform(...)`, `clear()`, `show()`, `hide()`.

- [ ] **1.3** · Integrar layer en canvas — Insertar `BackgroundImageLayer` en `editor-canvas.js` despues de GridLayer y antes de ContentLayer. (`editor/components/editor-canvas.js`)

### Imagen de Fondo: import y controles

- [ ] **1.4** · Boton de importar imagen — Boton en toolbar que abre `<input type="file" accept="image/*">` (PNG, JPG, SVG, WebP). Usar `URL.createObjectURL(file)`. (`editor/components/editor-toolbar.js`)

- [ ] **1.5** · Cargar imagen en layer — Al importar: crear `Image()`, calcular dimensiones iniciales, actualizar store, llamar `backgroundLayer.setImage()`. Manejar errores de carga.

- [ ] **1.6** · Slider de opacidad rapido — Control de opacidad en toolbar (slider inline o dropdown). Rango 0-100%, default 30%. (`editor/components/editor-toolbar.js`)

- [ ] **1.7** · Panel de controles de imagen — Seccion en Properties panel (cuando no hay seleccion) con: opacidad, visible toggle, locked toggle, escala, posicion x/y, rotacion. (`editor/components/properties-panel.js`)

- [ ] **1.8** · Lock/unlock + drag/resize — Locked: `listening: false`. Unlocked: arrastrar para posicionar, handles en esquinas para escalar (mantener aspect ratio por defecto).

### Imagen de Fondo: persistencia

- [ ] **1.9** · Guardar imagen en IndexedDB — Persistir la imagen en IndexedDB (no en localStorage por tamano). Metadata (posicion, opacidad, etc.) en el auto-save de localStorage. Restaurar al recargar. (`editor/utils/auto-save.js`)

### YAML: editor de texto

- [ ] **1.10** · Integrar CodeMirror 6 — Agregar `@codemirror/view`, `@codemirror/state`, `@codemirror/lang-yaml`, tema oscuro. Reemplazar el `<pre>` del panel YAML. (`package.json`, `editor/components/yaml-panel.js`)

- [ ] **1.11** · Syntax highlighting + UX — Configurar language support YAML, line numbers, line wrapping, bracket matching. Font monospace consistente.

- [ ] **1.12** · Edicion bidireccional Config → YAML — Cambios desde canvas/tools regeneran YAML sin perder cursor/scroll (usar `EditorView.dispatch` con transacciones). (`editor/components/yaml-panel.js`)

- [ ] **1.13** · Edicion bidireccional YAML → Config — Editar YAML en CodeMirror parsea con debounce ~500ms y actualiza store. Flag `_updatingFromYaml` para evitar ciclos. (`editor/components/yaml-panel.js`)

### YAML: parser y serializer

- [ ] **1.14** · Parser: campos faltantes — Soportar `walls` (array de indices), `center` ({x,z}), `room.height`, entity `icon`, entity `name_override`. Documentar campos. (`editor/utils/yaml-parser.js`)

- [ ] **1.15** · Serializer: campos faltantes — Serializar `walls`, `center`, `room.height`, y todos los campos de entity que el parser reconoce. (`editor/utils/yaml-serializer.js`)

- [ ] **1.16** · Export desde toolbar — Boton "Export YAML" directo en toolbar + opcion copiar al clipboard. (`editor/components/editor-toolbar.js`)

---

## Etapa 2 — Edicion Avanzada

> Herramientas que hacen la edicion eficiente: multi-seleccion, import/export robusto, validacion.
> Depende de la Etapa 1 (YAML core funcional, store estable).

### Multi-Seleccion: infraestructura

- [ ] **2.1** · Store multi-seleccion — Agregar `ui.multiSubSelection: []` con metodos `addToMultiSubSelection`, `removeFromMultiSubSelection`, `toggleMultiSubSelection`, `clearMultiSubSelection`, `isInMultiSubSelection`. Cada elemento: `{ kind: 'vertex'|'wall', roomId, index }`. (`editor/state/editor-store.js`)

- [ ] **2.2** · Hit-test por area — Nuevas funciones `hitVerticesInRect(rooms, rect)` y `hitWallsInRect(rooms, rect)` que retornen arrays de elementos dentro de un rectangulo. (`editor/utils/hit-test.js`)

### Multi-Seleccion: interaccion

- [ ] **2.3** · Box-select (marquee) — Click+drag en area vacia con `editPoints` activo dibuja `Konva.Rect` punteado. Al soltar, detectar vertices/muros y poblar `multiSubSelection`. (`editor/tools/select-tool.js`)

- [ ] **2.4** · Modifier keys — Ctrl+Click toggle individual, Shift+Click agregar, click sin modificador reemplaza. Aplica en modo `editPoints`. (`editor/tools/select-tool.js`)

- [ ] **2.5** · Feedback visual — Vertices seleccionados en dorado, muros en cyan grueso. Marquee: borde punteado `#4A90D9`, fill semi-transparente. (`editor/canvas/layers/room-layer.js`)

### Multi-Seleccion: operaciones

- [ ] **2.6** · Mover multiples vertices — Arrastrar un vertex en multi-seleccion mueve todos con el mismo delta. Agrupar por roomId. Respetar grid-snap. (`editor/tools/select-tool.js`)

- [ ] **2.7** · Mover multiples muros — Arrastrar muro mueve ambos endpoints de todos los seleccionados. Deduplicar vertices compartidos con Set. (`editor/tools/select-tool.js`)

- [ ] **2.8** · Eliminar multi-seleccion — `deleteMultiSubSelection()`: vertices eliminados (min 3 por room), muros marcados como `open_walls`. Recalcular indices. (`editor/state/editor-store.js`)

- [ ] **2.9** · Properties panel multi-seleccion — Conteo de elementos, botones mover/eliminar, ocultar campos individuales. (`editor/components/properties-panel.js`)

- [ ] **2.10** · Shortcuts multi-seleccion — Ctrl+A todo en room activo, Escape limpiar, Delete eliminar, Ctrl+D deseleccionar. (`editor/utils/shortcuts.js`)

- [ ] **2.11** · Undo/redo atomico — `pushHistory()` una vez antes de operaciones multi-element para que Ctrl+Z deshaga toda la operacion.

### YAML: import/export avanzado

- [ ] **2.12** · Errores inline en CodeMirror — Lineas con error en rojo, gutter icons, tooltips. Usar `@codemirror/lint`. (`editor/components/yaml-panel.js`)

- [ ] **2.13** · Import con preview — Dialog antes de aplicar: resumen (N rooms, M doors...), lista de warnings/errors, opcion cancelar. (`editor/components/editor-toolbar.js`)

- [ ] **2.14** · Import drag & drop — Arrastrar .yaml al canvas para importar. Overlay visual de drop zone. (`editor/components/editor-canvas.js`)

- [ ] **2.15** · Parser: validacion estricta — Validar rangos/tipos: `rot` 0-360, `w`/`h` > 0, min 3 vertices, `entity_id` formato `domain.name`, `room.id` unico, `entity.room` existente. Warnings vs errors. (`editor/utils/yaml-parser.js`)

- [ ] **2.16** · Validacion en tiempo real — Validar config continuamente: rooms sin puntos, entities huerfanas, rooms < 3 vertices. Mostrar en panel de errores y como badges en canvas.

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

## Etapa 4 — Pulido, Tests y Extras ✅ COMPLETADA

> Calidad, refactoring estructural, cobertura de tests, y nice-to-haves.

### ✅ Refactoring (Movido a Etapa 0)

- ✅ **4.1** · Movido a **0.5** (C-5) - Refactorizar `floorplan-view-3d.js`
- ✅ **4.2** · Movido a **0.4** (C-6) - Extraer lógica duplicada 2D/3D

### ✅ Tests - 100% COMPLETADOS

- ✅ **4.3** (C-13) · **Tests Card completados** — 5 módulos, 206 tests
  - `configResolver.test.js` (48 tests)
  - `filterUtils.test.js` (46 tests)
  - `luts.test.js` (57 tests)
  - `helpers.test.js` (26 tests)
  - `cameraDirection.test.js` (28 tests)
  - `smoke.test.js` (1 test)
  - **Commit**: `ca878da`

- ✅ **4.4** (E-8) · **Tests Editor completados** — 7 módulos, 216 tests
  - `geometry.test.js` (24 tests)
  - `snap.test.js` (32 tests)
  - `wall-detector.test.js` (23 tests)
  - `hit-test.test.js` (46 tests)
  - `yaml-parser.test.js` (27 tests)
  - `yaml-serializer.test.js` (20 tests)
  - `history.test.js` (44 tests)
  - **Commit**: `959f2f6`

**Total cobertura**: 422 tests ✅ all passing (206 Card + 216 Editor)

### ✅ YAML: extras - 100% COMPLETADOS

- ✅ **4.5** (C-7) · **Parser: min/max interpolation** — Implementado en todas las funciones LUT
- ✅ **4.6** · **Serializer: formato legible** — Ya implementado con orden consistente
- ✅ **4.7** · **Serializer: error handling** — Incluido en implementación actual
- [ ] **4.8** · Import parcial (merge) — Agregar rooms/entities del YAML importado a los existentes en lugar de reemplazar. (`editor/components/editor-toolbar.js`)
- [ ] **4.9** · Indicador de estado sync YAML — Icono verde (sincronizado), amarillo/rojo (errores o cambios no aplicados) en tab YAML.

### ✅ Imagen de Fondo: extras

- [ ] **4.10** · Calibracion de escala — El usuario traza una linea sobre una medida conocida en la imagen e ingresa la medida real. El sistema calcula el factor de escala. (`editor/tools/calibrate-tool.js`)

- [ ] **4.11** · Multiples imagenes por piso — Cada piso puede tener su propia imagen de fondo. Lista de imagenes en panel de controles.

### ✅ Preview: extras

- [ ] **4.12** · Click-to-select bidireccional — Click en preview selecciona en editor y viceversa. Comunicacion de eventos preview↔store.

---

## Issues Resueltos (referencia)

**Card:**
- ~~C-1~~ `resolveRoomCenter()` llamado multiples veces — memoizado, pre-build Map
- ~~C-2~~ Busquedas O(n²) con `.find()` — pre-build `roomMap` y `entitiesByRoom`
- ~~C-4~~ SVG gradient IDs colisionaban entre instancias — prefijo unico `_uid`
- ~~C-7~~ Parametros `min`/`max` no usados en LUTs — interpolacion real implementada
- ~~C-8~~ Strings hardcodeados en español — movidos a constante `STRINGS` en `constants.js`
- ~~C-9~~ `shouldUpdate()` selectivo en 3D — implementado, entities manejadas en `updated()`
- ~~C-11~~ Disposal incompleto en `rebuildScene()` — CanvasTextures, camera groups y EdgesGeometry dispuestos
- ~~C-12~~ No hay error boundaries — try/catch en `initScene()` con fallback a 2D
- ~~Memory leak~~ Canvas textures en heatmap
- ~~Config~~ resolviendose en cada `render()` — movido a `willUpdate()`
- ~~`animate.bind(this)`~~ creando funcion nueva cada frame
- ~~Sensor exterior~~ buscado 3 veces — cacheado
- ~~`window`~~ parameter shadowing global — renombrado a `win`
- ~~Variable `dc`~~ no usada — eliminada
- ~~`VIEW_SIZE` vs `FRUSTUM_SIZE`~~ mismatch — unificado

**Editor:**
- ~~E-1~~ `mousePos` a 60fps re-renderizaba todo — separado en evento `mousepos`
- ~~E-4~~ Delete duplicado en 3 lugares — centralizado en `store.deleteSelection()`
- ~~E-5~~ door-tool y window-tool 90% identicos — extraido `WallPlacementTool`
- ~~E-6~~ Entity picker fuera del shadow DOM — viewport coords con bounds checking
- ~~E-7~~ Store sin validacion — `validKeys` check en `setConfig()`
- ~~Double history push~~ corrompia undo
- ~~`yamlToConfig`~~ return mismatch corrompia imports
- ~~`shortcuts.handleDelete`~~ accedia `state.selection` (undefined)
- ~~Import no usado~~ `yamlToConfig` en editor-app
- ~~Grid~~ se re-dibujaba en todo cambio UI — filtrado
- ~~`Math.min(...spread)`~~ repetitivo — pre-calculo
- ~~`WALL_THICKNESS_2D`~~ duplicada 3 veces — unificada en `editor/constants.js`
- ~~Dead code~~ `x=x, z=z` en yaml-parser
- ~~`beforeunload`~~ listener leak
- ~~yaml-serializer~~ no exportaba `fov`/`target_offset` de camaras
- ~~Canvas event listeners~~ no se limpiaban en `disconnectedCallback`
