# HA Floorplan Card

Tarjeta personalizada de Home Assistant para visualizar un plano arquitectónico interactivo con vistas 2D y 3D, integración completa con entidades y visualización de estados en tiempo real.

![Floorplan Card — vista 3D](docs/images/card-3d.png)

## 🌟 Características

### Visualización Dual
- **Vista 2D**: Plano arquitectónico SVG con zoom y pan
- **Vista 3D**: Modelo tridimensional con Three.js, cámara orbital y sombras en tiempo real
- Alternancia fluida entre vistas
- Centrado automático del modelo en ambas vistas

### Integración con Home Assistant
- **Luces**: Control visual con colores RGB, brillo y tipos (bulb, spot, strip)
- **Sensores**: Visualización de temperatura con gradientes de color
- **Cámaras**: Posicionamiento con ángulo de visión configurable
- **Puertas**: Estado abierto/cerrado vinculado a sensores binarios
- **Ventanas**: Cortes automáticos en muros con soporte para porcentajes

### Arquitectura Flexible
- **Habitaciones sin muros**: Soporte para terrazas y balcones con muros opcionales
- **Dimensiones en centímetros**: Sistema de unidades consistente (1cm = 1 unidad)
- **Posicionamiento relativo**: Entidades posicionadas relativas a habitaciones
- **Defaults inteligentes**: Posiciones por defecto según tipo de entidad
- **Centros automáticos**: Cálculo de centroides de habitaciones

### Puertas Dinámicas
- Dirección de apertura configurable (`swing: 'in'/'out'`)
- Estado vinculado a sensores binarios
- Visualización diferenciada abierta/cerrada en 2D y 3D
- Cortes automáticos en muros compartidos
- Animación de apertura con pivot realista en 3D

### Ventanas Avanzadas
- Configuración por dimensiones absolutas o porcentajes
- `width_percent`: Ancho como % del largo del muro
- `height_percent`: Alto como % de la altura del muro
- `y`: Elevación desde el piso
- Detección automática de muro mediante proyección

### Sistema de Capas
- **Lights**: Visualización de iluminación con colores dinámicos
- **Climate**: Gradientes de temperatura por habitación
- Panel lateral con entidades filtradas por habitación seleccionada

### Multi-Piso
- Soporte para múltiples pisos con `floors[]`
- Selector de pisos en el header de la tarjeta
- Vista 3D apilada con elevación por piso
- Toggle para ver todos los pisos simultáneamente
- Pisos inactivos con opacidad reducida y ceiling slabs

### Editor Visual
- Ribbon toolbar con herramientas de dibujo
- Canvas Konva interactivo con grid y snap
- Multi-selección con box-select y Ctrl/Shift
- Editor YAML bidireccional con CodeMirror 6
- Panel de preview embebido con mock entities
- Gestión multi-piso: agregar, duplicar, eliminar pisos
- Auto-save con persistencia en localStorage e IndexedDB
- Import/export YAML con validación inline

### Temas
- Soporte para tema claro y oscuro
- Sincronización automática con tema de Home Assistant
- Colores personalizables para muros, suelos y fondos

## 📋 Requisitos

- Node.js 22.22+ o 24.15+ (lo exigen Vite 8, Vitest 5 y jsdom 31)
- pnpm 10
- Home Assistant con soporte para custom cards (Lovelace)

## 🚀 Desarrollo Local

```bash
pnpm install
pnpm dev
```

Abre el navegador en la URL que imprime Vite. La página incluye controles de depuración para alternar tema y estados.

## 🔨 Build para Home Assistant

```bash
pnpm build:card
node scripts/check-bundle.mjs   # carga inicial ≤ 400 kB, Three.js solo en chunk diferido
```

El build genera `dist/floorplan-card.js` más chunks `dist/floorplan-card-*.js` que se cargan bajo
demanda (vista 3D, editor visual). Se resuelven relativos al archivo principal, así que **copia
todos juntos** en la misma carpeta.

## 📦 Instalación en Home Assistant

### Opción A — HACS (recomendada)

1. HACS → menú ⋮ → **Repositorios personalizados** → URL `https://github.com/AjRoAs/ha-floorplan-card`,
   tipo **Dashboard**.
