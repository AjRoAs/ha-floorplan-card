# src/scene/ — Motor 3D (Three.js)

## OVERVIEW
Módulos Three.js extraídos de `floorplan-view-3d.js`. Cada módulo tiene responsabilidad única. Se cargan lazy via `import()` dinámico desde `main.js`.

## MÓDULOS

| Archivo | Responsabilidad |
|---------|----------------|
| `SceneBuilder.js` | Geometrías: rooms (suelos+muros), doors, windows, entities, multi-floor stacking |
| `LightingManager.js` | Sol, ambient, hemi, entity lights (bulb/spot/strip), temas claro/oscuro |
| `WallManager.js` | Transparencia de muros por obstrucción de cámara |
| `CameraManager.js` | Centering automático, órbita elíptica, transiciones suaves, compás |

## CONVENCIONES

- Todas las dimensiones en **centímetros** (1 unidad = 1 cm) — igual que el config YAML
- Rotaciones: grados en config → radianes en Three.js (`deg * Math.PI / 180`)
- Multi-floor: cada piso se apila por `floor.elevation` en el eje Y
- `SceneBuilder` recibe `allFloors[]` para stacking; `floorConfig` para el piso activo

## WHERE TO LOOK

| Task | Lugar |
|------|-------|
| Agregar geometría nueva (nuevo tipo de entidad) | `SceneBuilder.js` |
| Cambiar iluminación / tema | `LightingManager.js` |
| Ajustar transparencia de muros | `WallManager.js` |
| Cambiar comportamiento de cámara / compás | `CameraManager.js` |
| Constantes 3D (intensidades, tamaños) | `src/constants.js` → `DIMENSIONS.ENTITIES_3D`, `LIGHTS_3D`, `MODEL_3D` |

## INVARIANTE DUALIDAD

Cualquier elemento visual nuevo en 3D **debe tener su equivalente en 2D**:
- `SceneBuilder.js` agrega geometría → `src/components/floorplan-view-2d.js` agrega SVG equivalente
- Nuevo tipo de entidad → también `editor/canvas/layers/entity-layer.js` + `editor/components/properties-panel.js`

## ANTI-PATTERNS

- **NO** importar Three.js en `src/main.js` directamente — solo via lazy-load
- **NO** hardcodear intensidades de luz o tamaños — usar `DIMENSIONS.LIGHTS_3D.*` y `DIMENSIONS.ENTITIES_3D.*`
- **NO** lógica de negocio aquí — geometría pura; lógica va en `src/utils/`
