# TODO - ha-floorplan-card

Archivo centralizado de tareas pendientes, features y mejoras del proyecto.

---

## Feature: Multi-Seleccion de Vertices y Muros

> Herramienta de seleccion en el editor que permita seleccionar varios vertices y muros para mover o eliminar.

**Contexto:** Actualmente `selection` es un solo objeto y `subSelection` permite editar un unico vertex/muro a la vez. No existe multi-seleccion, ni box-select, ni Ctrl+Click.

### Tareas

- [ ] **1. Store multi-seleccion** — Agregar `ui.multiSubSelection: []` al store con metodos `addToMultiSubSelection`, `removeFromMultiSubSelection`, `toggleMultiSubSelection`, `clearMultiSubSelection`, `isInMultiSubSelection`. Cada elemento: `{ kind: 'vertex'|'wall', roomId, index }`. (`editor/state/editor-store.js`)

- [ ] **2. Box-select (marquee)** — Click+drag en area vacia con `editPoints` activo dibuja un `Konva.Rect` punteado. Al soltar, detectar vertices/muros dentro del area y poblar `multiSubSelection`. (`editor/tools/select-tool.js`)

- [ ] **3. Modifier keys** — Ctrl+Click toggle individual, Shift+Click agregar a seleccion, click sin modificador reemplaza. Aplica a vertices y muros en modo `editPoints`. (`editor/tools/select-tool.js`)

- [ ] **4. Hit-test por area** — Nuevas funciones `hitVerticesInRect(rooms, rect)` y `hitWallsInRect(rooms, rect)` que retornen arrays de elementos dentro de un rectangulo. (`editor/utils/hit-test.js`)

- [ ] **5. Mover multiples vertices** — Arrastrar un vertex en `multiSubSelection` mueve todos los seleccionados con el mismo delta, agrupando por roomId. Respetar grid-snap. (`editor/tools/select-tool.js`)

- [ ] **6. Mover multiples muros** — Arrastrar un muro seleccionado mueve ambos endpoints de todos los muros en la seleccion. Deduplicar vertices compartidos entre muros adyacentes con un Set. (`editor/tools/select-tool.js`)

- [ ] **7. Eliminar multi-seleccion** — `deleteMultiSubSelection()`: vertices eliminados del room (min 3 vertices), muros marcados como `open_walls`. Recalcular indices afectados. (`editor/state/editor-store.js`)

- [ ] **8. Feedback visual** — Vertices multi-seleccionados en dorado, muros en cyan grueso. Marquee: borde punteado `#4A90D9`, fill semi-transparente. (`editor/canvas/layers/room-layer.js`)

- [ ] **9. Properties panel** — Detectar `multiSubSelection.length > 0`, mostrar conteo de elementos, botones mover/eliminar, ocultar campos individuales. (`editor/components/properties-panel.js`)

- [ ] **10. Shortcuts** — Ctrl+A seleccionar todo en room activo, Escape limpiar multi-seleccion, Delete eliminar multi-seleccion, Ctrl+D deseleccionar. (`editor/utils/shortcuts.js`)

- [ ] **11. Undo/redo atomico** — `pushHistory()` una vez antes de operaciones multi-vertex/multi-wall para que Ctrl+Z deshaga toda la operacion. (`editor/state/editor-store.js`, `editor/tools/select-tool.js`)

- [ ] **12. Edge cases** — Seleccion cross-room, rooms con < 3 vertices post-eliminacion, puertas/ventanas en muros eliminados, marquee fuera del canvas, performance con muchos vertices.

### Orden de implementacion

```
1 → 4 → 2 → 3 → 8 → 5 → 6 → 7 → 9 → 10 → 11 → 12
```

---

## Feature: Soporte Multi-Pisos

> Permitir crear, editar y visualizar planos con multiples pisos en el editor y la card.

**Contexto:** La card ya soporta multi-piso en lectura (`levels`, `floors[]`, selector de pisos, `getFloorConfig()`), y la vista 2D renderiza por piso correctamente. Sin embargo, el editor no puede crear ni editar configs multi-piso, el YAML parser/serializer los ignora, y la vista 3D no apila pisos verticalmente.

