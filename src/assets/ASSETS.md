# Asset Catalog — ha-floorplan-card

Inventario completo de todos los assets visuales del proyecto: qué son, dónde viven, en qué capas se usan y cómo editarlos.

---

## Estructura de directorios

```
src/assets/
├── ASSETS.md               ← este archivo
├── index.js                ← re-exports maestro de todo
│
├── icons/                  ── Iconos SVG de entidades HA
│   ├── index.js            ← registro JS (getIcon, icons)
│   └── *.svg               ← archivos SVG nativos
│
├── models2d/               ── Símbolos 2D de puertas y ventanas
│   ├── doors.js            ← 6 tipos de puerta como ShapePrimitive[]
│   ├── windows.js          ← 9 tipos de ventana como ShapePrimitive[]
│   ├── renderer.js         ← renderizador SVG/Lit
│   └── index.js
│
└── models3d/               ── Modelos 3D (Three.js)
    ├── loader.js           ← cargador GLTF con caché y fallback
    ├── rooms.js            ← geometría de habitaciones y muros (procedural)
    ├── entities.js         ← entidades HA: luz, cámara, sensor, clima
    ├── windows.js          ← 8 tipos de ventana 3D (procedural)
    ├── doors.js            ← 5 tipos de puerta 3D (procedural)
    ├── aesthetics.js       ← muebles via InstancedMesh (procedural)
    ├── index.js
    └── gltf/               ── Modelos GLTF editables en Blender
        ├── entity-camera.gltf
        ├── entity-sensor.gltf
        ├── entity-sensor-temp.gltf
        ├── entity-sensor-motion.gltf
        ├── entity-climate.gltf
        ├── entity-light-bulb.gltf
        ├── furniture-sofa.gltf
        ├── furniture-bed.gltf
        ├── furniture-bathtub.gltf
        ├── furniture-wardrobe.gltf
        ├── furniture-table-rect.gltf
        ├── furniture-table-round.gltf
        ├── furniture-chair.gltf
        ├── furniture-toilet.gltf
        ├── furniture-sink.gltf
        ├── furniture-plant.gltf
        ├── furniture-rug.gltf
        └── furniture-custom.gltf
```

---

## 1. Iconos SVG (`icons/`)

| Archivo SVG | Clave en `icons` | Usado en |
|-------------|------------------|----------|
| `lightbulb.svg` / `lightbulb_off.svg` | `lightbulb` / `lightbulb_off` | Vista 2D, tarjeta |
| `cover.svg` / `cover_off.svg` | `cover` / `cover_off` | Vista 2D |
| `climate.svg` / `climate_off.svg` | `climate` / `climate_off` | Vista 2D |
| `thermometer.svg` / `thermometer_off.svg` | `thermometer` / `thermometer_off` | Vista 2D |
| `video.svg` / `video_off.svg` | `video` / `video_off` | Vista 2D |
| `shield.svg` / `shield_off.svg` | `shield` / `shield_off` | Vista 2D |
| `default.svg` / `default_off.svg` | `default` / `default_off` | Fallback genérico |
| `cube.svg` | `cube` | Editor |
| `square.svg` | `square` | Editor |
| `close.svg` | `close` | Editor |
| `menu.svg` | `menu` | Editor |

**Cómo editar:** Abrir el SVG en Inkscape/Figma. El tamaño del `viewBox` es libre; se escala vía CSS en la vista 2D.

**API:**
```js
import { getIcon, icons } from '../assets/icons/index.js';
getIcon('light.salon_main', true)  // → TemplateResult (SVG Lit)
icons.lightbulb                    // → TemplateResult
```

---

## 2. Símbolos 2D (`models2d/`)

Representaciones vectoriales de puertas y ventanas en planta (vista 2D y canvas del editor).

### Formato: `ShapePrimitive[]`

```ts
interface ShapePrimitive {
  type: 'rect' | 'arc' | 'line' | 'polyline' | 'circle' | 'polygon'
  condition?: string     // '!isOpen && swingOut' — evaluado en render time
  fill?: string          // token de color: 'leaf', 'frame', 'glass', 'sill', 'none'
  stroke?: string        // token de color
  strokeWidth?: number
  dash?: number[]
  opacity?: number
  // coords según type (x,y,w,h / cx,cy,r / x1,y1,x2,y2 / points[])
}
```

Las coordenadas son relativas al centro del vano (`w` = ancho, `h` = espesor de muro).

