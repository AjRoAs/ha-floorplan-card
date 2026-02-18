# Formato de configuración — Floorplan Card

Documentación del formato de configuración, flujo entre Home Assistant y la tarjeta, y esquema de datos.

> **v1.4+**: Los datos arquitectónicos se separaron bajo la clave `floorplan:`. Las entidades van
> siempre al nivel raíz del card. Ver sección 2 para el nuevo schema.

---

## 1. Flujo de configuración (estándar Home Assistant)

```
┌─────────────────────┐     ┌─────────────────────┐     ┌─────────────────────┐
│  Lovelace Dashboard  │     │  Home Assistant     │     │  Floorplan Card     │
│  (YAML o Storage)    │────▶│  parsea config      │────▶│  setConfig(config)  │
│                     │     │  a objeto JS         │     │                     │
└─────────────────────┘     └─────────────────────┘     └─────────────────────┘
         │                              │                           │
         │ YAML (ui-lovelace.yaml)      │ Objeto JavaScript          │ config
         │ o JSON (Storage)              │ sin tipo                  │ (props)
         └──────────────────────────────┴───────────────────────────┘
```

### Pasos

1. **Usuario define la tarjeta** en el dashboard de Lovelace (YAML o editor visual).
2. **Home Assistant parsea** la config a un objeto JavaScript (YAML → objeto, o JSON → objeto).
3. **Lovelace instancia** la tarjeta y llama `setConfig(config)` con ese objeto.
4. **La tarjeta recibe** siempre un **objeto plano**, nunca YAML ni texto.

### Importante

- La tarjeta **no parsea YAML**. Todo el parsing lo hace Home Assistant.
- La tarjeta **no lee archivos**. Recibe el objeto por `setConfig()`.
- El formato mostrado en YAML es el que el usuario escribe en Lovelace; HA lo convierte al mismo objeto.

---

## 2. Schema del card YAML (v1.4+)

La configuración separa el **plano arquitectónico** (`floorplan:`) de las **entidades HA** (raíz del card):

```yaml
type: custom:floorplan-card
title: "Mi Casa"
north_offset: 90

# ── Datos arquitectónicos ────────────────────────────────
floorplan:
  rooms:
    - id: living
      name: Sala
      color: '#e2e8f0'
      points: [[0,0],[400,0],[400,300],[0,300]]
  doors:
    - x: 400
      z: 150
      w: 90
      rot: 90
      swing: 'in'
  windows:
    - x: 200
      z: 0
      w: 150
      y: 90

# ── Entidades HA (siempre al nivel raíz) ─────────────────
entities:
  - entity_id: light.living_main
    room: living
    type: light
```

**Multi-piso** — floors bajo `floorplan:`, entidades al nivel card:

```yaml
floorplan:
  floors:
    - id: 0
      name: "Planta Baja"
      elevation: 0
      height: 300
      rooms: [...]
    - id: 1
      name: "Piso 1"
      elevation: 300
      rooms: [...]
entities:
  - entity_id: light.living
    room: living   # distribuido automáticamente al piso correcto
```

**Formato floorplan-only** (exportado por el editor e importadores):

```yaml
rooms:
  - id: living
    points: [[0,0],[400,0],[400,300],[0,300]]
doors:
  - x: 400
    z: 150
```

---

## 3. Formato interno (objeto JavaScript)

El objeto que recibe `setConfig(config)` tiene esta forma:

```typescript
interface FloorplanCardConfig {
  type: string;
  title?: string;
  north_offset?: number;
  floorplan: {
    rooms?: RoomConfig[];
    doors?: DoorConfig[];
    windows?: WindowConfig[];
    floors?: FloorConfig[];
  };
  entities?: EntityConfig[];
}

interface FloorConfig {
  id?: number;
  name?: string;
  elevation?: number;   // cm desde el suelo (default: id * 300)
  height?: number;      // cm — altura del piso (default: 300)
  rooms: RoomConfig[];
  windows?: WindowConfig[];
  doors?: DoorConfig[];
}

interface RoomConfig {
  id: string;
  name: string;
  color: string;
  points: [number, number][];  // [x, z] en cm
  open_walls?: number[];      // índices de segmentos abiertos. Si hay al menos uno y la habitación no tiene sensor temp → clima exterior en capa climate
  center?: { x: number; z: number };  // opcional, se calcula
}

interface WindowConfig {
  x: number;
  z: number;
  w?: number;
  width_percent?: number;
  h?: number;
  height_percent?: number;
  y?: number;
  rot?: number;
  entity_id?: string;   // legacy, preferir entities
  entities?: string[];  // sensores, actuadores (cover, binary_sensor…)
}

interface DoorConfig {
  x: number;
  z: number;
  w?: number;
  h?: number;
  rot?: number;
  swing?: 'in' | 'out';
  entity_id?: string;   // legacy, preferir entities
  entities?: string[];  // sensores de estado (abierto/cerrado)
}

interface EntityConfig {
  entity_id: string;
  room: string | null;
  type: 'light' | 'cover' | 'camera' | 'sensor' | 'switch';
  x?: number;
  z?: number;
  height_offset?: number;
  rot?: number;
  light_type?: 'bulb' | 'spot' | 'strip';
  fov?: number;       // Spot y Cámara: ángulo del cono en grados (ej. 90)
  fov_range?: number; // Cámara: alcance del cono FOV en cm (ej. 300)
  target_offset?: { x?: number; z?: number }; // Spot y Cámara: dirección de foco
  length?: number;
}
```

