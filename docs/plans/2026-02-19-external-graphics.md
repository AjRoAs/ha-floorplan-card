# Graphic Symbols Externalization Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Centralize all 2D architectural graphics (doors, windows, entities) into a single definition file (`src/utils/graphics.js`) and create adaptors for both SVG (Lit) and Canvas (Konva) rendering.

**Architecture:** A "Meta-Graphics" schema defines shapes using normalized coordinates (0..1) relative to element dimensions.
- `src/utils/graphics.js`: Exports `DOOR_SYMBOLS`, `WINDOW_SYMBOLS` dictionaries.
- `src/utils/graphics-svg.js`: Adaptor turning schema into `svg` template literals.
- `editor/utils/graphics-konva.js`: Adaptor turning schema into `Konva.Shape` instances.
- Renderers (`floorplan-view-2d.js`, `door-layer.js`, etc.) delegate drawing to these adaptors.

**Tech Stack:** JavaScript (ES Modules), Lit (svg templates), Konva.js.

---

## The Graphics Schema

Shapes are defined relative to:
- `w` (width of opening/element)
- `h` (height/depth/thickness of element)

Coordinates are normalized where useful, or absolute where fixed (like stroke width).

**Primitive Types:**
- `rect`: { x, y, w, h, fill, stroke }
- `arc`: { cx, cy, r, startAngle, endAngle, stroke, dashed }
- `line`: { points: [x1, y1, x2, y2], stroke, dashed }
- `polyline`: { points: [x1, y1, ...], stroke }
- `circle`: { cx, cy, r, fill, stroke }
- `arrow`: { points: [...], stroke, fill }

**Conditionals:**
- `condition: 'isOpen'` (only draw if open)
- `condition: '!isOpen'` (only draw if closed)
- `condition: 'swingOut'`

---

## Task 1: Create Graphics Definition File

**Files:**
- Create: `src/utils/graphics.js`

**Step 1:** Create file with DOOR_SYMBOLS and WINDOW_SYMBOLS.
Define the shapes for all 6 door types and 9 window types using the abstract schema.
Use `DIMENSIONS` constant where fixed sizes are needed (like jambs).

Example structure:
```javascript
export const DOOR_SYMBOLS = {
  single: [
    // Jambs (fixed 5px width)
    { type: 'rect', x: -0.5, y: -0.5, w: 5, h: 1, fixedW: true, fill: 'frame' },
    { type: 'rect', x: 0.5, y: -0.5, w: 5, h: 1, fixedW: true, offsetX: 5, fill: 'frame' },
    // Leaf (closed)
    { type: 'rect', x: -0.5, y: -1, w: 5, h: 1, fixedW: true, fill: 'leaf', condition: '!isOpen' },
    // Arc
    { type: 'arc', cx: -0.5, cy: 0.5, r: 1, start: 270, end: 360, stroke: 'leaf', dashed: true, condition: '!isOpen' }
  ],
  // ... other types
};
```

---

## Task 2: Create SVG Adaptor

**Files:**
- Create: `src/utils/graphics-svg.js`
- Test: `src/utils/graphics-svg.test.js`

**Step 1:** Implement `renderGraphicSvg(type, subtype, params)`
- `params`: { w, h, isOpen, swingOut, colors }
- Iterates symbols, evaluates conditions.
- Returns `svg` template literal (Lit).

**Step 2:** Test with basic shapes to verify output string generation.

---

## Task 3: Create Konva Adaptor

**Files:**
- Create: `editor/utils/graphics-konva.js`
- Test: `editor/utils/graphics-konva.test.js`

**Step 1:** Implement `renderGraphicKonva(type, subtype, group, params)`
- `params`: { w, h, isOpen, swingOut, colors }
- Creates `new Konva.Rect`, `new Konva.Arc`, etc.
- Adds them to the passed `group`.

**Step 2:** Test that it creates correct Konva nodes.

---

## Task 4: Refactor Floorplan View 2D (Doors)

**Files:**
- Modify: `src/components/floorplan-view-2d.js`

**Step 1:** Import `renderGraphicSvg` from `../utils/graphics-svg.js`.
**Step 2:** Replace `_renderDoorSvg` dispatcher with a single call to the adaptor.
**Step 3:** Remove all old `_renderDoor*` methods.

---

## Task 5: Refactor Floorplan View 2D (Windows)

**Files:**
- Modify: `src/components/floorplan-view-2d.js`

**Step 1:** Replace `_renderWindowSvg` dispatcher with call to adaptor.
**Step 2:** Remove all old `_renderWindow*` methods.

---

## Task 6: Refactor Konva Door Layer

**Files:**
- Modify: `editor/canvas/layers/door-layer.js`

**Step 1:** Import `renderGraphicKonva` from `../../utils/graphics-konva.js`.
**Step 2:** Replace manual shape creation in `render()` with adaptor call.
**Step 3:** Pass selection colors via `params.colors`.

---

## Task 7: Refactor Konva Window Layer

**Files:**
- Modify: `editor/canvas/layers/window-layer.js`

**Step 1:** Import `renderGraphicKonva`.
**Step 2:** Replace manual shape creation with adaptor call.

---

## Task 8: Move Entity Icons

**Files:**
- Modify: `src/utils/graphics.js`
- Modify: `src/utils/icons.js`

**Step 1:** Move icon SVG paths from `icons.js` to `graphics.js` (as `ICON_SYMBOLS`).
**Step 2:** Update `icons.js` to just export the helper `getIcon` which reads from `graphics.js`.
**Step 3:** Ensure `floorplan-view-2d.js` still works with this change.

---

## Execution Order

1. **Task 1** (Schema Definition) - The foundation.
2. **Task 2 + 3** (Adaptors) - Can be parallel.
3. **Task 4 + 5** (Card refactor) - Verify 2D view.
4. **Task 6 + 7** (Editor refactor) - Verify Editor.
5. **Task 8** (Icons) - Cleanup.

