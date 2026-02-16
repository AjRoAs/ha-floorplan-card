# Pending Issues & Technical Debt

> Última actualización: 2026-02-16
>
> Este documento consolida todos los bugs conocidos, mejoras de rendimiento, y deuda técnica pendiente del proyecto, tanto para la **tarjeta** (card) como para el **editor visual**.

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

#### C-1 · `resolveRoomCenter()` llamado múltiples veces por habitación

- **Impacto**: 🟡 Medio · **Esfuerzo**: ⚡ Bajo
- **Archivos**: `src/components/floorplan-view-2d.js`, `src/components/floorplan-view-3d.js`

En 2D y 3D, `resolveRoomCenter(room)` se llama en `render()` y en `buildFloorplan()` para cada room. Ya se llama en `resolveRooms()` durante `resolveConfig()`. Los rooms deberían llegar ya resueltos si se memoiza el config.

---

#### C-2 · Búsquedas O(n²) con `.find()` en arrays

- **Impacto**: 🟡 Medio · **Esfuerzo**: ⚡ Bajo
- **Archivos**: `src/components/floorplan-view-3d.js`, `src/components/floorplan-view-2d.js`

Múltiples `.find()` anidados en loops de rooms/entities:

```js
this.config.entities.find(e => e.room === room.id && ...)
this.config.rooms.find(r => r.id === ent.room)
this.meshes.find(m => m.userData?.id === room.id && m.userData?.type === 'floor')
```

**Solución**: Pre-construir `Map` al resolver config:

```js
this._entitiesByRoom = new Map();
this._roomsById = new Map(cfg.rooms.map(r => [r.id, r]));
```

---

#### C-3 · `updateWallObstructions()` itera todos los walls a 60fps

- **Impacto**: 🟡 Medio · **Esfuerzo**: 🔨 Medio
- **Archivo**: `src/components/floorplan-view-3d.js`

Se ejecuta en cada frame cuando la cámara se mueve. Optimizaciones posibles:
- Incrementar threshold de movimiento de `0.1` a `1.0` (unidades = cm)
- Usar `wall.material.userData.lastOpacity` para evitar `needsUpdate = true` redundante
- Considerar batching con flag `_wallsDirty`

---

#### C-4 · SVG `<defs>` con gradients duplicados en cada render (2D)

- **Impacto**: 🟢 Bajo · **Esfuerzo**: ⚡ Bajo
- **Archivo**: `src/components/floorplan-view-2d.js` (L199-216)

Cada render recrea `<radialGradient>` SVG. Lit maneja esto con diffing, pero los IDs de gradiente podrían colisionar si hay múltiples instancias del card.

**Solución**: Usar un prefijo único por instancia o un ID hash.

---

### Código y Mantenibilidad

#### C-5 · `floorplan-view-3d.js` demasiado grande (1655 líneas)

- **Impacto**: 🔴 Alto · **Esfuerzo**: 🔨 Alto
- **Archivo**: `src/components/floorplan-view-3d.js`

Concentra scene setup, building, lighting, interactions, animations y state management. Propuesta de extracción:

| Módulo nuevo | Responsabilidad | Líneas aprox. |
|---|---|---|
| `scene/SceneBuilder.js` | `buildFloorplan()`, geometrías | ~400 |
| `scene/LightingManager.js` | Sun, ambient, luces de entidades | ~200 |
| `scene/WallManager.js` | `updateWallObstructions()`, visibilidad | ~100 |
| `scene/CameraManager.js` | `centerCamera()`, transiciones suaves | ~200 |

---

#### C-6 · Duplicación de lógica entre 2D y 3D

- **Impacto**: 🟡 Medio · **Esfuerzo**: 🔨 Medio
- **Archivos**: `src/components/floorplan-view-2d.js`, `src/components/floorplan-view-3d.js`

Lógica repetida:
- Resolución de posición de entidad (min bounds + offset)
- Detección de sensor exterior
- Cálculo de color heatmap
- Estado de puertas (open/closed)
- FOV de cámaras

**Solución**: Extraer a un módulo `floorplanLogic.js` compartido.

---

#### C-7 · Parámetros `min`/`max` no usados en LUTs

- **Impacto**: 🟢 Bajo · **Esfuerzo**: ⚡ Bajo
- **Archivo**: `src/utils/luts.js`

