# Formato de configuración — Floorplan Card

Documentación del formato de configuración, flujo entre Home Assistant y la tarjeta, y esquema de datos.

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

## 2. Formato interno (objeto JavaScript)

El objeto que recibe `setConfig(config)` tiene esta forma:

```typescript
interface FloorplanConfig {
  title?: string;
  north_offset?: number;
  levels?: number;           // default: 1
  rooms?: RoomConfig[];      // cuando levels === 1
  windows?: WindowConfig[];
  doors?: DoorConfig[];
  entities?: EntityConfig[];
  floors?: FloorConfig[];    // cuando levels > 1
}

interface FloorConfig {
  id?: number;
  name?: string;
  elevation?: number;   // cm desde el suelo (default: id * 300)
  height?: number;      // cm — altura del piso (default: 300)
  rooms: RoomConfig[];
  windows?: WindowConfig[];
  doors?: DoorConfig[];
  entities: EntityConfig[];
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

## 3. Resolución interna (configResolver)

Antes de usar la config, la tarjeta la procesa:

| Entrada (usuario)     | Resolución interna              |
|-----------------------|---------------------------------|
| `config`              | `resolveConfig()` → `floors[]`  |
| `levels === 1`        | Root → `floors: [{ rooms, windows, doors, entities }]` |
| `levels > 1`          | `floors` array usado tal cual   |
| `rooms`               | Se añade `center`, `walls` (de `open_walls`) |
| `windows` sin `w`/`h` | Se aplican `width_percent`, `height_percent` |
| `windows`/`doors`     | `entity_id` o `entities` → array `entities`  |
| `entities` sin posición | Se aplican defaults por tipo  |

La salida es un objeto enriquecido que usan las vistas 2D y 3D.

---

## 4. Relación YAML ↔ Objeto

En Lovelace el usuario escribe YAML. Home Assistant lo convierte a objeto:

```yaml
# Lo que el usuario escribe en Lovelace
rooms:
  - id: living
    name: Living
    color: "#e2e8f0"
    points: [[0,0], [400,0], [400,300], [0,300]]
```

```javascript
// Lo que recibe la tarjeta
config.rooms = [
  { id: 'living', name: 'Living', color: '#e2e8f0', points: [[0,0], [400,0], [400,300], [0,300]] }
];
```

Estructura equivalente en ambos lados; solo cambia la sintaxis (YAML vs JS).

---

## 5. Configuración de demo

Hay una configuración de ejemplo en la raíz del proyecto:

- **`config.example.yaml`** — Config completa para copiar en Lovelace (YAML).

Para desarrollo local, `src/mockData.js` exporta `MOCK_CONFIG` con la misma estructura en JavaScript.

---

## 6. Multi-piso (levels > 1)

Cuando `levels > 1` se usa el array `floors`. Cada piso tiene sus propios `rooms`, `windows`, `doors` y `entities`. Aparece un selector de piso en el header. En vista 3D se puede activar el modo apilado.

```yaml
levels: 2
floors:
  - id: 0
    name: "Planta Baja"
    elevation: 0        # cm desde el suelo (default: id * 300)
    height: 300          # cm — altura del piso (default: 300)
    rooms: [...]
    windows: [...]
    doors: [...]
    entities: [...]
  - id: 1
    name: "Piso 1"
    elevation: 300
    height: 300
    rooms: [...]
    windows: [...]
    doors: [...]
    entities: [...]
```

Con `levels === 1` (por defecto) la estructura plana (`rooms`, `windows`, etc. en la raíz) se normaliza a un único piso.

**Propiedades de floor:**
- `id`: Identificador (default: índice)
- `name`: Nombre a mostrar en el selector
- `elevation`: Altura en cm desde el nivel 0 (default: `id * 300`)
- `height`: Altura del piso en cm (default: 300)
- `rooms`, `windows`, `doors`, `entities`: Misma estructura que en formato plano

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
rooms: [...]
windows: [...]
doors: [...]
entities: [...]
```

O con `!include`:

```yaml
type: custom:floorplan-card
!include config/floorplan.yaml
```

El contenido de `floorplan.yaml` debe ser un fragmento válido de config de tarjeta Lovelace (objeto que se fusiona con la tarjeta).