| Componente | Estado actual |
|---|---|
| Config (`levels`, `floors[]`) | OK — estructura definida en `configResolver` |
| Card: selector de pisos | OK — UI funcional en `main.js` |
| Card: filtrado por piso | OK — `getFloorConfig()` funciona |
| Vista 2D por piso | OK — renderiza el piso activo |
| Vista 3D vertical | Parcial — todo se renderiza en y=0, no hay apilado |
| Editor: UI de pisos | Falta — no hay selector ni gestion de pisos |
| Editor: YAML parser | Falta — no parsea `levels`/`floors[]` |
| Editor: YAML serializer | Falta — no serializa `levels`/`floors[]` |

### Tareas

#### Editor

- [ ] **1. Store: estado de pisos** — Agregar `ui.currentFloorIndex` al store. Agregar `levels` y `floors[]` al initial state de config. Metodos: `setCurrentFloor(index)`, `addFloor()`, `removeFloor(index)`, `duplicateFloor(index)`. (`editor/state/editor-store.js`)

- [ ] **2. Toolbar: selector de pisos** — Agregar al toolbar un dropdown/tabs para cambiar de piso. Botones para agregar/eliminar/duplicar piso. Mostrar nombre del piso activo (ej: "Planta Baja", "Piso 1"). (`editor/components/editor-toolbar.js`)

- [ ] **3. Canvas: filtrado por piso** — El canvas debe renderizar solo rooms/doors/windows/entities del piso activo (`currentFloorIndex`). Actualizar todas las layers (room, door, window, entity) para leer del floor actual en vez de `config.rooms` directo. (`editor/components/editor-canvas.js`, `editor/canvas/layers/*.js`)

- [ ] **4. Tools: operaciones por piso** — Las herramientas (room, door, window, entity, select) deben operar sobre el piso activo. Nuevos rooms se agregan al floor actual. Hit-test solo contra elementos del piso activo. (`editor/tools/*.js`)

- [ ] **5. Properties panel: info de piso** — Mostrar a que piso pertenece el elemento seleccionado. Opcion para mover un room a otro piso. (`editor/components/properties-panel.js`)

- [ ] **6. YAML parser multi-piso** — Parsear `levels` y `floors[]` del YAML. Si `levels > 1`, cada floor tiene su propio `rooms`, `doors`, `windows`, `entities`. Si `levels === 1` o no existe, normalizar a estructura flat (como ahora). (`editor/utils/yaml-parser.js`)

- [ ] **7. YAML serializer multi-piso** — Si `levels > 1`, serializar con estructura `floors[]`. Si solo 1 piso, serializar flat para mantener compatibilidad. (`editor/utils/yaml-serializer.js`)

#### Vista 3D

- [ ] **8. Apilado vertical de pisos** — Cada piso se renderiza a `y = floorIndex * FLOOR_HEIGHT`. Agregar constante `FLOOR_HEIGHT` (ej: 300cm). Actualizar posicion de meshes de piso, muros, techo. (`src/components/floorplan-view-3d.js`, `src/constants.js`)

- [ ] **9. Renderizar todos los pisos en 3D** — Opcion para ver todos los pisos apilados en 3D (no solo el activo). Pisos inactivos con opacidad reducida o wireframe. Control de camara para navegar verticalmente. (`src/components/floorplan-view-3d.js`)

- [ ] **10. Piso/techo entre niveles** — Renderizar una superficie de piso/techo entre pisos adyacentes. Considerar huecos para escaleras (configurable). (`src/components/floorplan-view-3d.js`)

#### Config y constantes

- [ ] **11. Constantes de piso** — Agregar a `src/constants.js`: `FLOOR_HEIGHT` (altura total de un piso, default 300cm), `FLOOR_SLAB_THICKNESS` (grosor de losa, default 20cm). Agregar a `editor/constants.js` si se necesitan en el editor. (`src/constants.js`, `editor/constants.js`)

- [ ] **12. Propiedades por piso** — Cada floor puede tener: `name` (nombre del piso), `elevation` (altura respecto al suelo, override del auto-calculo), `height` (altura de muros de ese piso, override del default). (`src/utils/configResolver.js`)

#### Edge cases

- [ ] **13. Migracion single→multi** — Si el usuario agrega un segundo piso a un config flat, migrar automaticamente rooms/doors/windows/entities existentes al primer floor.