`lutTemperature(val, min = 10, max = 40)` recibe `min`/`max` pero usa thresholds hardcodeados internamente. Confuso para la API.

**Solución**: Eliminar los parámetros no usados, o implementar interpolación real entre min/max.

---

#### C-8 · Strings hardcodeados en español

- **Impacto**: 🟢 Bajo · **Esfuerzo**: 🔨 Medio
- **Archivos**: `src/main.js`, `src/components/floorplan-view-2d.js`

Textos como `"Dispositivos"`, `"Heatmap"`, `"Planta Baja"` están hardcodeados. Considerar usar `this.hass.localize()` o mover a un archivo de constantes.

---

### Arquitectura

#### C-9 · Implementar `shouldUpdate()` selectivo en vista 3D

- **Impacto**: 🟡 Medio · **Esfuerzo**: 🔨 Medio
- **Archivo**: `src/components/floorplan-view-3d.js`

La vista 3D no necesita re-render del template en cada cambio de `entities`. Solo necesita actualizar luces/puertas imperativamente.

```js
shouldUpdate(changed) {
  if (changed.has('config')) return true;
  return false; // entity updates handled in updated()
}
```

---

#### C-10 · Lazy-loading de Three.js

- **Impacto**: 🟡 Medio · **Esfuerzo**: 🔨 Medio
- **Archivo**: `src/components/floorplan-view-3d.js`

Three.js es ~600KB minificado. Para usuarios que solo usan la vista 2D, es peso muerto. Usar `import()` dinámico.

---

#### C-11 · Disposal incompleto en `rebuildScene()`

- **Impacto**: 🟡 Medio · **Esfuerzo**: 🔨 Medio
- **Archivo**: `src/components/floorplan-view-3d.js` (L370-408)

- Las `CanvasTexture` de los gradients del heatmap no se disponen
- Los children de camera groups (body, lens, LED) no se disponen individualmente
- Las `EdgesGeometry` no disponen su `LineBasicMaterial`

---

#### C-12 · No hay error boundaries

- **Impacto**: 🟡 Medio · **Esfuerzo**: ⚡ Bajo
- **Archivo**: `src/components/floorplan-view-3d.js`

Si Three.js falla (e.g., WebGL no disponible), todo el card se rompe sin feedback. Agregar try/catch en `initScene()` con fallback a 2D.

---

#### C-13 · Tests ausentes (Card)

- **Impacto**: 🔴 Alto · **Esfuerzo**: 🔨 Alto
- **Archivos**: todos los `src/utils/`

Funciones puras candidatas:
- `configResolver.js` — resolución de config, centros de rooms
- `filterUtils.js` — clasificación y filtrado
- `luts.js` — lookups de color
- `helpers.js` — proyección geométrica
- `cameraDirection.js` — dirección de cámaras

---

## Editor Visual

### Rendimiento

#### E-1 · Store chatty: `mousePos` a 60fps re-renderiza todo

- **Impacto**: 🔴 Alto · **Esfuerzo**: 🔨 Medio
- **Archivos**: `editor/components/editor-canvas.js`, todas las layers en `editor/canvas/layers/`

Cada `mousemove` llama `store.setUI({mousePos})`, disparando `change` event. Todas las layers escuchan `change` con `type === 'ui'` y hacen full re-render (destroy + recreate de todos los shapes Konva). Solo el statusbar necesita `mousePos`.

> En un floorplan con 10+ rooms, esto ejecuta cientos de `new Konva.Shape()` + `destroy()` **60 veces por segundo** mientras se mueve el mouse.

**Solución propuesta**: Crear método separado `store.setMousePos()` que dispare un tipo de evento diferente (e.g. `'mousepos'`) para que solo el statusbar lo escuche.

---

#### E-2 · `properties-panel` fuerza `requestUpdate()` en cada store change

- **Impacto**: 🟡 Medio · **Esfuerzo**: 🔨 Medio
- **Archivo**: `editor/components/properties-panel.js` (L58)

```js
this.requestUpdate(); // Force re-render (Lit may miss changes to nested objects)
```

Combinado con E-1, re-renderiza el panel completo ~60 veces/segundo durante mousemove. El problema raíz es que el store muta objetos en lugar de crear nuevos.

**Solución**: Asegurar inmutabilidad en `setConfig()` o implementar `shouldUpdate()` que compare campos relevantes.

---

#### E-3 · `destroyChildren()` en cada render de cada layer