2. Instala **Floorplan Card** y recarga el navegador. HACS registra el recurso solo.
3. Edita un dashboard → **Añadir tarjeta** → **Floorplan Card** → ✏️ para dibujar el plano con el
   editor visual integrado y tus entidades reales.

### Opción B — Manual

1. Copia **todos** los `dist/floorplan-card*.js` a `config/www/floorplan/`.
2. Agrega el recurso en Lovelace:

```yaml
resources:
  - url: /local/floorplan/floorplan-card.js
    type: module
```

### 3. Agregar tarjeta

```yaml
type: custom:floorplan-card
title: "Mi Casa"
north_offset: 90
```

## ⚙️ Configuración

| Documento | Descripción |
|-----------|-------------|
| [docs/CONFIG_FORMAT.md](docs/CONFIG_FORMAT.md) | Schema completo de configuración (flujo HA, tipos de puertas/ventanas, multi-piso) |
| [docs/EDITOR_GUIDE.md](docs/EDITOR_GUIDE.md) | Guía de uso del editor visual |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Arquitectura interna para contribuidores |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Cómo contribuir al proyecto |
| `config.example.yaml` | Configuración completa de ejemplo para copiar en Lovelace |

### Estructura Básica

```yaml
type: custom:floorplan-card
title: "Plano Casa"
north_offset: 90  # 0=Norte arriba, 90=Norte a la derecha

floorplan:
  rooms:
    - id: living
      name: Living
      color: "#e2e8f0"
      points: [[0,0], [400,0], [400,300], [0,300]]
      open_walls: []  # Opcional: índices de segmentos a dejar abiertos (terrazas)

  windows:
    - x: 200
      z: 0
      w: 150
      h: 120
      y: 90
      rot: 0

  doors:
    - x: 400
      z: 150
      w: 90
      h: 210
      rot: 90
      swing: 'in'  # 'in' o 'out'
      entities: ['binary_sensor.living_door']

entities:
  - entity_id: 'light.living_main'
    room: 'living'
    type: 'light'
    light_type: 'bulb'
    x: 200
    z: 150
    height_offset: 0.8
```

> Las habitaciones, puertas y ventanas van siempre bajo `floorplan:`.
> Las entidades HA van al nivel raíz (bajo `entities:`), no dentro de `floorplan:`.
> Ver [docs/CONFIG_FORMAT.md](docs/CONFIG_FORMAT.md) para el schema completo.

### Multi-piso (varios niveles)

Cuando hay varios pisos se usa `floorplan.floors[]`. Aparece un selector de piso en el header.

```yaml
type: custom:floorplan-card
title: "Mi Casa"

floorplan:
  floors:
    - id: 0
      name: "Planta Baja"
      elevation: 0
      height: 300
      rooms: [...]
      windows: [...]
      doors: [...]
    - id: 1
      name: "Piso 1"
      elevation: 300
      rooms: [...]
      windows: [...]
      doors: [...]

entities:
  # Las entidades van siempre al nivel raíz; se distribuyen
  # automáticamente al piso que contiene su habitación.
  - entity_id: light.living
    room: living
    type: light
```

### Habitaciones

```yaml
rooms:
  - id: terraza
    name: Terraza
    color: "#dbeafe"
    points: [[0,0], [300,0], [300,200], [0,200]]
    open_walls: [0]  # Segmento 0 abierto (sin muro)
    center: {x: 150, z: 100}  # Opcional, se calcula automáticamente
```

**Propiedades:**
- `id`: Identificador único (string)
- `name`: Nombre a mostrar (string)
- `color`: Color de relleno (hex)
- `points`: Array de coordenadas [x, z] en cm
- `open_walls`: Array opcional de índices de segmentos a dejar abiertos
- `center`: Opcional, se calcula automáticamente como centroide

### Ventanas

```yaml
windows:
  - x: 200
    z: 0
    w: 150           # Ancho absoluto en cm
    h: 120           # Alto absoluto en cm
    y: 90            # Elevación desde piso (default: 90cm)
    rot: 0           # 0=paralelo a X, 90=paralelo a Z

  - x: 400
    z: 150
    width_percent: 60    # 60% del largo del muro
    height_percent: 100  # 100% de la altura del muro
    y: 0
    rot: 90
```