- [ ] **14. Puertas/ventanas cross-piso** — Validar que doors/windows referencien rooms del mismo piso. Warn si un door conecta rooms de pisos distintos.

- [ ] **15. Escaleras** — Considerar estructura para definir huecos de escalera entre pisos (futuro, puede ser un tipo de room especial o un recorte en el floor slab).

### Orden de implementacion

```
11 → 1 → 6 → 7 → 2 → 3 → 4 → 5 → 8 → 9 → 12 → 10 → 13 → 14 → 15
```

---

## Feature: Preview de la Tarjeta en el Editor

> Mostrar un preview en vivo de la tarjeta `floorplan-card` dentro del editor, sincronizado con los cambios de config.

**Contexto:** El editor tiene un sidebar con dos tabs (Properties y YAML) pero no muestra como se vera la tarjeta. La card (`floorplan-card`) ya soporta inicializacion con mock data (`MOCK_HASS`) y funciona sin Home Assistant real. El editor y la card son bundles separados (distintos entry points en Vite).

| Componente | Estado actual |
|---|---|
| Card custom element (`floorplan-card`) | OK — registrado, acepta `config` y `hass` |
| Mock data (`src/mockData.js`) | OK — `MOCK_HASS` y `MOCK_CONFIG` disponibles |
| Card sin HA real | OK — maneja entities faltantes con fallbacks |
| Sidebar con tabs | OK — Properties / YAML |
| Preview en editor | Falta — no existe |

### Tareas

#### Infraestructura

- [ ] **1. Importar card en el editor** — Resolver como cargar `floorplan-card` en el build del editor. Opciones: (a) import directo de `src/main.js` en el editor bundle, (b) cargar el bundle de la card como script externo, (c) unificar builds. Evaluar impacto en tamano del bundle. (`vite.config.js`, `editor/editor-app.js`)

- [ ] **2. Mock data para preview** — Crear un modulo `editor/utils/mock-hass.js` que exporte un `MOCK_HASS` minimo (o re-exportar desde `src/mockData.js`). Debe tener estados basicos para lights (on/off), sensors (temperatura), covers, etc. para que el preview sea util.

#### UI del Preview

- [ ] **3. Panel de preview** — Agregar un tercer tab "Preview" al sidebar, o un panel separado con toggle (split-view canvas/preview). El panel contiene un `<floorplan-card>` embebido con dimensiones fijas o responsivas. (`editor/components/editor-sidebar.js` o nuevo `editor/components/preview-panel.js`)

- [ ] **4. Toggle preview** — Boton en el toolbar para mostrar/ocultar el preview. Opciones de layout: (a) tab en sidebar, (b) panel inferior, (c) split horizontal del canvas, (d) ventana flotante draggable. (`editor/components/editor-toolbar.js`)

#### Sincronizacion

- [ ] **5. Sync config → card** — Escuchar `store.addEventListener('change')` en el panel de preview. En cada cambio de config, llamar `card.setConfig(resolvedConfig)` donde `resolvedConfig` aplica `resolveConfig()` sobre la config del store. Debounce de ~200ms para evitar re-renders excesivos durante edicion. (`editor/components/preview-panel.js`)

- [ ] **6. Sync vista 2D/3D** — Respetar el toggle 2D/3D del preview independiente del canvas del editor. El usuario puede ver el canvas en modo editor mientras el preview muestra la vista 3D (o viceversa). Agregar mini-toggle 2D/3D dentro del panel de preview.

- [ ] **7. Sync piso activo** — Si multi-piso esta implementado, sincronizar el piso activo del editor con el preview, o permitir navegacion independiente dentro del preview.

#### Interactividad

- [ ] **8. Mock entity states editables** — Permitir al usuario cambiar estados de entities en el preview (ej: toggle lights, cambiar temperatura de un sensor) para ver como reacciona la tarjeta. UI simple: lista de entities con toggles/sliders. (`editor/components/preview-panel.js`)

- [ ] **9. Click-to-select bidireccional** — Click en un room/entity en el preview selecciona el mismo elemento en el canvas del editor (y viceversa, click en el editor resalta en el preview). Requiere comunicacion de eventos entre el preview y el store.

#### Extras

- [ ] **10. Preview responsive** — Permitir cambiar las dimensiones del preview para simular distintos tamanos de tarjeta en un dashboard HA (1x1, 2x2, etc). Zoom in/out del preview.

