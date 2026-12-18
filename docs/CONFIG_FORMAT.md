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

### Campos opcionales (v1.1.0)

Todos son opcionales; una config sin ellos se ve igual que antes.

| Campo | Dónde | Descripción |
|-------|-------|-------------|
| `default_view` | raíz | Vista inicial: `2d`, `3d` o `pixel`. Sin él: `3d`. Con `2d` la tarjeta no descarga Three.js hasta que el usuario cambie a 3D. |
| `area_id` | `floorplan.rooms[]` | Área de Home Assistant vinculada a la sala. La tarjeta lo ignora al renderizar; el editor lo usa para el asistente de auto-poblado. |
| `locked` | rooms, doors, windows, entities, aesthetics | `true` impide mover, rotar, redimensionar o borrar el elemento desde el canvas del editor (tecla `L`). La tarjeta lo ignora. |
| `group` | rooms, doors, windows, entities, aesthetics | Id de grupo: clic en un miembro selecciona y arrastra todo el grupo (`Ctrl+G` agrupa/desagrupa). La tarjeta lo ignora. |

```yaml
type: custom:floorplan-card
default_view: 2d
floorplan:
  rooms:
    - id: living
      name: Salón
      area_id: salon          # opcional
      points: [[0,0],[400,0],[400,300],[0,300]]
```

### Posicionamiento automático de entidades

Una entidad con `room` pero **sin `x` ni `z`** se coloca automáticamente dentro del polígono de su sala:

- Las entidades sin coordenadas de una misma sala se reparten sin solaparse (muestreo
  max-min / farthest-point, determinista: misma config → mismas posiciones).
- La primera ocupa el centro interior de la sala. En salas en L/U, donde el centroide cae
  fuera, se usa el polo de inaccesibilidad (el punto interior más alejado de los muros).
- Entidades con `x`/`z` explícitos no se mueven.
- Al editar con el editor visual, las posiciones automáticas se fijan como `x`/`z` explícitos.

### Claves en la raíz (compatibilidad)

Si `rooms`, `doors`, `windows`, `floors` o `aesthetics` aparecen en la raíz de la tarjeta (sin
`floorplan:`), la tarjeta los mueve bajo `floorplan:` y muestra un aviso en consola. Si ya existe
la misma clave bajo `floorplan:`, gana la anidada. El editor visual siempre guarda el formato anidado.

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
  scale_factor?: number;   // 1 unidad del editor = scale_factor cm (lo fija la calibración)
  floorplan: {
    rooms?: RoomConfig[];
    doors?: DoorConfig[];
    windows?: WindowConfig[];
    aesthetics?: AestheticConfig[];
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
  aesthetics?: AestheticConfig[];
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
  window_type?: WindowType;  // default: 'standard'
  entity_id?: string;   // legacy, preferir entities
  entities?: string[];  // sensores, actuadores (cover, binary_sensor…)
}

type WindowType =
  | 'standard'        // Marco + vidrio (por defecto)
  | 'sliding'         // Corredera — dos paneles deslizantes
  | 'picture'         // Ventanal — vidrio fijo sin divisiones
  | 'picture-double'  // Ventanal doble — dos paneles fijos + montante central
  | 'picture-triple'  // Ventanal triple — tres paneles + dos montantes
  | 'french'          // Puertaventana — llega al suelo, se abre (y=0, h=210)
  | 'full-wall'       // Muro completo — llena el segmento de muro
  | 'casement'        // Abatible — bisagra lateral con arco de apertura
  | 'custom';         // Personalizada — marcador genérico

interface DoorConfig {
  x: number;
  z: number;
  w?: number;
  h?: number;
  rot?: number;
  swing?: 'in' | 'out';
  door_type?: DoorType;    // default: 'single'
  offset?: number;         // desplazamiento lateral respecto al punto x,z (cm)
  entity_id?: string;   // legacy, preferir entities
  entities?: string[];  // sensores de estado (abierto/cerrado)
}

type DoorType =
  | 'single'       // Estándar — una hoja con arco (por defecto)
  | 'double'       // Doble — dos hojas simétricas
  | 'swing-both'   // Vaivén — se abre en ambas direcciones
  | 'folding'      // Plegable — acordeón de 4 paneles
  | 'sliding'      // Corredera — se desliza paralela al muro
  | 'custom';      // Personalizada — marcador genérico

interface EntityConfig {
  entity_id: string;
  room: string | null;
  type: 'light' | 'climate' | 'cover' | 'camera' | 'sensor' | 'switch' | 'plug'
      | 'projector' | 'vacuum' | 'vacuum_dock' | 'other'; // + más tipos: ver ENTITY_POSITION_DEFAULTS
  x?: number;
  z?: number;
  height_offset?: number;  // fracción de la altura del muro (0-1, default 0.8; light_type tube/lamp usan su altura de montaje propia)
  rot?: number;            // rotación en grados
  name_override?: string;  // nombre visible en tooltip 2D (default: entity_id)
  icon?: string;           // id de icono personalizado
  // Luces
  light_type?: 'bulb' | 'spot' | 'strip' | 'tube' | 'lamp'; // tube = tubo fluorescente, lamp = lámpara de pie
  fov?: number;            // Spot: ángulo del cono en grados (ej. 90)
  fov_range?: number;      // Cámara: alcance del cono FOV en cm (ej. 300)
  target_offset?: { x?: number; z?: number }; // Spot y Cámara: dirección de foco
  length?: number;         // Strip/Tube: longitud en cm (default 100 / 120)
  angle?: number;          // Strip: ángulo en grados
}

