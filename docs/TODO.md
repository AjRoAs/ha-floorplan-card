# TODO - ha-floorplan-card

Archivo centralizado de tareas pendientes del proyecto.

> Ultima actualizacion: 2026-02-18

---

## Resumen

| Etapa | Foco | Estado |
|-------|------|--------|
| **0** | Deuda tecnica y estabilidad | ✅ Completada (6 refactors) |
| **1** | Imagen de fondo + YAML core | ✅ Completada (16 tareas) |
| **2** | Edicion avanzada | ✅ Completada (16 tareas) |
| **3** | Multi-pisos + Preview | ✅ Completada (18 tareas) |
| **4** | Pulido y extras | 5 extras pendientes |
| | **Total** | **5 pendientes** / 67 completados |

---

## Etapa 4 — Extras pendientes

- [ ] **4.8** · Import parcial (merge) — Agregar rooms/entities del YAML importado a los existentes en lugar de reemplazar.
- [ ] **4.9** · Indicador de estado sync YAML — Icono verde/amarillo/rojo en tab YAML.
- [ ] **4.10** · Calibracion de escala — Trazar linea sobre medida conocida para calcular factor de escala.
- [ ] **4.11** · Multiples imagenes por piso — Cada piso con su propia imagen de fondo.
- [ ] **4.12** · Click-to-select bidireccional — Click en preview selecciona en editor y viceversa.

---

## Etapas completadas (referencia)

### Etapa 0 — Deuda Tecnica (2026-02-17)
- Modularizar `floorplan-view-3d.js` → 4 modulos `src/scene/` (1675→744 lineas, -56%)
- Extraer logica compartida 2D/3D → `src/utils/floorplanLogic.js`
- Lazy-load Three.js via `import()` dinamico
- Properties panel `shouldUpdate()`, layer dirty flags, wall obstructions optimization

### Etapa 1 — Imagen de Fondo + YAML Core (2026-02-18)
- Background image: store, layer Konva, import, opacity, lock/resize, IndexedDB
- CodeMirror 6 YAML editor: syntax highlighting, bidirectional sync, debounce
- Parser/serializer: `walls`, `center`, `height`, `icon`, `name_override`, `rot`, `length`, `fov_range`

### Etapa 2 — Edicion Avanzada (2026-02-18)
- Multi-seleccion: box-select marquee, Ctrl/Shift modifiers, visual feedback
- Operaciones batch: mover multiples, eliminar atomico, undo atomico
- YAML avanzado: `@codemirror/lint`, import con preview, drag&drop, validacion estricta

### Etapa 3 — Multi-Pisos + Preview (2026-02-18)
- **Core**: Constantes de piso, store con working-set pattern, YAML parser/serializer multi-floor
- **Editor UI**: Selector de pisos, properties panel con floor info, mover rooms entre pisos
- **Vista 3D**: Stacking vertical con elevation, ceiling slabs, toggle "Show All Floors"
- **Preview**: Card embebido, mock-hass adaptativo, entity toggles/sliders, sync debounce 200ms

### Tests
- **422 tests** pasando (206 card + 216 editor)
- Vitest 4.0.18 con jsdom

### Issues resueltos (20/20)
- Rendimiento: memoizacion, Maps O(1), dirty flags, wall obstruction tracking
- Arquitectura: modularizacion 3D, logica compartida, lazy-loading
- Codigo: delete centralizado, WallPlacementTool base, validacion store
- Tests: cobertura completa de utilidades
