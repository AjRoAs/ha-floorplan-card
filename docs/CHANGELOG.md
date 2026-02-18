# Changelog

All notable changes to the project are documented here.

---

## [Unreleased] — 2026-02-18

### Config schema — Separación plano / entidades (v1.4)

- **Nuevo schema**: Los datos arquitectónicos se mueven bajo la clave `floorplan:` en el YAML de la tarjeta. Las entidades HA permanecen al nivel raíz. Sin backward compatibility.
- **`src/utils/configResolver.js`**: Lee `config.floorplan.rooms/doors/windows/floors`. En multi-floor, entidades del card level se distribuyen automáticamente al piso correcto por `room` membership.
- **`src/main.js`**: `setConfig()` y `getStubConfig()` actualizados al nuevo schema.
- **`src/mockData.js`**: `MOCK_CONFIG` y `MOCK_CONFIG_MULTI_LEVEL` reestructurados.
- **`editor/utils/yaml-parser.js`**: Acepta card YAML con `floorplan:` wrapper y floorplan-only YAML (sin wrapper) mediante fallback.
- **`editor/utils/yaml-serializer.js`**: `configToYaml()` genera `floorplan:` key; nueva función `configToFloorplanYaml()` exporta solo arquitectura.
- **Tests**: Todos los tests de card y editor actualizados al nuevo schema. Añadidos 5 tests nuevos de yaml-parser cubriendo el formato `floorplan:`.

### Editor — Importadores de planos externos

- **`editor/importers/sh3d-importer.js`**: Importa Sweet Home 3D (`.sh3d`). Extrae rooms desde `<room>` y puertas/ventanas desde `<doorOrWindow>` (heurística por altura). Convierte colores SH3D a `#RRGGBB`. 12 tests.
- **`editor/importers/dxf-importer.js`**: Importa DXF (`.dxf`). `LWPOLYLINE` cerradas → rooms; `INSERT` con nombre `door`/`window` → aperturas. Auto-detecta `$INSUNITS` y convierte a cm (mm/cm/m/pulgadas/pies). 10 tests.
- **`editor/importers/svg-importer.js`**: Importa SVG (`.svg`, sin deps externas). `<polygon>` y `<path Z>` → rooms con Y-flip. `<rect id="door...">` / `class="window..."` → aperturas. Soporta `scaleFactor` y `viewBox`. 14 tests.
- **`editor/importers/importer-registry.js`**: Dispatcher por extensión de archivo que devuelve `{ config, errors }` compatible con el flujo existente de import/merge.
- **`editor/components/editor-toolbar.js`**: `_importYaml` usa el registry; `input.accept` ampliado a `.yaml,.yml,.txt,.sh3d,.dxf,.svg`.
- **`docs/CONFIG_FORMAT.md`**: Reescrito para documentar el nuevo schema y tabla de importadores.
- **Deps**: `jszip@3.10.1`, `dxf-parser@1.1.2` añadidas.

---

### Editor — Etapa 4 (extras)

#### Import

- **Import parcial (merge)**: Al importar YAML (toolbar o drag-and-drop) se muestra un modal con **Reemplazar todo** o **Combinar** (añade habitaciones/entidades del archivo al diseño actual). La opción Combinar evita sobrescribir el trabajo existente.

#### YAML

- **Indicador de sync en pestaña YAML**: Punto de color en la pestaña "YAML" del sidebar: verde (sincronizado), amarillo (escribiendo o con avisos), rojo (error de parseo). Permite ver el estado sin abrir el panel.

#### Escala

- **Calibración de escala**: En la pestaña Piso, botón **Calibrar**. Se hace clic en dos puntos del canvas sobre una medida conocida (p. ej. un muro) y se introduce la longitud real en cm. El factor se aplica a la barra de escala del status bar y a todas las coordenadas exportadas en YAML (rooms, doors, windows, entities). Útil cuando se trabaja sobre un plano escaneado o imagen sin escala.

#### Multi-piso e imagen de fondo

- **Múltiples imágenes por piso**: Cada piso tiene su propia imagen de fondo. Al cambiar de piso se guarda la imagen del piso actual y se carga la del piso seleccionado. Al duplicar un piso se copia también su imagen. La estructura `floors[].backgroundImage` se mantiene en el store (persistencia en IndexedDB sigue siendo por sesión para la imagen actual).

#### Preview

- **Click-to-select bidireccional**: En la pestaña Preview (vista 2D), al hacer clic en una habitación, puerta, ventana o entidad se selecciona el mismo elemento en el editor. La selección del editor se resalta en el preview (borde azul). Facilita localizar elementos entre vista previa y lienzo.

### Card (src)

- **Evento `floorplan-select`**: La vista 2D emite `floorplan-select` con `{ type, id?, index? }` para room, door, window y entity, permitiendo integración con el editor u otros consumidores.
- **Propiedad `selection`**: El card acepta una propiedad opcional `selection` que se pasa a la vista 2D como `editorSelection` para resaltar el elemento seleccionado (p. ej. desde el editor).

### Interno

- Store: `config.scale_factor`, `ui.calibrationMode`, `ui.calibrationPoints`, `ui.importPending`; `mergeConfig(imported)`; cada piso con `backgroundImage`.
- YAML serializer: todas las medidas se multiplican por `scale_factor` en la exportación.
- i18n: claves para import (replace, merge, cancel), calibración y mensajes del editor.

---

## Referencia anterior

Para historial de etapas 0–3 (deuda técnica, imagen de fondo, edición avanzada, multi-piso y preview), ver [TODO.md](TODO.md).