---

## 4. Resolución interna (configResolver)

`src/utils/configResolver.js` normaliza el card config antes de usarlo en las vistas:

| Entrada (usuario)                 | Resolución interna                              |
|-----------------------------------|-------------------------------------------------|
| `config.floorplan.rooms`          | Extraído; `rooms[]` en config interno           |
| `config.floorplan.floors`         | Procesado como multi-floor                      |
| `config.entities`                 | Distribuidos por `room` membership a cada floor |
| `rooms`                           | Se añade `center`, `walls` (de `open_walls`)    |
| `windows` sin `w`/`h`             | Se aplican `width_percent`, `height_percent`    |
| `windows`/`doors`                 | `entity_id` legacy → array `entities`           |
| `entities` sin posición           | Se aplican defaults por tipo                    |

---

## 5. Importadores de planos externos

El editor soporta importación desde formatos externos vía `editor/importers/`.
Todos producen **formato floorplan-only** (arquitectura sin entidades).

| Formato              | Extensión       | Librería        | Extrae                                                                  |
|----------------------|-----------------|-----------------|-------------------------------------------------------------------------|
| YAML card/floorplan  | `.yaml`, `.yml` | js-yaml         | Rooms, doors, windows, entities (si las hay)                           |
| Sweet Home 3D        | `.sh3d`         | jszip           | `<room>` → rooms; `<doorOrWindow>` → door/window por altura             |
| DXF                  | `.dxf`          | dxf-parser      | `LWPOLYLINE` cerradas → rooms; `INSERT` con nombre `door`/`window`      |
| SVG                  | `.svg`          | DOMParser nativo| `<polygon>`/`<path Z>` → rooms; `<rect id="door...">`/`class="window"` |

**Convenciones de todos los importadores:**
- Unidades convertidas a **centímetros**
- Origen: esquina inferior-izquierda (Y-flip aplicado en SVG y SH3D)
- IDs sanitizados a `slug_format` (`[a-z0-9_]`)
- Entidades **nunca incluidas** — deben añadirse manualmente en el editor
- Color preservado si el formato lo provee; fallback a `#e2e8f0`

---

## 6. Configuración de demo

- **`config.example.yaml`** — Config completa para copiar en Lovelace.
- `src/mockData.js` exporta `MOCK_CONFIG` en JavaScript para desarrollo local.

---

## 7. Sistema de filtros y heatmap

### Modo Dispositivos
En lugar de pestañas separadas (luces, clima, cámaras), la tarjeta ofrece:
- **Dispositivos**: Filtros por tipo con checkboxes: light, cover, sensor, switch, camera, other.
- Las entidades se muestran según los filtros activos. El tipo se infiere de `entity_id` (ej. `cover.xxx`) o del campo `type` en config.

### Modo Heatmap
- Vista de sensores con colores por LUT (Look-Up Tables).
- Selector de tipo de sensor: Temperatura, Humedad, Calidad aire, CO₂.
- Las habitaciones con sensor compatible muestran gradiente radial y valor superpuesto.
- Habitaciones con `open_walls` sin sensor usan el color exterior.

### Luces spot
- Misma convención que cámaras: `fov` (grados) define el ángulo del cono de luz, `target_offset: { x, z }` la dirección.
- `angle` se acepta por compatibilidad, pero `fov` es preferido.

### Cámaras: visualización FOV
- Dirección como luces spot: `target_offset: { x, z }` define el punto de foco (offset desde la cámara).
- Fallback: `rot` en grados, sentido horario desde norte (+X con north_offset 90).
- `fov`: ángulo del campo de visión en grados (default 90).
- `fov_range`: alcance del cono en cm (default 300).
- El cono tiene la punta en la cámara y se abre hacia el foco (2D y 3D).
- Gradiente de transparencia: opaco en la cámara, transparente hacia la base (base invisible en 3D).
- Vista 2D: triángulo escalado al 50% del alcance, sin borde.

---

## 8. Uso en Lovelace

En el dashboard de Lovelace se incluye la tarjeta así:

```yaml
# En ui-lovelace.yaml o en el editor
type: custom:floorplan-card
title: "Mi Plano"
north_offset: 90
floorplan:
  rooms: [...]
  doors: [...]
  windows: [...]
entities: [...]
```

O con `!include`:

```yaml
type: custom:floorplan-card
!include config/floorplan.yaml
```

El contenido de `floorplan.yaml` debe incluir la clave `floorplan:` para los datos
arquitectónicos y `entities:` para las entidades HA.
