# Floorplan Editor

Visual editor for designing floor plans and generating YAML configuration for the `ha-floorplan-card` Home Assistant custom card.

## Quick Start

```bash
# Install dependencies
pnpm install

# Start dev server
pnpm run dev

# Open in browser
open http://localhost:5173/editor/
```

## Build

```bash
# Build editor only
pnpm run build:editor
# Output: dist/editor/

# Build card only (no editor deps included)
pnpm run build:card
# Output: dist/floorplan-card.js

# Build both
pnpm run build
```

The card build (`dist/floorplan-card.js`) does **not** include Konva or js-yaml — those are editor-only dependencies bundled separately.

## Features

### Drawing Tools

| Tool | Shortcut | Description |
|------|----------|-------------|
| **Select** | `1` | Click to select rooms/doors/windows/entities. Drag to move rooms. |
| **Room** | `2` | Click to place polygon vertices. Close by clicking the first point (or a prompt appears to name the room). |
| **Door** | `3` | Click near a wall to place a door. Snaps to the nearest wall segment. |
| **Window** | `4` | Click near a wall to place a window. Snaps to the nearest wall segment. |
| **Entity** | `5` | Click inside a room to place an entity. A type picker popup appears (light, sensor, camera, switch). |

### Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `1` – `5` | Switch tool (Select, Room, Door, Window, Entity) |
| `Ctrl+Z` | Undo |
| `Ctrl+Shift+Z` | Redo |
| `Delete` / `Backspace` | Delete selected element |
| `Escape` | Deselect / switch to Select tool |
| `G` | Toggle grid visibility |
| `S` | Toggle snap to grid |

### Canvas Navigation

- **Zoom**: Mouse wheel
- **Pan**: Click and drag on empty space (when Select tool is active)

### Sidebar

- **Properties tab**: Edit selected element's properties (name, color, dimensions, entity IDs, etc.)
- **YAML tab**: Live YAML preview of the current configuration, with **Copy** and **Download** buttons

### Persistence

- **Auto-save**: Configuration is saved to `localStorage` every 5 seconds
- **Undo/Redo**: Up to 30 history states

## Architecture

```
editor/
├── index.html              # Entry point
├── main.js                 # Imports editor-app
├── editor-app.js           # Shell: CSS Grid layout, shortcuts + autosave
├── components/
│   ├── editor-toolbar.js   # Tool buttons + Undo/Redo
│   ├── editor-canvas.js    # Konva Stage, layers, tool wiring, zoom/pan
│   ├── editor-sidebar.js   # Tabs: Properties / YAML
│   ├── editor-statusbar.js # Zoom %, grid size, status
│   ├── properties-panel.js # Contextual property forms
│   └── yaml-panel.js       # YAML preview + Copy/Download
├── state/
│   ├── editor-store.js     # EventTarget reactive store
│   └── history.js          # Undo/redo stack (30 max)
├── canvas/layers/
│   ├── grid-layer.js       # Grid overlay (major/minor lines)
│   ├── room-layer.js       # Room polygons
│   ├── door-layer.js       # Door rectangles + swing arcs
│   ├── window-layer.js     # Window rectangles (semi-transparent)
│   └── entity-layer.js     # Entity circles (color-coded by type)
├── tools/
│   ├── select-tool.js      # Select, move, delete (point-in-polygon)
│   ├── room-tool.js        # Polygon drawing with vertex placement
│   ├── door-tool.js        # Wall-snapping door placement
│   ├── window-tool.js      # Wall-snapping window placement
│   └── entity-tool.js      # Room-aware entity placement + type picker
└── utils/
    ├── snap.js             # Grid snapping utilities
    ├── geometry.js          # pointInPolygon, findContainingRoom
    ├── wall-detector.js     # Wall segment projection + nearest wall
    ├── yaml-serializer.js   # Config → YAML (js-yaml)
    ├── yaml-parser.js       # YAML → Config (validation + parsing)
    ├── auto-save.js         # localStorage auto-save (5s interval)
    └── shortcuts.js         # Keyboard shortcut manager
```

### Tech Stack

- **[Lit](https://lit.dev/)** — Web Components for UI shell
- **[Konva.js](https://konvajs.org/)** — 2D canvas rendering (rooms, doors, windows, entities, grid)
- **[js-yaml](https://github.com/nodeca/js-yaml)** — YAML serialization/parsing

### State Management

The `EditorStore` (in `state/editor-store.js`) is an `EventTarget`-based reactive store with two top-level slices:

```javascript
{
  config: {          // Serialized to YAML
    title: '',
    north_offset: 0,
    rooms: [],       // { id, name, color, points: [[x,z]...] }
    doors: [],       // { x, z, w, h, rot, swing, entities }
    windows: [],     // { x, z, w, h, rot, y, entities }
    entities: []     // { entity_id, room, type, x, z, height_offset }
  },
  ui: {              // Not serialized
    activeTool: 'select',
    selection: null, // { type: 'room'|'door'|'window'|'entity', id|index }
    grid: { size: 10, snap: true, visible: true },
    zoom: 1,
    pan: { x: 0, y: 0 },
    undoCount: 0,
    redoCount: 0
  }
}
```

Components subscribe via `store.addEventListener('change', callback)` and read state with `store.getState()`.

### Coordinate System

- Units are in **centimeters** (matching the card's coordinate system)
- Entity coordinates are **relative to room**: `entity.x = absoluteX - room.minX`
- Rooms use `[x, z]` point arrays (X = horizontal, Z = depth)
- Default grid size: 10cm

## YAML Output

The editor generates `custom:floorplan-card` YAML. Example:

```yaml
type: 'custom:floorplan-card'
title: My Home
north_offset: 0
rooms:
  - id: living
    name: Living Room
    color: '#e2e8f0'
    points:
      - - 0
        - 0
      - - 400
        - 0
      - - 400
        - 300
      - - 0
        - 300
doors:
  - x: 400
    z: 150
    w: 90
    h: 210
    rot: 90
entities:
  - entity_id: light.living_main
    room: living
    type: light
    x: 200
    z: 150
    height_offset: 0.8
```

## V1 Scope Limitations

- No multi-floor support
- No live HA preview
- No background image overlay
- No import UI (yaml-parser exists but no file picker in toolbar)
