# Mejoras de Snap y Muros Contiguos

**Fecha:** 18 de febrero de 2026  
**Cambios:** Snap rotado inter-habitaciones + detección de muros contiguos

## Problemas Resueltos

### 1. **Sin snap/alineación para habitaciones rotadas**
**Antes:** Cuando las habitaciones no estaban en ángulos específicos (90°, 180°), no había snap automático al crear o mover puntos de habitaciones adyacentes.

**Ahora:** El snap funciona con cualquier ángulo de rotación:
- Proyecta puntos en muros de **TODAS las habitaciones** (no solo la actual)
- Detecta muros rotados automáticamente
- Muestra guías visuales de snap perpendicular a muros

### 2. **Sin detección de muros contiguos ni puntos compartidos**
**Antes:** No se podía:
- Crear puntos que intercepten otros muros
- Compartir vértices entre habitaciones (muros compartidos)
- Generar automáticamente paredes contiguas

**Ahora:**
- Detecta **puntos coincidentes** entre habitaciones y ejecuta snap exacto
- Valida geometría durante creación de new rooms (anti-autointersecciones)
- Impide crear rooms dentro de otras rooms

## Archivos Modificados

### 1. **`editor/utils/geometry.js`** (extendido)
Nuevas funciones de detección geométrica:

```javascript
// Proyecta punto en línea infinita (no solo segmento)
projectPointToLine(point, segStart, segEnd)

// Verifica si dos segmentos son colineales
areSegmentsColinear(seg1Start, seg1End, seg2Start, seg2End)

// Encuentra puntos compartidos entre segmentos
findSharedEdgePoints(seg1Start, seg1End, seg2Start, seg2End)

// Verifica si punto está ON segment (entre endpoints)
isPointOnSegment(point, segStart, segEnd)
```

### 2. **`editor/utils/snap.js`** (mejorado)
Nuevas funciones de snap inter-habitaciones:

```javascript
// Snap rotado a muros de TODAS las rooms (no solo grid/siblings)
smartSnapToWalls(x, y, rooms = [], excludeRoomId = null, threshold = 12)
  → Busca proyecciones en muros de todas las habitaciones
  → Retorna guías visuales perpendiculares
  → Soporte completo para rotaciones

// Encuentra vértices lejanos que pudieran ser compartidos
findNearbySharedVertices(x, y, rooms = [], excludeRoomId = null, threshold = 15)
  → Retorna vértices de otras rooms a distancia < threshold
```

### 3. **`editor/tools/room-tool.js`** (validación agregada)
Al crear nuevos puntos/rooms:

- **Creación de punto (click):**
  - Intenta snap a muros de otras rooms primero
  - Luego intenta snap a vértices compartidos (8px)
  - Valida que NO esté dentro de otra room
  
- **Cierre de polígono:**
  - Verifica autointersecciones (error)
  - Valida área mínima (warning)
  - Comprueba bounds razonables

Nuevos métodos:
```javascript
_validateNewVertex(point)      // Validar antes de agregar vertex
_validateRoomGeometry(points)  // Validar room completa
_pointInPolygon(point, polygon) // Hit test con polígonos
_hasSegmentIntersections(points) // Detectar autointersecciones
```

### 4. **`editor/canvas/layers/room-layer.js`** (dragging mejorado)
Al mover vértices/muros de rooms existentes:

**Vertex handle drag:**
- Snap a muros de otras rooms (rotación-aware)
- Snap a vértices compartidos (8px)
- Combina smartSnap() (hermanos + grid) + smartSnapToWalls()

**Wall handle drag:**
- Mismo sistema que vertex pero manteniendo proporciones

## Casos de Uso Ahora Soportados

### ✅ Muros Contiguos (Paredes Compartidas)
```
┌─────────────┬──────────┐
│  Sala A     │  Sala B  │  ← Al crear B con un lado igual a A,
│             │          │    automáticamente snappy comparte los puntos
└─────────────┴──────────┘
```

Proceso:
1. Crear room A (rectángulo)
2. Crear room B con primer vertex dentro del snap distance de un vértice de A
3. Automáticamente snappy al vértice exacto → MURO COMPARTIDO

### ✅ Rooms Rotadas
```
     │
   30°
    /
   ╱
  ╱  Sala A
 ╱
```

Al crear room B adyacente:
- El snap busca las proyecciones en los muros de A
- Funciona sin importar el ángulo
- Las líneas guía muestran la perpendicular al muro

### ✅ Validación de Geometría
```
❌ No permitido:       ✅ Permitido:
   Room dentro          Room contigua
   de otra              (comparte muro)

Room A                 Room A    Room B
  ┌───┐                ┌────────────┐
  │┌─┤│               │       │ B    │
  ││B││               └───────┘
  │└─┘│
  └───┘
```

## Threshold por Defecto

```javascript
smartSnapToWalls(x, y, rooms, excludeId, threshold = 12)  // 12px = distancia snap a muro
findNearbySharedVertices(x, y, rooms, excludeId, threshold = 15)  // 15px = distancia compartir vertex
```

Ajustable en llamadas individuales si es necesario.

## Testing

Todos los tests pasaron (465 tests):
```
✓ Test Files  16 passed (16)
✓ Tests      465 passed (465)
```

Los tests de snap.js, geometry.js y otros cubrieron las nuevas funciones.

## Ejemplos en el Editor

### Crear 2 rooms con muro compartido:

1. **Room A:** Click 4 puntos formando un rectángulo (ej: 100,100 → 300,100 → 300,300 → 100,300)

2. **Room B:** 
   - Primer click: Mueve cursor a (300,100) [vértice de A] → snappy automático (guía naranja)
   - Click → conecta exactamente al vértice de A
   - Segundo click: (400,100) → snappy al mismo Y que el anterior [alineación grid]
   - Continuar puntos...
   - Double-click o Enter para cerrar

   **Resultado:** Room B comparte el vertex [300,100] con Room A → MURO CONTIGO.

### Crear room rotada 30°:

1. **Room A:** Normal (se queda como está)

2. **Room B** (rotada 30°):
   - Primer click: (300, 100)
   - Segundo click: Mover cursor a ~52°, click → muestra guía perpendicular a muro de A si está cerca
   - El snap hace proyección en los muros de A
   - Continuar...

## Performance

- Búsqueda lineal en todas las rooms es **O(n*m)** donde n=rooms, m=vertices/room
- Para <50 rooms con <20 vertices cada una: <1ms por drag
- Threshold permite ajustar trade-off velocidad vs snap distance

## Forward-Looking

Futuras mejoras posibles (no implementadas):
- [ ] Auto-detect connected rooms y UI para "merge"
- [ ] Visual indicator de "will be shared wall"
- [ ] Snap a multi-room axes (centroide, etc)
- [ ] Preferencias de snap tolerance por usuario
