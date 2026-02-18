# editor/importers/ — Importadores de planos externos

## OVERVIEW
Módulos que convierten formatos de planos externos al formato interno del editor
(floorplan-only config: `{ rooms, doors, windows, errors }`).

## MÓDULOS

| Archivo | Formato | Deps | Tests |
|---------|---------|------|-------|
| `sh3d-importer.js` | Sweet Home 3D (`.sh3d`) | jszip | 12 tests |
| `dxf-importer.js` | AutoCAD DXF (`.dxf`) | dxf-parser | 10 tests |
| `svg-importer.js` | SVG (`.svg`) | DOMParser nativo | 14 tests |
| `importer-registry.js` | Dispatcher por extensión | todos los anteriores | — |

## CONTRATO DE CADA IMPORTADOR

Cada importador devuelve:

```javascript
{
  rooms: RoomConfig[],    // polígonos en cm, origin bottom-left
  doors: DoorConfig[],    // posición absoluta en cm
  windows: WindowConfig[], // posición absoluta en cm
  errors: string[]         // warnings de importación (no fatales si rooms.length > 0)
}
```

`importer-registry.js` envuelve este resultado en `{ config, errors }` igual que `yamlToConfig()`.

## CONVENCIONES

- **Unidades**: todo se convierte a **centímetros** (1 unidad = 1 cm)
- **Origen**: esquina inferior-izquierda (Y-flip aplicado en SVG y SH3D)
- **Entidades**: los importadores NUNCA incluyen entidades HA
- **IDs**: sanitizados a `[a-z0-9_]`
- **Color fallback**: `#e2e8f0` si el formato no provee color

## FLUJO DE USO

```
File (arraybuffer/text)
  → importer-registry.importFile(file)
  → importSH3D / importDXF / importSVG
  → { rooms, doors, windows, errors }
  → floorplanResultToConfig()
  → { config, errors }           ← mismo shape que yamlToConfig()
  → toolbar._applyImportReplace() / _applyImportMerge()
```

## ANTI-PATTERNS

- **NO** incluir entidades en el output — solo arquitectura
- **NO** importar Lit, Three.js, o Konva
- **NO** llamar al importer-registry desde src/ — es editor-only
- **NO** omitir el test co-localizado al agregar un nuevo importador