**Propiedades:**
- `x`, `z`: Posición (cm)
- `w` o `width_percent`: Ancho
- `h` o `height_percent`: Alto
- `y`: Elevación (default: 90cm)
- `rot`: Rotación en grados
- `entity_id` o `entities`: Entidades asociadas (sensores, covers). `entities` permite varias por ventana.

### Puertas

```yaml
doors:
  - x: 100
    z: 200
    w: 90            # Ancho (default: 90cm)
    h: 210           # Alto (default: 210cm)
    rot: 0           # Rotación
    swing: 'in'      # Dirección: 'in'=adentro, 'out'=afuera
    entities:        # Sensores de estado (cualquiera abierto = puerta abierta)
      - binary_sensor.entry_door
```

**Propiedades:**
- `x`, `z`: Posición (cm)
- `w`: Ancho (default: 90cm)
- `h`: Alto (default: 210cm)
- `rot`: Rotación (0 o 90)
- `swing`: Dirección de apertura ('in' o 'out')
- `entities`: Sensores para estado abierto/cerrado (admite varios). `entity_id` legacy también.

### Entidades

```yaml
entities:
  # Luz básica
  - entity_id: 'light.living_main'
    room: 'living'
    type: 'light'
    light_type: 'bulb'

  # Foco direccional
  - entity_id: 'light.corner_spot'
    room: 'living'
    type: 'light'
    light_type: 'spot'
    fov: 45
    target_offset: {x: -100, z: -50}

  # Tira LED
  - entity_id: 'light.kitchen_strip'
    room: 'kitchen'
    type: 'light'
    light_type: 'strip'
    length: 200
    rot: 90

  # Sensor de temperatura
  - entity_id: 'sensor.temp_living'
    room: 'living'
    type: 'sensor'

  # Cámara (FOV con gradiente de transparencia en 2D y 3D)
  - entity_id: 'camera.backyard'
    room: 'living'
    type: 'camera'
    x: 800
    z: 400
    target_offset: {x: 200, z: 200}
    fov: 45
    fov_range: 800
```

**Defaults por tipo:**
- `light`: x=100cm, z=100cm, height_offset=0.8
- `camera`: x=50cm, z=50cm, height_offset=0.9
- `sensor`: x=150cm, z=75cm, height_offset=0.5
- `switch`: x=120cm, z=20cm, height_offset=0.4

## 🏗️ Arquitectura

### Estructura de Archivos

```
src/
├── main.js                      # FloorplanCard (multi-piso, lazy-load 3D)
├── constants.js                 # Dimensiones, colores, temas, floor defaults
├── mockData.js                  # Datos demo para desarrollo local
├── components/
│   ├── floorplan-view-2d.js    # Vista 2D (SVG)
│   └── floorplan-view-3d.js    # Vista 3D (Three.js, 744 líneas)
├── scene/                       # Módulos 3D extraídos
│   ├── SceneBuilder.js          # Geometrías: rooms, walls, entities, multi-floor stacking
│   ├── LightingManager.js       # Sun, ambient, entity lights, temas
│   ├── WallManager.js           # Transparencia de muros por obstrucción
│   └── CameraManager.js         # Centering, órbita, transiciones suaves
└── utils/
    ├── configResolver.js        # Resolución de config, normalización floors[]
    ├── floorplanLogic.js        # Lógica pura compartida 2D/3D (6 funciones)
    ├── filterUtils.js           # Clasificación y filtrado de entidades
    ├── luts.js                  # LUTs de color (temperatura, humedad, CO2)
    ├── cameraDirection.js       # Dirección de cámaras con target_offset/rot
    ├── helpers.js               # Proyección geométrica para detección de muros
    └── icons.js                 # Iconos SVG

editor/
├── editor-app.js                # App principal del editor visual
├── constants.js                 # Constantes del editor
├── components/
│   ├── editor-toolbar.js        # Ribbon toolbar con selector de pisos
│   ├── editor-canvas.js         # Canvas Konva con layers
│   ├── editor-sidebar.js        # Sidebar: Properties / YAML / Preview
│   ├── properties-panel.js      # Panel de propiedades con info de piso
│   ├── yaml-panel.js            # Editor YAML con CodeMirror 6
│   ├── preview-panel.js         # Preview embebido de la tarjeta
│   └── editor-statusbar.js      # Barra de estado
├── state/
│   ├── editor-store.js          # Store reactivo con multi-floor management
│   └── history.js               # Undo/redo stack
├── canvas/layers/               # Capas Konva (room, door, window, entity, grid, bg)
├── tools/                       # Herramientas (select, room, door, window, entity)
└── utils/
    ├── yaml-parser.js           # YAML→config (flat y multi-floor)
    ├── yaml-serializer.js       # Config→YAML (flat y multi-floor)
    ├── mock-hass.js             # Mock HA states para preview
    ├── auto-save.js             # Persistencia localStorage + IndexedDB
    ├── snap.js                  # Grid snap + smart snap
    ├── hit-test.js              # Hit detection con prioridad
    ├── geometry.js              # pointInPolygon, findContainingRoom
    └── wall-detector.js         # Detección de muro más cercano
```