interface AestheticConfig {
  id: string;
  type: AestheticType;
  room: string;        // ID de la habitación
  x: number;          // offset desde room.minX (cm)
  z: number;          // offset desde room.minZ (cm)
  w: number;          // ancho en cm
  d: number;          // profundidad en cm
  rot?: number;       // rotación en grados (default: 0)
  name?: string;      // etiqueta visible en 2D (default: label del tipo)
  color?: string;     // color hex (default: color del tipo)
}

type AestheticType =
  | 'sofa' | 'bed' | 'table_round' | 'table_rect' | 'chair'
  | 'bathtub' | 'toilet' | 'sink' | 'wardrobe'
  | 'kitchen_sink' | 'oven' | 'upper_cabinet' | 'tv_wall'
  | 'stairs' | 'plant' | 'rug' | 'rug_round' | 'custom'; // lista completa: AESTHETIC_TYPES en src/constants.js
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
| `doors` sin `door_type`           | Default `'single'`; se aplican `w`, `h`, `swing`|
| `windows` sin `window_type`       | Default `'standard'`                            |
| `windows` con `window_type: french`| `y` default 0, `h` default 210 (DOOR_HEIGHT)   |
| `entities` sin posición           | Se aplican defaults por tipo                    |
| `aesthetics` sin `w`/`d`/`rot`    | Defaults: `w=100`, `d=100`, `rot=0`             |

---

## 5. Tipos de puertas y ventanas

### Puertas (`door_type`)

Si se omite, el tipo por defecto es `single`.

```yaml
floorplan:
  doors:
    - x: 400
      z: 150
      w: 90
      rot: 90
      swing: in
      door_type: single        # Estándar (por defecto)

    - x: 200
      z: 0
      w: 160
      door_type: double        # Doble — dos hojas simétricas

    - x: 100
      z: 300
      w: 90
      door_type: swing-both    # Vaivén — abre en ambas direcciones

    - x: 500
      z: 0
      w: 200
      door_type: folding       # Plegable — acordeón

    - x: 300
      z: 400
      w: 150
      door_type: sliding       # Corredera — se desliza

    - x: 0
      z: 200
      w: 100
      door_type: custom        # Personalizada — marcador genérico
```

| Tipo | Clave YAML | Símbolo 2D | Descripción |
|------|-----------|------------|-------------|
| Estándar | `single` | Hoja + arco 90° | Una hoja con dirección de apertura |
| Doble | `double` | Dos hojas + dos arcos | Dos hojas simétricas (w/2 cada una) |
| Vaivén | `swing-both` | Hoja + arco a cada lado | Se abre hacia dentro y fuera |
| Plegable | `folding` | Zigzag acordeón | 4 paneles plegables |
| Corredera | `sliding` | Panel + flecha | Se desliza paralela al muro |
| Personalizada | `custom` | Rectángulo + diagonal | Sin mecánica específica |

### Ventanas (`window_type`)

Si se omite, el tipo por defecto es `standard`.

```yaml
floorplan:
  windows:
    - x: 200
      z: 0
      w: 150
      y: 90
      window_type: standard        # Estándar (por defecto)

    - x: 500
      z: 0
      w: 200
      window_type: sliding         # Corredera

    - x: 100
      z: 400
      w: 250
      window_type: picture         # Ventanal — vidrio fijo grande

    - x: 300
      z: 400
      w: 300
      window_type: picture-double  # Ventanal doble — 2 paneles

    - x: 600
      z: 400
      w: 400
      window_type: picture-triple  # Ventanal triple — 3 paneles

    - x: 0
      z: 200
      w: 120
      window_type: french          # Puertaventana (y=0, h=210 por defecto)

    - x: 200
      z: 0
      window_type: full-wall       # Muro completo

    - x: 400
      z: 0
      w: 100
      window_type: casement        # Abatible — bisagra con arco

    - x: 0
      z: 100
      w: 80
      window_type: custom          # Personalizada
```