- [ ] **11. Snapshot/export** — Boton para capturar un screenshot del preview como PNG (util para documentacion o thumbnails del floorplan).

### Orden de implementacion

```
1 → 2 → 3 → 5 → 4 → 6 → 8 → 9 → 7 → 10 → 11
```

---

## Feature: Imagen de Fondo como Referencia para Trazar el Plano

> Permitir cargar una imagen (plano arquitectonico, blueprint, foto satelital) como fondo del canvas del editor para usarla como guia al trazar rooms, puertas y ventanas.

**Contexto:** El canvas del editor tiene 3 capas Konva: Grid (fondo) → Content (rooms/doors/windows/entities) → Handles (vertices/muros). No existe ninguna funcionalidad de imagen de fondo. La toolbar ya tiene un patron de importacion de archivos (YAML import con `<input type="file">`) que se puede reutilizar. Konva soporta `Konva.Image` nativo.

| Componente | Estado actual |
|---|---|
| Canvas layers (Grid → Content → Handles) | OK — estructura en `editor-canvas.js` |
| Importar archivos (patron YAML) | OK — referencia en `editor-toolbar.js` |
| `Konva.Image` | No usado — disponible en la libreria |
| Background image layer | Falta — no existe |
| Controles de opacidad/posicion | Falta — no hay UI |

### Tareas

#### Capa de imagen

- [ ] **1. BackgroundImageLayer** — Crear `editor/canvas/layers/background-image-layer.js`. Nueva capa Konva insertada entre Grid y Content. Contiene un `Konva.Image` con `listening: false`. Metodos: `setImage(url)`, `setOpacity(n)`, `setTransform(x, y, scaleX, scaleY, rotation)`, `clear()`, `show()`, `hide()`. Escucha cambios del store para actualizar.

- [ ] **2. Integrar layer en canvas** — Crear la `BackgroundImageLayer` en `editor-canvas.js` y agregarla al stage despues de GridLayer y antes de ContentLayer. Pasar stage y referencia al layer.

#### Importar imagen

- [ ] **3. Boton de importar imagen** — Agregar boton en toolbar (icono de imagen/foto) que abre un `<input type="file" accept="image/*">`. Soportar formatos: PNG, JPG, SVG, WebP. Usar `URL.createObjectURL(file)` para generar la URL local. (`editor/components/editor-toolbar.js`)

- [ ] **4. Store: estado de imagen de fondo** — Agregar al store `ui.backgroundImage: { url, visible, opacity, x, y, scaleX, scaleY, rotation, locked }` con defaults `{ url: null, visible: true, opacity: 0.3, x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, locked: true }`. Metodo `setBackgroundImage(updates)`. (`editor/state/editor-store.js`)

- [ ] **5. Cargar imagen en layer** — Al importar: crear `new Image()`, en `onload` calcular dimensiones iniciales (ajustar al viewport del canvas o mantener 1:1), actualizar store, y llamar `backgroundLayer.setImage()`. Manejar errores de carga.

#### Controles de ajuste

- [ ] **6. Panel de controles de imagen** — UI para ajustar la imagen de fondo. Puede ser: (a) seccion en Properties panel cuando no hay seleccion, (b) popover desde el boton de imagen en toolbar, o (c) mini-panel flotante. Controles: opacidad (slider 0-100%), visible (toggle), locked (toggle), escala, posicion x/y, rotacion. (`editor/components/properties-panel.js` o nuevo componente)

- [ ] **7. Slider de opacidad rapido** — Control de opacidad accesible directamente desde la toolbar (slider inline o dropdown rapido) para ajustar sin abrir el panel completo. Rango 0% (invisible) a 100% (opaco), default 30%.

- [ ] **8. Lock/unlock imagen** — Cuando `locked: true` la imagen no es interactiva (no se puede mover/escalar con mouse, `listening: false`). Cuando `locked: false`, la imagen se puede arrastrar y redimensionar directamente en el canvas con handles de esquina (similar a como funcionan las imagenes en herramientas de diseno).

#### Posicionamiento y escala

- [ ] **9. Drag para posicionar** — Con imagen unlocked: arrastrar la imagen para reposicionarla. Guardar posicion en store. Diferenciar del pan del canvas (imagen solo se mueve cuando esta unlocked y se hace click directo sobre ella).

