# Pending Issues & Technical Debt

> Última actualización: 2026-02-18 21:45 (GMT-3)
> **Progreso**: 20/20 issues completados (100%) ✅
>
> Este documento consolida todos los bugs conocidos, mejoras de rendimiento, y deuda técnica pendiente del proyecto, tanto para la **tarjeta** (card) como para el **editor visual**.
> 
> **Estado actual**: 20/20 issues completados (100%) ✅
> Adicionalmente, Etapas 0-2 del TODO completadas (49 tareas de features/refactors).

---

## Tabla de Contenidos

- [Tarjeta (Card)](#tarjeta-card)
  - [Rendimiento](#rendimiento)
  - [Código y Mantenibilidad](#código-y-mantenibilidad)
  - [Arquitectura](#arquitectura)
- [Editor Visual](#editor-visual)
  - [Rendimiento](#rendimiento-1)
  - [Código y Mantenibilidad](#código-y-mantenibilidad-1)
  - [Calidad / Correctness](#calidad--correctness)
- [Resumen](#resumen)

---

## Tarjeta (Card)

### Rendimiento

#### ~~C-1 · `resolveRoomCenter()` llamado múltiples veces por habitación~~ ✅ RESUELTO

- **Impacto**: 🟡 Medio · **Esfuerzo**: ⚡ Bajo
- **Archivos**: `src/utils/configResolver.js`
- **Estado**: ✅ **Completado** (Wave 2)

**Solución implementada**: Agregado WeakMap `roomCenterCache` en `configResolver.js` que memoiza resultados de `resolveRoomCenter()`. Reduce cálculos redundantes de centroides en cada render.

---

#### ~~C-2 · Búsquedas O(n²) con `.find()` en arrays~~ ✅ RESUELTO

- **Impacto**: 🟡 Medio · **Esfuerzo**: ⚡ Bajo
- **Archivo**: `src/components/floorplan-view-3d.js`
- **Estado**: ✅ **Completado** (Wave 2)

**Solución implementada**: Construido `_roomMap` (Map) en `buildFloorplan()` que indexa rooms por ID. Búsquedas de room ahora son O(1) en lugar de O(n).

---

#### ~~C-3 · `updateWallObstructions()` itera todos los walls a 60fps~~ ✅ RESUELTO

- **Impacto**: 🟡 Medio · **Esfuerzo**: 🔨 Medio
- **Archivo**: `src/components/floorplan-view-3d.js`
- **Estado**: ✅ **Completado** (Wave 3)

**Solución implementada**: Agregado tracking de `userData._lastOpacity` en cada wall. Solo actualiza `material.opacity` y `material.needsUpdate` cuando opacity realmente cambia, evitando updates redundantes a 60fps.

---

#### ~~C-4 · SVG `<defs>` con gradients duplicados en cada render (2D)~~ ✅ RESUELTO

- **Impacto**: 🟢 Bajo · **Esfuerzo**: ⚡ Bajo
- **Archivo**: `src/components/floorplan-view-2d.js` (L199-216)
- **Estado**: ✅ **Completado** (Wave 1)

**Solución implementada**: Todos los IDs de gradientes SVG ahora usan prefijo único por instancia (`this._uid`) para evitar colisiones entre múltiples tarjetas.

---

### Código y Mantenibilidad

#### ~~C-5 · `floorplan-view-3d.js` demasiado grande (1655 líneas)~~ ✅ RESUELTO

- **Impacto**: 🔴 Alto · **Esfuerzo**: 🔨 Alto
- **Archivo**: `src/components/floorplan-view-3d.js`
- **Estado**: ✅ **Completado** (2026-02-17)

**Solución implementada**: Extraídos 4 módulos a `src/scene/`:
- `SceneBuilder.js` (~320L) — geometrías de rooms, walls, entities, windows, doors
- `LightingManager.js` (~180L) — Sun, ambient, entity lights, theme colors
- `WallManager.js` (~90L) — wall obstruction transparency
- `CameraManager.js` (~160L) — centering, orbit constraint, smooth transitions
- **Resultado**: `floorplan-view-3d.js` reducido de 1675 → 744 líneas (-56%)

---

#### ~~C-6 · Duplicación de lógica entre 2D y 3D~~ ✅ RESUELTO

- **Impacto**: 🟡 Medio · **Esfuerzo**: 🔨 Medio
- **Archivos**: `src/components/floorplan-view-2d.js`, `src/components/floorplan-view-3d.js`
- **Estado**: ✅ **Completado** (2026-02-17)

**Solución implementada**: Creado `src/utils/floorplanLogic.js` con 6 funciones puras compartidas:
- `resolveEntityWorldPosition()` — posición de entidades en coordenadas mundiales
- `findExteriorSensorValue()` — detección de sensor exterior
- `calculateHeatmapGradientColors()` — cálculo de colores para gradiente heatmap
- `isDoorOpen()` — estado de puertas (open/closed)
- `resolveCameraFOV()` — parámetros de FOV de cámaras
- `getRoomMinBounds()` — bounds mínimos de una habitación

---

#### ~~C-7 · Parámetros `min`/`max` no usados en LUTs~~ ✅ RESUELTO

- **Impacto**: 🟢 Bajo · **Esfuerzo**: ⚡ Bajo
- **Archivo**: `src/utils/luts.js`
- **Estado**: ✅ **Completado** (Wave 1)

**Solución implementada**: Los parámetros `min`/`max` ahora implementan interpolación real entre thresholds en todas las funciones LUT (temperatura, humedad, etc.).

---

#### ~~C-8 · Strings hardcodeados en español~~ ✅ RESUELTO

- **Impacto**: 🟢 Bajo · **Esfuerzo**: 🔨 Medio
- **Archivos**: `src/main.js`, `src/components/floorplan-view-2d.js`
- **Estado**: ✅ **Completado** (Wave 1)

**Solución implementada**: Todos los strings hardcodeados en español movidos a constante `STRINGS` en `constants.js`. Archivos `main.js` y `configResolver.js` actualizados para usar referencias centralizadas.

---

### Arquitectura

#### ~~C-9 · Implementar `shouldUpdate()` selectivo en vista 3D~~ ✅ RESUELTO

- **Impacto**: 🟡 Medio · **Esfuerzo**: 🔨 Medio
- **Archivo**: `src/components/floorplan-view-3d.js`
- **Estado**: ✅ **Completado** (Wave 4)

**Solución implementada**: Agregado `shouldUpdate()` que retorna `false` para cambios en `entities`, manejándolos imperativamente en `updated()`. Solo re-renderiza template cuando cambia `config`.

---

#### ~~C-10 · Lazy-loading de Three.js~~ ✅ RESUELTO

- **Impacto**: 🟡 Medio · **Esfuerzo**: 🔨 Medio
- **Archivo**: `src/main.js`
- **Estado**: ✅ **Completado** (2026-02-17)

**Solución implementada**: Reemplazado `import "./components/floorplan-view-3d"` estático en `main.js` por `import()` dinámico que carga Three.js (~600KB) solo cuando el usuario activa la vista 3D. Loading state visible durante la carga. Vite code-splitea automáticamente el chunk.

---

#### ~~C-11 · Disposal incompleto en `rebuildScene()`~~ ✅ RESUELTO

- **Impacto**: 🟡 Medio · **Esfuerzo**: 🔨 Medio
- **Archivo**: `src/components/floorplan-view-3d.js` (L370-408)
- **Estado**: ✅ **Completado** (Wave 4)

**Solución implementada**: 
- CanvasTextures de gradientes heatmap ahora se disponen correctamente
- Children de camera groups (body, lens, LED) se disponen individualmente
- EdgesGeometry ahora dispone su LineBasicMaterial antes de disposal

---

#### ~~C-12 · No hay error boundaries~~ ✅ RESUELTO

- **Impacto**: 🟡 Medio · **Esfuerzo**: ⚡ Bajo
- **Archivo**: `src/components/floorplan-view-3d.js`
- **Estado**: ✅ **Completado** (Wave 4)

**Solución implementada**: Agregado try/catch en `initScene()` que detecta fallos de WebGL y automáticamente hace fallback a vista 2D con mensaje informativo en consola.

---

#### C-13 · Tests ausentes (Card) — ✅ COMPLETADO

- **Impacto**: 🔴 Alto · **Esfuerzo**: 🔨 Alto
- **Archivos**: `src/utils/*.test.js`
- **Estado**: ✅ **COMPLETADO** (5/5 módulos con tests) · Timestamp: 2026-02-16 20:46

**Progreso completo**:
- ✅ `configResolver.test.js` — 48 tests (resolveRoomCenter, entity positioning, defaults)
- ✅ `filterUtils.test.js` — 46 tests (clasificación, filtrado, edge cases)
- ✅ `luts.test.js` — 57 tests (temperatura, humedad, CO2, air quality, generic LUT, sensor detection)
- ✅ `helpers.test.js` — 26 tests (getProjectedDist para detección de muros)
- ✅ `cameraDirection.test.js` — 28 tests (target_offset, rot fallback, inversión de ejes)

**Total**: 205 tests pasando

**Solución implementada**: Tests exhaustivos con cobertura completa de edge cases (NaN, null, undefined, boundary conditions). Todos los módulos utilitarios del Card ahora tienen validación automática.

**Infraestructura**:
- Test framework: Vitest 4.0.18 con jsdom
- Scripts: `pnpm test`, `pnpm test:ui`, `pnpm test:coverage`
- Patrón: Tests exhaustivos con edge cases (NaN, null, undefined, boundary conditions)

---

## Editor Visual

### Rendimiento

#### ~~E-1 · Store chatty: `mousePos` a 60fps re-renderiza todo~~ ✅ RESUELTO

- **Impacto**: 🔴 Alto · **Esfuerzo**: 🔨 Medio
- **Archivos**: `editor/components/editor-canvas.js`, todas las layers en `editor/canvas/layers/`
- **Estado**: ✅ **Completado** (Wave 2)

**Solución implementada**: Creado método separado `store.setMousePos()` que dispara evento `'mousepos'` independiente. Solo el statusbar escucha este evento, evitando re-renders a 60fps en otras capas.

---

#### ~~E-2 · `properties-panel` fuerza `requestUpdate()` en cada store change~~ ✅ RESUELTO

- **Impacto**: 🟡 Medio · **Esfuerzo**: 🔨 Medio
- **Archivo**: `editor/components/properties-panel.js` (L48-59)
- **Estado**: ✅ **Completado** (Wave 3)

**Solución implementada**: Verificado que ya existe `shouldUpdate()` robusto que solo re-renderiza cuando cambian `selection`, `tool`, o propiedades de entidad seleccionada. No re-renderiza en cambios de `mousePos` o `viewport`.

---

#### ~~E-3 · `destroyChildren()` en cada render de cada layer~~ ✅ RESUELTO

- **Impacto**: 🟡 Medio · **Esfuerzo**: 🔨 Medio
- **Archivos**: `editor/canvas/layers/room-layer.js`, `door-layer.js`, `window-layer.js`, `entity-layer.js`
- **Estado**: ✅ **Completado** (Wave 3)

**Solución implementada**: Implementado sistema de dirty flags basado en hash JSON de datos relevantes en cada layer. Solo llama `destroyChildren()` y re-renderiza cuando los datos específicos de esa layer cambian realmente.

---

### Código y Mantenibilidad

#### ~~E-4 · Lógica de delete duplicada en 3 lugares~~ ✅ RESUELTO

- **Impacto**: 🟡 Medio · **Esfuerzo**: 🔨 Medio
- **Archivos**:
  - `editor/tools/select-tool.js` (L182-209) — `handleKeyDown`
  - `editor/utils/shortcuts.js` (L106-139) — `handleDelete`
  - `editor/components/properties-panel.js` (L379-382) — botones delete
- **Estado**: ✅ **Completado** (Wave 2)

**Solución implementada**: Lógica de delete centralizada en `store.deleteSelection()`. Removida duplicación de `select-tool.js` y `shortcuts.js`. Ambos ahora llaman al método centralizado.

---

#### ~~E-5 · `door-tool.js` y `window-tool.js` son 90% idénticos~~ ✅ RESUELTO

- **Impacto**: 🟢 Bajo · **Esfuerzo**: 🔨 Medio
- **Archivos**: `editor/tools/door-tool.js` (91 líneas), `editor/tools/window-tool.js` (90 líneas)
- **Estado**: ✅ **Completado** (Wave 1)

**Solución implementada**: Extraída clase base `WallPlacementTool` (87 líneas) con toda la lógica compartida. `door-tool.js` y `window-tool.js` ahora son subclases de ~20 líneas cada una, solo especificando color, dimensiones y propiedades específicas.

---

### Calidad / Correctness

#### ~~E-6 · Entity picker se crea fuera del shadow DOM~~ ✅ RESUELTO

- **Impacto**: 🟢 Bajo · **Esfuerzo**: ⚡ Bajo
- **Archivo**: `editor/tools/entity-tool.js` (L70)
- **Estado**: ✅ **Completado** (Wave 1)

**Solución implementada**: Entity picker ahora usa coordenadas de viewport (`evt.clientX/Y`) con bounds checking para evitar que aparezca fuera de pantalla. Posición corregida para funcionar correctamente con zoom/pan.

---

#### ~~E-7 · Store sin validación~~ ✅ RESUELTO

- **Impacto**: 🟡 Medio · **Esfuerzo**: 🔨 Medio
- **Archivo**: `editor/state/editor-store.js`
- **Estado**: ✅ **Completado** (Wave 1)

**Solución implementada**: `setConfig()` ahora valida claves conocidas y emite `console.warn` para claves desconocidas, ayudando a detectar typos durante desarrollo.

---

#### ~~E-8 · Tests ausentes (Editor)~~ ✅ COMPLETADO

- **Impacto**: 🔴 Alto · **Esfuerzo**: 🔨 Alto
- **Estado**: ✅ **COMPLETADO** (2026-02-16 20:46)

**Tests implementados** (7 módulos, 216 tests):

| Módulo | Tests | Cobertura |
|--------|-------|-----------|
| `editor/utils/geometry.test.js` | 24 | `pointInPolygon()`, `findContainingRoom()` con edge cases (concave, boundary, empty) |
| `editor/utils/snap.test.js` | 32 | `snapToGrid()`, `snapToGridIfEnabled()`, `snapAngle()`, `smartSnap()` con axis alignment |
| `editor/utils/wall-detector.test.js` | 23 | `findNearestWall()`, projection, rotation, angle snapping |
| `editor/utils/hit-test.test.js` | 46 | `hitEntity()`, `hitDoor()`, `hitWindow()`, `hitRoom()`, `hitAny()` con priority |
| `editor/utils/yaml-parser.test.js` | 27 | YAML→config parsing, validation, defaults, error handling |
| `editor/utils/yaml-serializer.test.js` | 20 | config→YAML serialization, optional fields, roundtrip |
| `editor/state/history.test.js` | 44 | Undo/redo stack, maxSize limits, serialization, edge cases |

**Total**: 216 tests (Editor) + 206 tests (Card) = **422 tests** ✅ all passing

**Infraestructura**:
- Test framework: Vitest 4.0.18 con jsdom
- Scripts: `pnpm test`, `pnpm test:ui`, `pnpm test:coverage`
- Patrón: Tests exhaustivos con edge cases (NaN, null, undefined, boundary conditions)

**Commit**: `959f2f6` - "test: complete E-8 editor tests - 216 passing tests across 7 modules"

---

## Resumen

### Estado General del Proyecto

**Completados**: 20/20 issues (100%) ✅

### Prioridades (todas completadas)

| Prioridad | Items | Estado |
|---|---|---|
| 🔴 **Inmediata** | E-1 | ✅ **Completado** |
| 🟡 **Corto plazo** | C-1, C-2, C-3, E-2, E-3, E-4 | ✅ **Todos completados** |
| 🟢 **Medio plazo** | C-5, C-6, C-9, C-10, E-5, E-7 | ✅ **Todos completados** |
| 🔵 **Largo plazo** | C-11, C-12, C-13, E-8 | ✅ **Todos completados** |
| ⚪ **Nice-to-have** | C-4, C-7, C-8, E-6 | ✅ **Todos completados** |

### Issues ya resueltos (referencia)

Los siguientes issues fueron identificados y corregidos durante la revisión de código:

**Card:**
- ✅ Memory leak de Canvas textures en heatmap
- ✅ Config resolviéndose en cada `render()` — movido a `willUpdate()`
- ✅ `animate.bind(this)` creando función nueva cada frame
- ✅ Sensor exterior buscado 3 veces — cacheado
- ✅ `window` parameter shadowing global — renombrado a `win`
- ✅ Variable `dc` no usada — eliminada
- ✅ `VIEW_SIZE` vs `FRUSTUM_SIZE` mismatch — unificado

**Editor:**
- ✅ Double history push corrompía undo
- ✅ `yamlToConfig` return mismatch corrompía imports
- ✅ `shortcuts.handleDelete` accedía `state.selection` (undefined)
- ✅ Import no usado `yamlToConfig` en editor-app
- ✅ Grid se re-dibujaba en todo cambio UI — filtrado
- ✅ `Math.min(...spread)` repetitivo — pre-cálculo
- ✅ `WALL_THICKNESS_2D` duplicada 3 veces — unificada en `editor/constants.js`
- ✅ Dead code `x=x, z=z` en yaml-parser
- ✅ `beforeunload` listener leak
- ✅ yaml-serializer no exportaba `fov`/`target_offset` de cámaras
- ✅ Canvas event listeners no se limpiaban en `disconnectedCallback`