| Tipo | Clave YAML | Símbolo 2D | Descripción |
|------|-----------|------------|-------------|
| Estándar | `standard` | Marco + línea vidrio | Marco con vidrio central |
| Corredera | `sliding` | Dos paneles + flechas | Paneles deslizantes |
| Ventanal | `picture` | Marco grueso, vidrio limpio | Vidrio fijo sin divisiones |
| Ventanal doble | `picture-double` | 2 paneles + montante | Dos paneles fijos |
| Ventanal triple | `picture-triple` | 3 paneles + montantes | Tres paneles fijos |
| Puertaventana | `french` | Ventana alta + arcos | Llega al suelo, se abre |
| Muro completo | `full-wall` | Llena el muro | Marco mínimo, máximo vidrio |
| Abatible | `casement` | Marco + arco apertura | Bisagra lateral |
| Personalizada | `custom` | Rectángulo + diagonal | Marcador genérico |

**Nota**: El tipo `french` cambia los defaults: `y` a 0 (nivel del suelo) y `h` a 210 cm (altura de puerta), a menos que el usuario los especifique explícitamente.

---

## 6. Capa estética — muebles y elementos decorativos

Los elementos estéticos son formas puramente decorativas (muebles, alfombras, plantas, escaleras) que se renderizan en 2D y 3D sin ninguna lógica de entidades HA. No tienen `entity_id` ni estado funcional.

### Schema

```yaml
floorplan:
  aesthetics:
    - id: sofa_living
      type: sofa
      room: living         # ID de la habitación a la que pertenece
      x: 50                # posición relativa al minX del bounding box de la habitación (cm)
      z: 30                # posición relativa al minZ del bounding box de la habitación (cm)
      w: 200               # ancho en cm (eje X)
      d: 90                # profundidad en cm (eje Z)
      rot: 0               # rotación en grados (sentido horario)
      name: ''             # etiqueta opcional visible en 2D
      color: '#8b7355'     # color hex (optional, usa el default del tipo si se omite)
```

### Tipos disponibles (`type`)

| Tipo | Clave | Dimensiones default | Color default | h3D |
|------|-------|-------------------|---------------|-----|
| Sofá | `sofa` | 200×90 cm | `#8b7355` | 85 cm |
| Cama | `bed` | 160×210 cm | `#9ea8c8` | 55 cm |
| Mesa redonda | `table_round` | 90×90 cm | `#8b6914` | 75 cm |
| Mesa rectangular | `table_rect` | 120×80 cm | `#8b6914` | 75 cm |
| Silla | `chair` | 50×50 cm | `#8b7355` | 80 cm |
| Bañera | `bathtub` | 75×175 cm | `#cce8f4` | 55 cm |
| Inodoro | `toilet` | 40×65 cm | `#e8e8e8` | 40 cm |
| Lavabo | `sink` | 55×45 cm | `#e8e8e8` | 85 cm |
| Armario | `wardrobe` | 200×60 cm | `#8b7355` | 220 cm |
| Escaleras | `stairs` | 100×200 cm | `#999999` | — (plano) |
| Planta | `plant` | 40×40 cm | `#3a7d44` | 100 cm |
| Alfombra | `rug` | 200×140 cm | `#9b59b6` | 2 cm |
| Zona de presencia | `presence_zone` | 200×200 cm | `#22c55e` | — (plano) |
| Personalizado | `custom` | 100×100 cm | `#607d8b` | 80 cm |

> **Zona de presencia**: vincula `entity_id` a un `binary_sensor` de ocupación/presencia (p. ej. mmWave). El área se ilumina en 2D, 3D y pixel mientras el sensor está activo.

> **Nota**: `h3D` es la altura de extrusión usada en la vista 3D. Las escaleras tienen `h3D: 0` (se renderizan planas). Las alfombras tienen `h3D: 2` (2 cm).

### Posicionamiento

- `x` y `z` son relativos al **bounding box mínimo** de la habitación (`room.minX`, `room.minZ`).
- El editor calcula estos offsets automáticamente al colocar un elemento; en YAML manual se puede usar `0,0` para la esquina superior-izquierda de la habitación.
- El centro visual del elemento está en `(room.minX + x + w/2, room.minZ + z + d/2)`.

### Ejemplo completo

```yaml
floorplan:
  rooms:
    - id: living
      name: Salón
      color: '#e2e8f0'
      points: [[0,0],[400,0],[400,300],[0,300]]
  aesthetics:
    - id: sofa_1
      type: sofa
      room: living
      x: 100
      z: 180
      w: 200
      d: 90
      rot: 0
    - id: table_1
      type: table_round
      room: living
      x: 155
      z: 100
      w: 90
      d: 90
    - id: rug_1
      type: rug
      room: living
      x: 50
      z: 60
      w: 250
      d: 160
      color: '#7e57c2'
```

---

## 7. Importadores de planos externos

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

## 8. Configuración de demo

- **`config.example.yaml`** — Config completa para copiar en Lovelace.
- `src/mockData.js` exporta `MOCK_CONFIG` en JavaScript para desarrollo local.

---

## 9. Sistema de filtros y heatmap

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

## 10. Uso en Lovelace

La forma recomendada es el editor visual integrado: añade la tarjeta desde el selector de
tarjetas y pulsa ✏️ (ver `EDITOR_GUIDE.md`). También se puede escribir el YAML a mano:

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
