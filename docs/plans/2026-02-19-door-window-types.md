# Door & Window Subtypes Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add 6 door types and 9 window types with architectural 2D symbols, 3D geometry, and full editor support.

**Architecture:** A `door_type` / `window_type` string field flows through configResolver (defaults) -> yaml-parser/serializer (persistence) -> 2D/3D/Konva renderers (visuals) -> properties-panel (UI). Each renderer uses a switch on type to dispatch to a type-specific drawing function. Default values (`single`/`standard`) preserve backward compatibility.

**Tech Stack:** SVG (2D card), Three.js (3D card), Konva.js (editor canvas), Lit (editor UI), Vitest (tests).

---

## Type Catalog

### Door Types (`door_type`)

| Key | Label ES | Label EN | Visual 2D |
|-----|----------|----------|-----------|
| `single` | Estándar | Standard | Hoja + arco 90° (existing) |
| `double` | Doble | Double | Dos hojas (w/2 cada una) + dos arcos espejados |
| `swing-both` | Vaivén | Swing Both | Hoja + arco a cada lado (interior punteado) |
| `folding` | Plegable | Folding | Zigzag 4 segmentos tipo acordeón |
| `sliding` | Corredera | Sliding | Dos rectángulos superpuestos + flecha |
| `custom` | Personalizada | Custom | Rectángulo con diagonal |

### Window Types (`window_type`)

| Key | Label ES | Label EN | Visual 2D |
|-----|----------|----------|-----------|
| `standard` | Estándar | Standard | Marco + línea de vidrio (existing) |
| `sliding` | Corredera | Sliding | Dos paneles + flechas opuestas |
| `picture` | Ventanal | Picture | Marco grueso, vidrio limpio sin divisiones |
| `picture-double` | Ventanal Doble | Double Picture | Dos paneles fijos + montante central |
| `picture-triple` | Ventanal Triple | Triple Picture | Tres paneles + dos montantes |
| `french` | Puertaventana | French | Ventana alta (y=0) + arcos en base |
| `full-wall` | Muro Completo | Full Wall | Llena el segmento de muro (w ignorado) |
| `casement` | Abatible | Casement | Marco + arco pequeño de apertura |
| `custom` | Personalizada | Custom | Rectángulo con diagonal |

---

## Task 1: Constants & Type Enums

**Files:**
- Modify: `src/constants.js`

Add after the existing DIMENSIONS block:

```javascript
export const DOOR_TYPES = ['single', 'double', 'swing-both', 'folding', 'sliding', 'custom'];
export const WINDOW_TYPES = ['standard', 'sliding', 'picture', 'picture-double', 'picture-triple', 'french', 'full-wall', 'casement', 'custom'];
```

No new dimension constants needed — types reuse existing `DOOR_WIDTH`, `DOOR_HEIGHT`, `WINDOW_HEIGHT`, `WINDOW_ELEVATION` from DIMENSIONS. The `french` type overrides `y` to 0 and `h` to `DOOR_HEIGHT` in configResolver.

---

## Task 2: i18n Strings

**Files:**
- Modify: `src/i18n/en.js`
- Modify: `src/i18n/es.js`

Add keys for labels and tooltips. Convention: `door.type.<key>` and `window.type.<key>`.

**en.js additions:**
```javascript
// Door types
'door.type.single': 'Standard',
'door.type.double': 'Double',
'door.type.swing-both': 'Swing Both',
'door.type.folding': 'Folding',
'door.type.sliding': 'Sliding',
'door.type.custom': 'Custom',
// Window types
'window.type.standard': 'Standard',
'window.type.sliding': 'Sliding',
'window.type.picture': 'Picture',
'window.type.picture-double': 'Double Picture',
'window.type.picture-triple': 'Triple Picture',
'window.type.french': 'French Door',
'window.type.full-wall': 'Full Wall',
'window.type.casement': 'Casement',
'window.type.custom': 'Custom',
// Property labels
'editor.props.doorType': 'Type',
'editor.props.windowType': 'Type',
```

