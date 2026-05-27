# Guía del Editor Visual

El editor visual permite diseñar el plano de tu casa sin escribir YAML a mano. Exporta la configuración lista para pegar en Lovelace.

---

## Acceso

```bash
pnpm dev:editor
# Abre: http://localhost:5173/editor/
```

---

## Interfaz

```
┌─────────────────────────────────────────────────────────────┐
│  [Toolbar] Herramientas · Pisos · Deshacer/Rehacer · Import │
├─────────────────────────────────┬───────────────────────────┤
│                                 │  Propiedades              │
│          Canvas                 │  ─────────────            │
│          (Konva)                │  YAML                     │
│                                 │  ─────────────            │
│                                 │  Vista previa             │
├─────────────────────────────────┴───────────────────────────┤
│  [Status] Zoom · Tamaño de grid · Escala calibrada          │
└─────────────────────────────────────────────────────────────┘
```

El borde entre canvas y sidebar es arrastrable para redistribuir el espacio.

---

## Herramientas (teclas 1–6)

| Tecla | Herramienta | Uso |
|-------|-------------|-----|
| `1` | Selección | Seleccionar, mover, eliminar elementos |
| `2` | Habitación | Dibujar polígonos de habitación |
| `3` | Puerta | Colocar puertas (snap automático a muros) |
| `4` | Ventana | Colocar ventanas (snap automático a muros) |
| `5` | Entidad | Colocar entidades HA dentro de habitaciones |
| `6` | Muebles | Colocar elementos estéticos decorativos (sin lógica HA) |

---

## Flujo de trabajo típico

### 1. Crear habitaciones

Selecciona la herramienta **Habitación** (tecla `2`).

- Haz clic para colocar cada vértice del polígono.
- Cierra el polígono haciendo clic en el primer vértice, o presiona **Enter**.
- Aparece un diálogo para asignar nombre e ID a la habitación.
- La habitación queda dibujada en el canvas.

> **Tip**: Activa el snap a grid (tecla `G`) para alinear los vértices con precisión.

### 2. Agregar puertas y ventanas

Selecciona **Puerta** (tecla `3`) o **Ventana** (tecla `4`).

- Haz clic cerca de un muro. El elemento se ajusta automáticamente al muro más cercano.
- La orientación y posición se calculan a partir de la proyección sobre el segmento de muro.
- En el panel **Propiedades** puedes ajustar ancho, alto, tipo y entidades asociadas.

### 3. Colocar entidades

Selecciona la herramienta **Entidad** (tecla `5`).

- Haz clic dentro de una habitación.
- Aparece un picker para elegir el tipo (luz, sensor, cámara, interruptor).
- La entidad queda posicionada en la habitación y aparece en el panel de propiedades para configurar `entity_id` y parámetros específicos.

### 4. Colocar muebles y elementos decorativos

Selecciona la herramienta **Muebles** (tecla `6`).

- Haz clic dentro de una habitación.
- Aparece un picker con 13 tipos (sofá, cama, mesa, silla, baño, armario, escaleras, planta, alfombra, personalizado).
- El elemento se coloca centrado en el punto de clic y queda seleccionado.
- En el panel **Propiedades** puedes cambiar tipo, dimensiones (ancho/profundidad), rotación y color.
- Los muebles se renderizan en 2D (semitransparentes) y en 3D (geometría extruida con la altura del tipo).
- No tienen `entity_id` ni estado HA — son puramente decorativos.

### 6. Revisar el YAML

Abre la pestaña **YAML** en el sidebar. El panel muestra el YAML generado en tiempo real.

- El indicador de estado (verde/amarillo/rojo) refleja si el YAML está sincronizado con el canvas.
- Puedes editar el YAML directamente; los cambios se reflejan en el canvas.
- Usa **Copiar** o **Descargar** para exportar.

### 7. Previsualizar

La pestaña **Vista previa** embebe la tarjeta real (`<floorplan-card>`) con estados mock editables.

- Los toggles de luces y sliders de sensores te permiten comprobar los gradientes heatmap y el estado visual de las entidades antes de conectar HA.
- Al hacer clic en una habitación/entidad en la vista previa, se selecciona en el canvas.

---

## Importar planos externos

En la toolbar, el botón **Importar** acepta:

| Formato | Extensión | Qué importa |
|---------|-----------|-------------|
| YAML | `.yaml` / `.yml` | Habitaciones, puertas, ventanas, entidades |
| Sweet Home 3D | `.sh3d` | Habitaciones y aperturas (puertas/ventanas) |
| DXF (AutoCAD) | `.dxf` | LWPOLYLINE cerradas → habitaciones; INSERT door/window |
| SVG | `.svg` | `<polygon>` / `<path>` → habitaciones; `<rect id="door...">` |

Al importar aparece un diálogo: **Reemplazar** (descarta el plano actual) o **Combinar** (añade al existente).

> Las entidades HA **nunca se importan** desde DXF/SVG/SH3D. Deben añadirse manualmente con la herramienta Entidad.

### Imagen de fondo

Arrastra un PNG o JPG al canvas para usarlo como referencia de trazado. En el panel de propiedades puedes ajustar opacidad, escala, rotación y posición. La imagen no se exporta al YAML.

---

## Multi-piso

En la toolbar hay un selector de pisos. Puedes:

- Cambiar entre pisos (cada piso tiene su propio canvas independiente)
- Agregar piso
- Duplicar piso
- Eliminar piso
- Editar nombre, elevación y altura de cada piso en el panel **Propiedades**

Las entidades siempre van al nivel raíz del YAML exportado; el editor las distribuye automáticamente al piso que contiene su habitación.

---

## Calibración de escala

Si importas un plano con medidas desconocidas:

1. Activa el modo **Calibración** en la barra de estado.
2. Traza una línea sobre un elemento con medida conocida (por ejemplo, una puerta de 90 cm).
3. Introduce la longitud real en cm.
4. El editor calcula el factor de escala y lo aplica al exportar el YAML.

---

## Atajos de teclado

| Atajo | Acción |
|-------|--------|
| `1`–`6` | Cambiar herramienta |
| `Ctrl+Z` | Deshacer |
| `Ctrl+Shift+Z` | Rehacer |
| `Delete` | Eliminar selección |
| `Escape` | Cancelar operación en curso |
| `G` | Alternar snap a grid |
| `S` | Alternar snap inteligente |

---

## Auto-guardado

El editor guarda automáticamente cada 5 segundos en `localStorage`. Al recargar la página, recupera el último estado. Las imágenes de fondo se persisten en IndexedDB (una imagen por piso).

Para empezar desde cero: botón **Nuevo** en la toolbar.

---

## Exportar a Home Assistant

1. Pestaña **YAML** → botón **Copiar** o **Descargar**.
2. En tu Lovelace, edita el dashboard en modo YAML.
3. Pega el contenido exportado como configuración de la tarjeta `custom:floorplan-card`.
4. Añade tus `entities:` con los `entity_id` reales de tu instalación.

```yaml
type: custom:floorplan-card
title: "Mi Casa"

# ── El editor exporta esto: ──────────────────────────────
floorplan:
  rooms:
    - id: living
      name: Salón
      color: "#e2e8f0"
      points: [[0,0],[400,0],[400,300],[0,300]]
  doors:
    - x: 400
      z: 150
      w: 90
      rot: 90

# ── Tú añades esto a mano: ───────────────────────────────
entities:
  - entity_id: light.salon_main
    room: living
    type: light
```