- [ ] **10. Escalar imagen** — Con imagen unlocked: handles en las 4 esquinas para redimensionar. Mantener aspect ratio por defecto (Shift para liberar ratio). Opcion de escala numerica en el panel de controles (ej: "1 pixel = X cm" para calibrar con medidas reales).

- [ ] **11. Calibracion de escala** — Herramienta para calibrar: el usuario traza una linea sobre una medida conocida en la imagen (ej: una puerta de 90cm) e ingresa la medida real. El sistema calcula el factor de escala automaticamente. (`editor/tools/calibrate-tool.js` o dialog)

#### Persistencia

- [ ] **12. Guardar imagen en proyecto** — Decidir como persistir la imagen: (a) como data URL (base64) en el auto-save de localStorage — simple pero pesado, (b) como referencia a archivo local (se pierde al recargar), (c) guardada en IndexedDB para mayor capacidad. Recomendado: IndexedDB para la imagen + metadata en localStorage.

- [ ] **13. Exportar/importar con imagen** — Al exportar el proyecto, incluir la imagen de fondo (o advertir que no se incluye). Al importar, restaurar la imagen si esta disponible. La imagen NO se incluye en el YAML exportado (es solo referencia de editor).

#### Extras

- [ ] **14. Multiples imagenes** — Permitir mas de una imagen de referencia (ej: plano por piso si multi-piso esta implementado). Cada piso puede tener su propia imagen de fondo. Lista de imagenes en el panel de controles.

- [ ] **15. Filtros de imagen** — Opciones para mejorar visibilidad: invertir colores (util para planos oscuros), escala de grises, contraste. Aplicar con filtros CSS o Konva filters.

### Orden de implementacion

```
4 → 1 → 2 → 3 → 5 → 7 → 6 → 8 → 9 → 10 → 12 → 11 → 13 → 14 → 15
```

---

## Feature: Editor YAML Completo (Editor de Texto, Import/Export)

> Completar la implementacion de YAML en el editor: editor de texto integrado con syntax highlighting, import/export robusto, edicion bidireccional config↔YAML, y mejor manejo de errores.

**Contexto:** El panel YAML actual es un `<pre>` read-only sin syntax highlighting. El parser maneja los campos basicos pero ignora `levels`/`floors` y campos desconocidos silenciosamente. El serializer no tiene manejo de errores. Import solo via toolbar, export solo via panel YAML. No hay editor de codigo integrado (ni CodeMirror, ni Monaco). Errores se muestran con `alert()` o `console.warn`.

| Componente | Estado actual |
|---|---|
| YAML panel (sidebar tab) | Read-only `<pre>`, sin highlighting |
| Parser (`yaml-parser.js`) | Parcial — ignora `levels`/`floors`, errores basicos |
| Serializer (`yaml-serializer.js`) | Parcial — sin `levels`/`floors`, sin error handling |
| Import (toolbar) | Funcional — `alert()` en errores, warnings en consola |
| Export/Download | Solo desde panel YAML, no desde toolbar |
| Editor de texto integrado | No existe |
| Auto-save | JSON en localStorage, funcional |

### Tareas

#### Editor de texto integrado

- [ ] **1. Integrar CodeMirror 6** — Agregar `@codemirror/view`, `@codemirror/state`, `@codemirror/lang-yaml`, `@codemirror/theme-one-dark` (o similar tema oscuro). Reemplazar el `<pre>` del panel YAML con una instancia de CodeMirror. (`package.json`, `editor/components/yaml-panel.js`)

- [ ] **2. Syntax highlighting YAML** — Configurar CodeMirror con el language support de YAML, tema oscuro acorde al editor, line numbers, line wrapping, bracket matching. Font monospace consistente con el resto del editor.

- [ ] **3. Edicion bidireccional YAML → Config** — Permitir editar el YAML directamente en CodeMirror. Al detectar cambios (debounce ~500ms), parsear el YAML editado con `yamlToConfig()` y actualizar el store. Manejar el ciclo: edicion en YAML → actualiza config → actualiza canvas, sin re-triggear la actualizacion del YAML (flag `_updatingFromYaml`).