### Sistema de Coordenadas

- **Unidad base**: 1 unidad = 1 centímetro
- **Ejes**: X horizontal, Z profundidad, Y altura
- **Origen**: Esquina inferior izquierda del plano
- **Rotaciones**: Grados para puertas/ventanas, radianes en Three.js

### Resolución de Configuración

El sistema aplica defaults inteligentes:
1. Centros de habitaciones calculados como centroides
2. Posiciones de entidades según tipo si no se especifican
3. Dimensiones de ventanas desde porcentajes
4. Detección automática de muros para puertas/ventanas

## 🎨 Personalización

### Modificar Dimensiones por Defecto

Edita `src/constants.js`:

```javascript
export const DIMENSIONS = {
  WALL_HEIGHT: 260,           // Altura de muros
  DOOR_WIDTH: 90,             // Ancho de puerta
  WINDOW_ELEVATION: 90,       // Altura de ventanas
  // ...
};
```

### Agregar Tipos de Entidades

Extiende en `src/utils/configResolver.js` y componentes de vista.

## 🧪 Testing

### Tests Unitarios

El proyecto usa **Vitest** para tests de utilidades puras:

```bash
# Run all tests
pnpm test

# Interactive UI with watch mode
pnpm test:ui

# Coverage report
pnpm test:coverage
```

**Módulos con tests**:

**Card** (206 tests):
- `src/utils/configResolver.js` — 48 tests (resolución de config, centros de rooms, entity positioning)
- `src/utils/filterUtils.js` — 46 tests (clasificación y filtrado de entidades)
- `src/utils/luts.js` — 57 tests (lookups de color para temperatura, humedad, CO2, air quality)
- `src/utils/helpers.js` — 26 tests (proyección geométrica para detección de muros)
- `src/utils/cameraDirection.js` — 28 tests (dirección de cámaras con target_offset y rot)
- `src/tests/smoke.test.js` — 1 test (sanity check)

**Editor** (216 tests):
- `editor/utils/geometry.test.js` — 24 tests (pointInPolygon, findContainingRoom con edge cases)
- `editor/utils/snap.test.js` — 32 tests (snapToGrid, smartSnap con axis alignment)
- `editor/utils/wall-detector.test.js` — 23 tests (findNearestWall, projection, rotation)
- `editor/utils/hit-test.test.js` — 46 tests (hit detection con priority ordering)
- `editor/utils/yaml-parser.test.js` — 27 tests (YAML→config parsing, validation, defaults)
- `editor/utils/yaml-serializer.test.js` — 20 tests (config→YAML serialization, roundtrip)
- `editor/state/history.test.js` — 44 tests (undo/redo stack, maxSize, serialization)

**Total**: **422 tests** ✅ all passing

### Testing de Integración

Para probar la tarjeta en Home Assistant:

```bash
npm run build
# Copia dist/floorplan-card.js a tu instalación de HA
# Recarga la página de Lovelace
```

## 📝 Changelog

### v1.3.0 (2026-02-18)