**es.js additions:**
```javascript
// Door types
'door.type.single': 'Estándar',
'door.type.double': 'Doble',
'door.type.swing-both': 'Vaivén',
'door.type.folding': 'Plegable',
'door.type.sliding': 'Corredera',
'door.type.custom': 'Personalizada',
// Window types
'window.type.standard': 'Estándar',
'window.type.sliding': 'Corredera',
'window.type.picture': 'Ventanal',
'window.type.picture-double': 'Ventanal Doble',
'window.type.picture-triple': 'Ventanal Triple',
'window.type.french': 'Puertaventana',
'window.type.full-wall': 'Muro Completo',
'window.type.casement': 'Abatible',
'window.type.custom': 'Personalizada',
// Property labels
'editor.props.doorType': 'Tipo',
'editor.props.windowType': 'Tipo',
```

---

## Task 3: Config Resolver

**Files:**
- Modify: `src/utils/configResolver.js`

**Step 1:** In the door resolution (currently doors are passed through), add default `door_type`:

```javascript
// Inside the floor/config resolution where doors are assigned:
doors: (f.doors ?? []).map(d => ({
  ...d,
  door_type: d.door_type ?? 'single',
  w: d.w ?? DIMENSIONS.DOOR_WIDTH,
  h: d.h ?? DIMENSIONS.DOOR_HEIGHT,
  swing: d.swing ?? 'in',
})),
```

**Step 2:** In `resolveWindows`, add default `window_type` and handle french/full-wall overrides:

```javascript
// Add to window resolution:
window_type: w.window_type ?? 'standard',
// After existing defaults, add type-specific overrides:
// french windows go to floor level
...(w.window_type === 'french' ? { y: 0, h: w.h ?? DIMENSIONS.DOOR_HEIGHT } : {}),
```

Note: `full-wall` width calculation requires wall segment data which is not available at resolve time. It stays as a visual hint — the user sets `w` to match the wall manually, or the editor calculates it.

**Step 3:** Add test cases in `src/utils/configResolver.test.js`:
- Door with no `door_type` -> defaults to `single`
- Door with `door_type: 'double'` -> preserved
- Window with no `window_type` -> defaults to `standard`
- Window with `window_type: 'french'` -> `y` defaults to 0, `h` defaults to DOOR_HEIGHT
- Existing tests still pass unchanged

---

## Task 4: YAML Parser + Serializer + Tests

**Files:**
- Modify: `editor/utils/yaml-parser.js`
- Modify: `editor/utils/yaml-serializer.js`
- Modify: `editor/utils/yaml-parser.test.js`
- Modify: `editor/utils/yaml-serializer.test.js`

### Parser

In `parseDoors` / door parsing logic, include `door_type`:
```javascript
door_type: d.door_type ?? 'single',
```

In `parseWindows` / window parsing logic, include `window_type`:
```javascript
window_type: w.window_type ?? 'standard',
```

### Serializer

In `serializeDoors`, add `door_type` (omit if `single` to keep YAML clean):
```javascript
...(d.door_type && d.door_type !== 'single' ? { door_type: d.door_type } : {}),
```

In `serializeWindows`, add `window_type` (omit if `standard`):
```javascript
...(w.window_type && w.window_type !== 'standard' ? { window_type: w.window_type } : {}),
```

### Tests

**yaml-parser.test.js** — add 4 tests:
- Door without `door_type` -> `single`
- Door with `door_type: 'double'` -> `double`
- Window without `window_type` -> `standard`
- Window with `window_type: 'french'` -> `french`

**yaml-serializer.test.js** — add 4 tests:
- Door `single` -> omitted from YAML
- Door `double` -> `door_type: double` in YAML
- Window `standard` -> omitted from YAML
- Window `sliding` -> `window_type: sliding` in YAML

Run: `pnpm test` — all tests pass.

---

## Task 5: 2D Rendering — Doors (SVG)

**Files:**
- Modify: `src/components/floorplan-view-2d.js` (lines ~381-421)

Replace the current monolithic door rendering with a dispatcher:

```javascript
_renderDoor2D(door, isOpen) {
  const type = door.door_type ?? 'single';
  switch (type) {
    case 'double':    return this._renderDoorDouble(door, isOpen);
    case 'swing-both': return this._renderDoorSwingBoth(door, isOpen);
    case 'folding':   return this._renderDoorFolding(door);
    case 'sliding':   return this._renderDoorSliding(door);
    case 'custom':    return this._renderDoorCustom(door);
    default:          return this._renderDoorSingle(door, isOpen);  // existing code
  }
}
```

### Drawing specs per type:

**`_renderDoorSingle`** — Extract existing code (leaf rect + arc). No changes.

