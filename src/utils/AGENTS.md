# src/utils/ — Lógica Pura de la Tarjeta

## OVERVIEW
Utilidades puras (sin DOM, sin Three.js, sin Lit) compartidas entre vistas 2D y 3D. Todas tienen tests co-localizados.

## MÓDULOS

| Archivo | Propósito | Tests |
|---------|-----------|-------|
| `configResolver.js` | Normaliza config YAML → `floors[]` con defaults calculados | 48 tests |
| `floorplanLogic.js` | Geometría pura compartida 2D/3D (centroides, proyecciones) | — |
| `filterUtils.js` | Clasificación y filtrado de entidades por tipo/dominio | 46 tests |
| `luts.js` | LUTs de color: temperatura, humedad, CO2, air quality | 57 tests |
| `helpers.js` | Proyección geométrica para detección de muros | 26 tests |
| `cameraDirection.js` | Dirección de cámaras con `target_offset` y `rot` | 28 tests |
| `icons.js` | Iconos SVG inline por dominio HA |  — |

## CONVENCIONES

- Funciones puras exportadas — sin efectos secundarios, sin imports de DOM
- Tests co-localizados: `foo.js` → `foo.test.js` (vitest los descubre automáticamente)
- `configResolver.js` es la **fuente de verdad** del schema — si cambia aquí, actualizar `editor/utils/yaml-parser.js` y `yaml-serializer.js`

## configResolver — Flujo Crítico

```
config (YAML raw)
  → resolveConfig()          # normaliza a floors[], calcula centroides
  → getFloorConfig(idx)      # extrae piso activo
  → floorplan-view-2d/3d     # recibe config ya resuelta
```

**Defaults aplicados automáticamente:**
- Room centers: centroide del polígono si no se especifica `center`
- Entity positions: `DIMENSIONS.ENTITY_POSITION_DEFAULTS[type]` si no hay `x`/`z`
- Window dimensions: `width_percent` → cm usando longitud del muro detectado
- Floor elevation: `i * FLOOR_DEFAULTS.FLOOR_HEIGHT` si no se especifica

## ANTI-PATTERNS

- **NO** importar Three.js, Konva, Lit aquí — lógica pura únicamente
- **NO** agregar lógica de renderizado — va en `components/` o `scene/`
- **NO** duplicar lógica geométrica que ya existe en `floorplanLogic.js`
- **NO** omitir tests al agregar funciones a estos módulos
