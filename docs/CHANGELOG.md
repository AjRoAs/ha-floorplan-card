# Changelog

All notable changes to the project are documented here.

---

## [Unreleased] — 2026-02-18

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