### Tipos de puerta (`doors.js`)

| ID | Descripción |
|----|-------------|
| `single` | Hoja simple con arco de barrido |
| `double` | Doble hoja con arcos espejados |
| `swing-both` | Una hoja que abre hacia ambos lados |
| `folding` | Plegable (zigzag con círculos en bisagras) |
| `sliding` | Corredera con track y flecha de dirección |
| `custom` | Rectángulo discontinuo con diagonal |

### Tipos de ventana (`windows.js`)

| ID | Descripción |
|----|-------------|
| `standard` | Jamba + cristal central |
| `sliding` | Dos paneles superpuestos con flechas |
| `picture` | Marco grueso, cristal limpio |
| `picture-double` | Dos paneles con parteluz central |
| `picture-triple` | Tres paneles con dos parteluces |
| `french` | Híbrido ventana-puerta con arcos de apertura |
| `full-wall` | Mínima, cristal a toda la anchura |
| `casement` | Marco + arco de apertura lateral |
| `custom` | Rectángulo discontinuo con diagonal |

**Cómo editar:** Modificar los arrays en `doors.js` / `windows.js`. Las coordenadas son en cm. Añadir condiciones para estados dinámicos (`condition: 'isOpen'`).

**API:**
```js
import { getDoorSymbol, getWindowSymbol } from '../assets/models2d/index.js';
import { renderDoorSvg, renderWindowSvg } from '../assets/models2d/index.js';

getDoorSymbol('single', 90, 15)      // → ShapePrimitive[]
renderDoorSvg('double', 120, 15, false, true) // → Lit TemplateResult SVG
renderWindowSvg('french', 100, 15)   // → Lit TemplateResult SVG
```

**Equivalente en editor (Konva):** `editor/utils/graphics-konva.js` consume los mismos `ShapePrimitive[]` y los dibuja en canvas de Konva.

---

## 3. Modelos 3D (`models3d/`)

### 3a. Geometría procedural (no-GLTF)

Generada por Three.js en tiempo de ejecución. No tiene archivo fuente editable externo — el código JS ES la definición.

| Módulo | Contenido | Por qué es procedural |
|--------|-----------|----------------------|
| `rooms.js` | Habitaciones, muros con huecos | Polígonos arbitrarios del YAML |
| `windows.js` | 8 tipos de ventana 3D | Dimensiones dependen de `w`/`h` de cada instancia |
| `doors.js` | 5 tipos de puerta 3D | Dimensiones y estado (open/closed) dinámicos |
| `aesthetics.js` | Muebles via `InstancedMesh` | Escala por instancia; escaleras con N peldaños |

### 3b. Modelos GLTF editables (`gltf/`)

Para entidades con geometría fija y muebles archetipo. Cargados con `loader.js`; si el archivo no existe o falla, se usa la función procedural de `entities.js` como fallback automático.

#### Entidades