**Multi-Piso:**
- Multi-floor support en card y editor con `floors[]`, `elevation`, `height` por piso
- Vista 3D con stacking vertical y toggle "Show All Floors"
- Ceiling slabs entre pisos, pisos inactivos con opacidad reducida
- Migración automática single→multi al agregar segundo piso

**Editor Visual:**
- Selector de pisos en toolbar: dropdown, agregar, duplicar, eliminar
- Properties panel: edición de nombre/elevación/altura por piso
- Mover rooms entre pisos desde el properties panel
- YAML parser/serializer multi-floor con funciones reutilizables
- Preview panel embebido con `<floorplan-card>` en tiempo real
- Mock entity states editables (toggles para luces, inputs para sensores)
- Auto-save persiste `currentFloorIndex`

**Deuda técnica (Etapa 0):**
- `floorplan-view-3d.js` modularizado: 4 módulos en `src/scene/` (-56% líneas)
- Lógica compartida 2D/3D extraída a `floorplanLogic.js`
- Lazy-load de Three.js via `import()` dinámico

### v1.2.0 (2026-02-12)

**Configuración:**
- ✅ `open_walls` sustituye `walls`: índices de segmentos a dejar abiertos (más simple para terrazas/balcones)
- ✅ Soporte multi-piso: `levels`, `floors[]`, selector de piso en header
- ✅ Puertas y ventanas: `entities` (array) para varias entidades por elemento. Legacy `entity_id` compatible
- ✅ Documentación: `docs/CONFIG_FORMAT.md` (flujo, esquema), `config.example.yaml`, `floorplan-home.yaml`

**Clima:**
- ✅ Habitaciones con `open_walls` y sin sensor temp → tratadas como exterior en capa climate

### v1.1.0 (2026-02-12)

**Vista 2D:**
- ✅ Zoom con rueda de ratón y pinch de dos dedos
- ✅ Pan por arrastre (doble clic para resetear vista)
- ✅ **Selección de habitaciones**: corrección de `setPointerCapture` — se llama solo al detectar pan (superar umbral de arrastre), permitiendo que los clics en paths lleguen correctamente y se seleccionen las habitaciones

**Vista 3D:**
- ✅ Compás interactivo (esquina inferior izquierda): rotación según azimut y `north_offset`, clic en N/S/E/W para posicionar cámara
- ✅ Centro y zoom automático al seleccionar habitación (cámara encima del centro)
- ✅ Transparencia de muros: habitaciones no seleccionadas y muros que tapan la vista al 5%
- ✅ Distinción clic vs arrastre para no seleccionar al orbitar
- ✅ Zoom del usuario preservado cuando no hay transición activa

**Común:**
- ✅ Oscurecimiento de habitaciones no seleccionadas (2D: opacity 0.35, 3D: existente reforzado)
- ✅ Constantes centralizadas en `constants.js` (dimensiones, colores, tema, compás, etc.)
- ✅ Corrección de `north_offset` para dirección del compás

### v1.0.0 (2026-02-12)

**Características principales:**
- ✅ Visualización 2D/3D con Three.js
- ✅ Sistema de unidades en centímetros
- ✅ Integración completa con entidades HA
- ✅ Puertas con estado dinámico y dirección de apertura
- ✅ Ventanas con configuración por porcentajes
- ✅ Habitaciones con muros opcionales (terrazas/balcones)
- ✅ Posicionamiento relativo de entidades
- ✅ Defaults inteligentes por tipo
- ✅ Centrado automático de modelo 3D
- ✅ Órbita elíptica para modelos asimétricos
- ✅ Sistema de capas (lights/climate)
- ✅ Soporte para temas claro/oscuro

**Optimizaciones:**
- Detección mejorada de puertas en muros compartidos (tolerancia 20cm)
- Cortes automáticos de puertas en muros en vista 2D
- Actualización en tiempo real de estados de puertas

## 📄 Licencia

[MIT](LICENSE)

## 🤝 Contribuciones

Las contribuciones son bienvenidas. Por favor abre un issue primero para discutir cambios mayores.

## 👤 Autor

GitHub: [@ajroas](https://github.com/ajroas)
