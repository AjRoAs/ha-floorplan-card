# editor/state/ — Estado Reactivo del Editor

## OVERVIEW
Store reactivo basado en `EventTarget` + stack de undo/redo. Sin dependencias externas de state management.

## MÓDULOS

| Archivo | Propósito | Tests |
|---------|-----------|-------|
| `editor-store.js` | Store singleton: config + UI state, métodos de mutación, eventos | — |
| `history.js` | Undo/redo stack (máx 30 estados), serialización | 44 tests |

## PATRÓN DE USO

```javascript
import { store } from './editor-store.js';

// Leer
const { config, ui } = store.getState();

// Mutar (dispara 'change' event)
store.setConfig({ title: 'Mi Casa' });
store.updateFloor(index, { name: 'Piso 1' });
store.setUI({ activeTool: 'room' });

// Suscribir
store.addEventListener('change', () => { /* re-render */ });
```

## MÉTODOS CLAVE DEL STORE

- `setConfig(updates)` — merge parcial en `state.config`, registra en history
- `setUI(updates)` — merge parcial en `state.ui`, NO registra en history
- `updateFloor(index, updates)` — actualiza piso específico
- `addFloor()` / `removeFloor(index)` / `duplicateFloor(index)` — gestión multi-piso
- `getCurrentFloorData()` — retorna `{ rooms, doors, windows, entities }` del piso activo
- `undo()` / `redo()` — delega a `history.js`

## CONVENCIONES

- `config` se serializa a YAML — solo datos persistibles
- `ui` NO se serializa — estado efímero de la sesión (excepto auto-save que persiste algunos campos)
- Toda mutación de `config` pasa por `setConfig()` para registrar en history
- `history.js` guarda snapshots de `config` completo (no diffs)

## ANTI-PATTERNS

- **NO** mutar `store.state` directamente — usar métodos del store
- **NO** guardar referencias a objetos del state — siempre `store.getState()` fresco
- **NO** registrar en history cambios de UI (zoom, pan, selección) — solo cambios de `config`
