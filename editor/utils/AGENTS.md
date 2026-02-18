# editor/utils/ — Utilidades del Editor

## OVERVIEW
Utilidades editor-only. Las que tienen tests son puras (sin DOM/Konva). Las de I/O (auto-save, shortcuts) son stateful.

## MÓDULOS

| Archivo | Propósito | Tests |
|---------|-----------|-------|
| `yaml-parser.js` | YAML string → config object (flat y multi-floor, validación, defaults) | 27 tests |
| `yaml-serializer.js` | Config object → YAML string (aplica `scale_factor`, omite campos vacíos) | 20 tests |
| `geometry.js` | `pointInPolygon`, `findContainingRoom` | 24 tests |
| `snap.js` | `snapToGrid`, `smartSnap` con axis alignment | 32 tests |
| `wall-detector.js` | `findNearestWall`: proyección de punto sobre segmentos de muro | 23 tests |
| `hit-test.js` | Hit detection con priority ordering (entity > door > window > room) | 46 tests |
| `auto-save.js` | localStorage (config+UI) + IndexedDB (imágenes) — intervalo 5s |  — |
| `shortcuts.js` | Keyboard shortcut manager (1-5 tools, Ctrl+Z, G, S, Delete) | — |
| `mock-hass.js` | Mock HA states para preview-panel embebido | — |

## CONVENCIONES

- `yaml-parser.js` y `yaml-serializer.js` son **el contrato entre editor y tarjeta** — deben mantenerse en sync con `src/utils/configResolver.js`
- Tests co-localizados: `foo.js` → `foo.test.js`
- Coordenadas en canvas Konva (píxeles) ≠ coordenadas en config (cm) — `scale_factor` hace la conversión en serializer

## FLUJO YAML BIDIRECCIONAL

```
Canvas (Konva px) ←→ store.config (cm) ←→ YAML string
                  yaml-parser ↑           ↓ yaml-serializer
```

- `yaml-parser.js`: valida schema, aplica defaults, normaliza `entity_id` legacy → `entities[]`
- `yaml-serializer.js`: aplica `scale_factor`, omite campos con valores default, soporta flat y multi-floor

## WHERE TO LOOK

| Task | Archivo |
|------|---------|
| Agregar campo nuevo al schema | `yaml-parser.js` (parse + validate) + `yaml-serializer.js` (serialize) |
| Cambiar lógica de snap | `snap.js` |
| Cambiar prioridad de selección | `hit-test.js` |
| Cambiar detección de muro | `wall-detector.js` |
| Cambiar persistencia | `auto-save.js` |

## ANTI-PATTERNS

- **NO** importar Lit, Three.js, o Konva aquí (excepto `mock-hass.js` que puede referenciar tipos)
- **NO** agregar lógica de renderizado — va en `canvas/layers/`
- **NO** omitir tests en módulos puros nuevos
- **NO** usar `scale_factor` en `yaml-parser.js` — solo en `yaml-serializer.js` (al exportar)