- [ ] **4. Edicion bidireccional Config → YAML** — Cuando el config cambia desde el canvas/tools (no desde YAML), regenerar el YAML con `configToYaml()` y actualizar CodeMirror sin mover el cursor del usuario. Usar `EditorView.dispatch` con transacciones para preservar scroll y cursor position.

- [ ] **5. Indicador de errores inline** — Mostrar errores de parseo directamente en CodeMirror: lineas con error resaltadas en rojo, gutter icons, tooltip con descripcion del error. Usar las extensiones de diagnostics de CodeMirror (`@codemirror/lint`). (`editor/components/yaml-panel.js`)

- [ ] **6. Indicador de estado sync** — Mostrar un indicador visual en el tab YAML: icono verde cuando YAML y config estan sincronizados, icono amarillo/rojo cuando hay errores o el YAML tiene cambios no aplicados.

#### Parser mejorado

- [ ] **7. Parser: campos faltantes** — Completar el parser para soportar todos los campos que la card reconoce: `levels`, `floors[]`, `walls` (array de indices), `center` (objeto `{x, z}`), `room.height`, entity `icon`, entity `name_override`. Documentar campos soportados. (`editor/utils/yaml-parser.js`)

- [ ] **8. Parser: validacion estricta** — Agregar validaciones de rango/tipo: `rot` entre 0-360, `w`/`h` > 0, `points` con min 3 vertices, `entity_id` con formato `domain.name`, `room.id` unico, `entity.room` referenciando un room existente. Retornar warnings vs errors (warnings no bloquean import).

- [ ] **9. Parser: preservar campos desconocidos** — En lugar de ignorar campos desconocidos, guardarlos en `_extra` para que el serializer los pueda re-emitir. Util para campos custom o de versiones futuras que el editor aun no maneja. (`editor/utils/yaml-parser.js`)

#### Serializer mejorado

- [ ] **10. Serializer: campos faltantes** — Completar para serializar `levels`, `floors[]`, `walls`, `center`, `room.height`, y todos los campos de entity que el parser reconoce. Preservar `_extra` si existe. (`editor/utils/yaml-serializer.js`)

- [ ] **11. Serializer: error handling** — Envolver en try-catch, validar config antes de serializar, retornar `{ yaml, errors }` en lugar de solo string. Manejar configs malformadas gracefully.

- [ ] **12. Serializer: formato legible** — Mejorar la salida YAML: agrupar rooms/doors/windows/entities con comentarios separadores, alinear campos, ordenar rooms por id, opcion de formato compacto vs expandido.

#### Import/Export mejorado

- [ ] **13. Export desde toolbar** — Agregar boton "Export YAML" directo en la toolbar (ademas del download en el panel YAML). Tambien agregar opcion de copiar al clipboard desde toolbar. (`editor/components/editor-toolbar.js`)

- [ ] **14. Import con preview** — Antes de aplicar un YAML importado, mostrar un dialog de preview: resumen de lo que se va a importar (N rooms, M doors, etc.), lista de warnings/errors, opcion de cancelar. No reemplazar config silenciosamente. (`editor/components/editor-toolbar.js`)

- [ ] **15. Import parcial (merge)** — Opcion de merge en lugar de replace al importar: agregar rooms/entities del YAML importado a los existentes en lugar de reemplazar todo. Util para combinar configs de distintas fuentes.

- [ ] **16. Import drag & drop** — Permitir arrastrar un archivo .yaml al canvas del editor para importarlo. Detectar drag events en el canvas container, mostrar overlay visual de drop zone. (`editor/components/editor-canvas.js`)

#### Validacion y feedback

- [ ] **17. Panel de errores** — Panel/seccion dedicada que muestra todos los warnings y errores del YAML actual: errores de sintaxis, validaciones fallidas, campos desconocidos. Clickear un error posiciona el cursor en la linea correspondiente en CodeMirror.

- [ ] **18. Validacion en tiempo real** — Validar el config continuamente (no solo al importar): rooms sin puntos, entities huerfanas (room no existe), doors/windows superpuestas, rooms con < 3 vertices. Mostrar warnings en el panel de errores y como badges en los elementos del canvas.

### Orden de implementacion

```
1 → 2 → 4 → 3 → 5 → 6 → 7 → 10 → 8 → 11 → 13 → 14 → 9 → 12 → 17 → 18 → 16 → 15
```

---

<!-- Nuevas features y tareas se agregan aqui abajo -->