| Archivo | Entidad | Mallas | Notas |
|---------|---------|--------|-------|
| `entity-camera.gltf` | `type: camera` | body, lens, led | Cono FOV siempre procedural |
| `entity-sensor.gltf` | sensor genérico | disc | Color en material |
| `entity-sensor-temp.gltf` | sensor temperatura | disc | Color rojo (#ef4444) |
| `entity-sensor-motion.gltf` | sensor movimiento | disc | Color azul (#3b82f6) |
| `entity-climate.gltf` | `type: climate` | panel, dial | `dial` se colorea en runtime |
| `entity-light-bulb.gltf` | `type: light` (bulb) | bulb | Intensidad dinámica |

#### Muebles

| Archivo | ID (`AESTHETIC_TYPES`) | Mallas | Dimensiones base (cm) |
|---------|------------------------|--------|----------------------|
| `furniture-sofa.gltf` | `sofa` | seat, back, arm-left, arm-right | 200×90 |
| `furniture-bed.gltf` | `bed` | base, mattress, headboard | 160×210 |
| `furniture-bathtub.gltf` | `bathtub` | shell, basin | 75×175 |
| `furniture-wardrobe.gltf` | `wardrobe` | body | 200×60 |
| `furniture-table-rect.gltf` | `table_rect` | body | 120×80 |
| `furniture-table-round.gltf` | `table_round` | body | ø90 |
| `furniture-chair.gltf` | `chair` | body | 50×50 |
| `furniture-toilet.gltf` | `toilet` | body | 40×65 |
| `furniture-sink.gltf` | `sink` | body | 55×45 |
| `furniture-plant.gltf` | `plant` | body | ø40 |
| `furniture-rug.gltf` | `rug` | body | 200×140 |
| `furniture-custom.gltf` | `custom` | body | 100×100 |

**Nota:** Los archivos GLTF se generan con proporciones 1:1 (1 unidad = 1 cm). El runtime los escala al tamaño real de cada instancia vía la matrix del grupo padre.

### Cómo editar un modelo GLTF

1. Abrir el `.gltf` en **Blender**: `File → Import → glTF 2.0`
2. Modificar la geometría / materiales
3. Exportar: `File → Export → glTF 2.0` → formato **glTF JSON** (`.gltf`), sobreescribir el archivo original
4. El runtime cargará el nuevo modelo en el siguiente arranque

> **Nombres de malla importantes:** Los nombres de objeto en Blender se convierten en `mesh.name` en Three.js. El runtime busca meshes con nombres específicos para actualizaciones dinámicas (`dial`, `panel`). Mantener esos nombres al editar.

### Regenerar desde código

Si se modifica la geometría procedural de referencia:

```bash
node scripts/generate-gltf.mjs
```

Esto sobreescribe todos los `.gltf` con la geometría procedural actual. Útil para resetear un modelo editado a su forma base o para sincronizar después de cambiar las constantes.

### Loader API

```js
import { loadModel, preloadModels } from '../assets/models3d/loader.js';

// Carga asíncrona con caché
const group = await loadModel('entity-camera');  // → THREE.Group | null

// Precarga al inicio para evitar latencia por entidad
preloadModels(['entity-camera', 'entity-sensor', 'entity-climate']);
```

---

## Tabla de equivalencias por capa

| Asset | Archivo fuente | Vista 2D (SVG/Lit) | Editor (Konva) | Vista 3D (Three.js) | Formato editable |
|-------|---------------|-------------------|----------------|---------------------|-----------------|
| Icono de entidad | `icons/*.svg` | `icons/index.js` | `icons/index.js` | — | **SVG** (Inkscape/Figma) |
| Símbolo de puerta | `models2d/doors.js` | `renderDoorSvg()` | `renderDoorKonva()` | `buildDoors()` procedural | **JS** (ShapePrimitive[]) |
| Símbolo de ventana | `models2d/windows.js` | `renderWindowSvg()` | `renderWindowKonva()` | `buildWindows()` procedural | **JS** (ShapePrimitive[]) |
| Cámara 3D | `gltf/entity-camera.gltf` | — | — | `_buildCameraAsync()` | **GLTF** (Blender) |
| Sensor 3D | `gltf/entity-sensor*.gltf` | — | — | `_buildSensorAsync()` | **GLTF** (Blender) |
| Clima 3D | `gltf/entity-climate.gltf` | — | — | `_buildClimateAsync()` | **GLTF** (Blender) |
| Luz (bulb) 3D | `gltf/entity-light-bulb.gltf` | — | — | `_buildLight()` procedural | **GLTF** (Blender) |
| Mueble 3D | `gltf/furniture-*.gltf` | — | — | `buildAesthetics()` *(pendiente)* | **GLTF** (Blender) |
| Habitación 3D | — | SVG polígono | Konva Shape | `buildRoom()` procedural | N/A (YAML) |
| Muro 3D | — | SVG path | Konva Line | `buildRoom()` procedural | N/A (YAML) |

---

## Añadir un nuevo tipo de puerta o ventana

1. Añadir la función `_doorMiTipo(w, h)` en `models2d/doors.js` devolviendo `ShapePrimitive[]`
2. Añadir el `case` en `getDoorSymbol()` del mismo archivo
3. Añadir la función `_buildDoorMiTipo(grp, ...)` en `models3d/doors.js`
4. Añadir el `case` en `buildDoors()` → `switch (doorType)`
5. Añadir el ID a `DOOR_TYPES` en `src/constants.js`
6. Añadir la opción al selector en el editor (`editor/components/properties-panel.js`)

## Añadir un nuevo tipo de mueble

1. Añadir entrada en `AESTHETIC_TYPES` en `src/constants.js`
2. Crear `src/assets/models3d/gltf/furniture-<id>.gltf` (o dejar que el fallback use box/cylinder)
3. Si necesita geometría especial: añadir case en `buildAesthetics()` en `aesthetics.js`
4. Añadir al picker del editor si es necesario