- **Impacto**: 🟡 Medio · **Esfuerzo**: 🔨 Medio
- **Archivos**: todas las layers en `editor/canvas/layers/`

Todas las layers ejecutan `this.group.destroyChildren()` seguido de crear todos los shapes de nuevo. Para N rooms con M puertas/ventanas/entidades: `O(N+M)` destrucción + `O(N+M)` creación por render.

**Solución**: Dirty flag por layer, o patrón diff/update que reutilice shapes existentes.

---

### Código y Mantenibilidad

#### E-4 · Lógica de delete duplicada en 3 lugares

- **Impacto**: 🟡 Medio · **Esfuerzo**: 🔨 Medio
- **Archivos**:
  - `editor/tools/select-tool.js` (L182-209) — `handleKeyDown`
  - `editor/utils/shortcuts.js` (L106-139) — `handleDelete`
  - `editor/components/properties-panel.js` (L379-382) — botones delete

`select-tool` y `shortcuts` **compiten por el mismo evento keydown** (ambos escuchan Delete/Backspace a nivel `document`). El ganador depende del orden de registro.

**Solución**: Centralizar en `store.deleteSelection()` y remover la lógica de delete de select-tool.

---

#### E-5 · `door-tool.js` y `window-tool.js` son 90% idénticos

- **Impacto**: 🟢 Bajo · **Esfuerzo**: 🔨 Medio
- **Archivos**: `editor/tools/door-tool.js` (91 líneas), `editor/tools/window-tool.js` (90 líneas)

Solo difieren en: color highlight (`yellow` vs `cyan`), dimensiones default, propiedad `swing`, y key del store.

**Solución**: Extraer clase base `WallPlacementTool` parametrizada por tipo.

---

### Calidad / Correctness

#### E-6 · Entity picker se crea fuera del shadow DOM

- **Impacto**: 🟢 Bajo · **Esfuerzo**: ⚡ Bajo
- **Archivo**: `editor/tools/entity-tool.js` (L70)

```js
document.body.appendChild(picker); // Outside shadow root
```

- La posición usa coordenadas del stage (`pos.x/y`), no del viewport — el menú puede aparecer fuera de pantalla con zoom/pan
- Si el usuario cambia de tool sin seleccionar tipo, el picker no siempre se limpia

**Solución**: Usar coordenadas de viewport (`e.evt.clientX/Y`) y crear dentro del shadow DOM.

---

#### E-7 · Store sin validación

- **Impacto**: 🟡 Medio · **Esfuerzo**: 🔨 Medio
- **Archivo**: `editor/state/editor-store.js`

`setConfig()` acepta cualquier objeto sin validar. Un typo como `store.setConfig({ romms: [] })` pasa silenciosamente.

**Solución**: Validar claves válidas en `setConfig()`, al menos en modo desarrollo.

---

#### E-8 · Tests ausentes (Editor)

- **Impacto**: 🔴 Alto · **Esfuerzo**: 🔨 Alto

Funciones puras ideales para testing:

| Util | Funciones |
|---|---|
| `editor/utils/geometry.js` | `pointInPolygon()`, `findContainingRoom()` |
| `editor/utils/snap.js` | `snapToGrid()`, `smartSnap()` |
| `editor/utils/wall-detector.js` | `findNearestWall()` |
| `editor/utils/hit-test.js` | `hitAny()`, `hitRoom()`, `hitDoor()`, `hitWindow()` |
| `editor/utils/yaml-parser.js` + `yaml-serializer.js` | Roundtrip config → YAML → config |
| `editor/state/history.js` | Undo/redo stack |

---

## Resumen

### Prioridades recomendadas

| Prioridad | Items | Descripción |
|---|---|---|
| 🔴 **Inmediata** | E-1 | mousePos a 60fps re-renderiza todo — el bottleneck de rendimiento más visible |
| 🟡 **Corto plazo** | C-1, C-2, C-3, E-2, E-3, E-4 | Optimizaciones que mejoran la experiencia sin refactoring profundo |
| 🟢 **Medio plazo** | C-5, C-6, C-9, C-10, E-5, E-7 | Refactorings estructurales que mejoran mantenibilidad |
| 🔵 **Largo plazo** | C-11, C-12, C-13, E-8 | Disposal, error boundaries, tests |
| ⚪ **Nice-to-have** | C-4, C-7, C-8, E-6 | Polishing, internacionalización |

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