**`_renderDoorDouble`** — Two mirrored `single` halves:
- Left leaf: rect at x=0, arc from 0 sweeping outward, radius = w/2
- Right leaf: rect at x=w, arc from w sweeping outward, radius = w/2
- Both respond to `isOpen` (open = rotated 90°)

**`_renderDoorSwingBoth`** — Single leaf with two arcs:
- Solid arc on `swing` side (same as single)
- Dashed arc on opposite side (stroke-dasharray="4 3")

**`_renderDoorFolding`** — Zigzag accordion:
- 4 segments forming a zigzag from (0,0) to (w,0)
- When open: compressed zigzag near hinge side
- When closed: straight line (just the leaf rect)

**`_renderDoorSliding`** — Parallel slide:
- Fixed frame rect (full width, subtle)
- Sliding panel rect (half width, offset based on isOpen)
- Small arrow triangle indicating direction

**`_renderDoorCustom`** — Simple rectangle with X:
- Rect outline (dashed stroke)
- Diagonal line corner to corner

---

## Task 6: 2D Rendering — Windows (SVG)

**Files:**
- Modify: `src/components/floorplan-view-2d.js` (lines ~359-376)

Same dispatcher pattern:

```javascript
_renderWindow2D(win) {
  const type = win.window_type ?? 'standard';
  switch (type) {
    case 'sliding':        return this._renderWindowSliding(win);
    case 'picture':        return this._renderWindowPicture(win);
    case 'picture-double': return this._renderWindowPictureDouble(win);
    case 'picture-triple': return this._renderWindowPictureTriple(win);
    case 'french':         return this._renderWindowFrench(win);
    case 'full-wall':      return this._renderWindowFullWall(win);
    case 'casement':       return this._renderWindowCasement(win);
    case 'custom':         return this._renderWindowCustom(win);
    default:               return this._renderWindowStandard(win);  // existing
  }
}
```

### Drawing specs per type:

**`_renderWindowStandard`** — Extract existing code. Sill + two frame rects + glass line.

**`_renderWindowSliding`** — Two panels:
- Left panel rect (w/2, full height, filled light blue)
- Right panel rect (w/2, full height, filled light blue)
- Two arrows (← →) centered on each panel

**`_renderWindowPicture`** — Single thick-framed pane:
- Outer rect (thick stroke ~3px)
- Inner fill (light blue, no divisions)

**`_renderWindowPictureDouble`** — Two panels + central mullion:
- Same as picture but with vertical line at w/2

**`_renderWindowPictureTriple`** — Three panels + two mullions:
- Vertical lines at w/3 and 2w/3

**`_renderWindowFrench`** — Door-window hybrid:
- Top: standard window frame
- Bottom: two small swing arcs (like double door, but smaller)
- Full height from y=0

**`_renderWindowFullWall`** — Same as standard but visually extends:
- Uses full wall segment width
- Thinner frame (1px) to emphasize glass

**`_renderWindowCasement`** — Hinged:
- Window frame (same as standard)
- Small arc (~30°) at hinge side showing opening direction
- Triangle indicator

**`_renderWindowCustom`** — Rectangle + diagonal:
- Dashed rect outline
- Diagonal line

---

## Task 7: 3D Rendering — Doors (Three.js)

**Files:**
- Modify: `src/scene/SceneBuilder.js` (lines ~460-523)

Same dispatcher pattern. Key 3D differences:

**`single`** — Existing pivot/rotation code. No changes.

**`double`** — Two pivot groups:
- Left pivot at x=0, right pivot at x=w
- Each leaf = w/2 width
- Both rotate on open (mirrored Y rotation)

**`swing-both`** — Same as single but:
- Open angle can be positive or negative depending on push direction
- Visual: same leaf mesh, no geometry difference from single

**`folding`** — Multiple thin panels:
- 4 panels, each w/4 wide
- Connected with hinges (just adjacent placement)
- When open: panels stack near hinge edge

**`sliding`** — No pivot:
- Fixed frame (doorFrame group)
- Sliding panel moves along X (position.x offset) instead of rotating
- No wall cutout difference

**`custom`** — Simple box:
- BoxGeometry(w, h, DOOR_DEPTH) with basic material
- No animation/pivot

---

## Task 8: 3D Rendering — Windows (Three.js)

**Files:**
- Modify: `src/scene/SceneBuilder.js` (lines ~398-456)

**`standard`** — Existing code. No changes.

**`sliding`** — Two glass panes side by side:
- Each pane = w/2
- Thin frame between them (mullion)

**`picture`** — Single large glass pane:
- No internal frame divisions
- Thicker outer frame (frameThick * 1.5)

**`picture-double`** — Two panes + central mullion:
- Central vertical frame piece

**`picture-triple`** — Three panes + two mullions:
- Two vertical frame pieces at w/3 and 2w/3

**`french`** — Tall window with door-like frame:
- y=0, h=DOOR_HEIGHT
- Bottom rail thicker (like a door threshold)
- Optional: two panes (like double door)

**`full-wall`** — Same as standard, scaled to wall:
- Uses provided w (editor should set it to wall length)
- Minimal frame

**`casement`** — Standard window with offset pane:
- Glass pane slightly rotated (~15°) outward when conceptual
- Or just same as standard (3D difference minimal)

**`custom`** — Plain BoxGeometry with glass material, no frame.

---

## Task 9: Editor Door Layer (Konva)

**Files:**
- Modify: `editor/canvas/layers/door-layer.js`

Currently draws: `Konva.Rect` (frame) + `Konva.Arc` (swing).

Add type dispatch. Each type adds shapes to the door's Konva.Group:

- **single**: existing Rect + Arc
- **double**: two Rects + two Arcs (mirrored)
- **swing-both**: Rect + two Arcs (second one dashed via `dash: [4, 3]`)
- **folding**: Konva.Line zigzag (points: [0,0, w/4,-8, w/2,0, 3w/4,-8, w,0])
- **sliding**: two overlapping Rects + Konva.Arrow
- **custom**: Rect + Konva.Line diagonal

---

## Task 10: Editor Window Layer (Konva)

**Files:**
- Modify: `editor/canvas/layers/window-layer.js`

Currently draws: `Konva.Rect` (semi-transparent).

Add type dispatch:

- **standard**: existing Rect
- **sliding**: two half-width Rects + two small Arrow shapes
- **picture**: Rect with thicker stroke, filled light blue
- **picture-double**: Rect + vertical Konva.Line at center
- **picture-triple**: Rect + two vertical Lines
- **french**: taller Rect + two small Arcs at bottom
- **full-wall**: wider Rect (thin stroke)
- **casement**: Rect + small Arc
- **custom**: dashed Rect + diagonal Line

---

## Task 11: Properties Panel — Type Selectors

**Files:**
- Modify: `editor/components/properties-panel.js`

### Door properties section (~line 428):

Add `<select>` for `door_type` as FIRST field in the door form:

```javascript
<label>${t('editor.props.doorType')}</label>
<select .value="${door.door_type ?? 'single'}"
        @change="${e => this._updateDoor('door_type', e.target.value)}">
  ${DOOR_TYPES.map(type => html`
    <option value="${type}">${t(`door.type.${type}`)}</option>
  `)}
</select>
```

Import `DOOR_TYPES` from `src/constants.js`.

### Window properties section (~line 456):

Same pattern with `WINDOW_TYPES`:

```javascript
<label>${t('editor.props.windowType')}</label>
<select .value="${win.window_type ?? 'standard'}"
        @change="${e => this._updateWindow('window_type', e.target.value)}">
  ${WINDOW_TYPES.map(type => html`
    <option value="${type}">${t(`window.type.${type}`)}</option>
  `)}
</select>
```

Import `WINDOW_TYPES` from `src/constants.js`.

---

## Task 12: Documentation

**Files:**
- Modify: `docs/CONFIG_FORMAT.md`

Add `door_type` and `window_type` to the schema documentation with all valid values and descriptions.

---

## Execution Order

Tasks 1-4 are foundation (data model). Tasks 5-8 are card rendering. Tasks 9-11 are editor. Task 12 is docs.

Recommended batch execution:
- **Batch A** (data layer): Tasks 1, 2, 3, 4 — sequential, commit after batch
- **Batch B** (card rendering): Tasks 5, 6, 7, 8 — 5+6 parallel, 7+8 parallel, commit after batch
- **Batch C** (editor): Tasks 9, 10, 11 — 9+10 parallel then 11, commit after batch
- **Batch D** (docs): Task 12 — commit

Total: ~12 tasks, 4 commits.
