export const es = {
  // ── Common ───────────────────────────────────────────────────────────────
  'common.on': 'ON',
  'common.off': 'OFF',
  'common.na': 'N/D',
  'common.cancel': 'Cancelar',
  'common.delete': 'Eliminar',
  'common.name': 'Nombre',
  'common.color': 'Color',
  'common.type': 'Tipo',
  'common.visible': 'Visible',
  'common.hidden': 'Oculto',
  'common.locked': 'Bloqueado',
  'common.unlocked': 'Desbloqueado',
  'common.opacity': 'Opacidad',
  'common.rotation': 'Rotación',
  'common.width': 'Ancho',
  'common.height': 'Alto',
  'common.scale': 'Escala',
  'common.angle': 'Ángulo',
  'common.free': 'Libre',
  'common.info': 'Info',
  'common.copy': 'Copiar',

  // ── Common: Floors ───────────────────────────────────────────────────────
  'common.floor.ground': 'Planta Baja',
  'common.floor.single': 'Planta única',
  'common.floor.name': 'Piso {index}',
  'common.floor.copy': '{name} (copia)',

  // ── Common: Entity types ─────────────────────────────────────────────────
  'common.entityType.light': 'Luz',
  'common.entityType.climate': 'Clima',
  'common.entityType.sensor': 'Sensor',
  'common.entityType.camera': 'Cámara',
  'common.entityType.switch': 'Interruptor',
  'common.entityType.cover': 'Persiana',
  'common.entityType.other': 'Otro',

  // ── Common: Sensor types ─────────────────────────────────────────────────
  'common.sensor.temperature': 'Temperatura',
  'common.sensor.humidity': 'Humedad',
  'common.sensor.airQuality': 'Calidad aire',
  'common.sensor.co2': 'CO₂',
  'common.sensor.motion': 'Movimiento',
  'common.sensor.occupancy': 'Ocupación',

  // ── Card ─────────────────────────────────────────────────────────────────
  'card.description': 'Plano arquitectónico interactivo 2D/3D con entidades en tiempo real',
  'card.name': 'Floorplan Card',
  'card.tab.devices': 'Dispositivos',
  'card.tab.heatmap': 'Heatmap',
  'card.label.sensor': 'Sensor:',
  'card.toggle': 'Alternar',
  'card.noDevices': 'Sin dispositivos configurados.',
  'card.loading3d': 'Cargando vista 3D…',
  'card.showAllFloors': 'Mostrar todos los pisos apilados',
  'card.showActiveFloor': 'Mostrar solo el piso activo',
  'card.allFloors': 'Todos',

  // ── Card: Errors ─────────────────────────────────────────────────────────
  'card.error.configRequired': 'Floorplan Card: configuración requerida.',
  'card.error.roomsRequired': "Floorplan Card: se requiere 'rooms' o 'floors[]' en la configuración.",
  'card.error.noConfig': 'Floorplan Card: sin configuración.',
  'card.error.webglNotSupported': 'WebGL no soportado en este dispositivo. Por favor usa la vista 2D.',

  // ── Editor: Toolbar ──────────────────────────────────────────────────────
  'editor.title': 'Editor de Plano',
  'editor.toolbar.undo': 'Deshacer',
  'editor.toolbar.redo': 'Rehacer',
  'editor.toolbar.undoTip': 'Deshacer (Ctrl+Z)',
  'editor.toolbar.redoTip': 'Rehacer (Ctrl+Shift+Z)',
  'editor.toolbar.import': 'Importar',
  'editor.toolbar.importTip': 'Importar YAML',
  'editor.toolbar.export': 'Exportar',
  'editor.toolbar.exportTip': 'Exportar YAML',
  'editor.toolbar.exportPng': 'PNG',
  'editor.toolbar.exportPngTip': 'Exportar canvas como imagen PNG',
  'editor.toolbar.new': 'Nuevo',
  'editor.toolbar.newTip': 'Nuevo proyecto',

  // ── Editor: Tabs ─────────────────────────────────────────────────────────
  'editor.tab.floor': 'Piso',
  'editor.tab.room': 'Habitación',
  'editor.tab.entities': 'Entidades',

  // ── Editor: Tools ────────────────────────────────────────────────────────
  'editor.tool.select': 'Seleccionar',
  'editor.tool.selectTip': 'Seleccionar (1)',
  'editor.tool.room': 'Dibujar',
  'editor.tool.roomTip': 'Dibujar nueva habitación (2)',
  'editor.tool.door': 'Puerta',
  'editor.tool.doorTip': 'Colocar Puerta (3)',
  'editor.tool.window': 'Ventana',
  'editor.tool.windowTip': 'Colocar Ventana (4)',
  'editor.tool.entity': 'Entidad',
  'editor.tool.entityTip': 'Colocar Entidad (5)',
  'editor.tool.aesthetic': 'Muebles',
  'editor.tool.aestheticTip': 'Colocar Mueble (6)',

  // ── Editor: Groups ───────────────────────────────────────────────────────
  'editor.group.cursor': 'Cursor',
  'editor.group.floors': 'Pisos',
  'editor.group.gridSnap': 'Grilla & Snap',
  'editor.group.history': 'Historial',
  'editor.group.file': 'Archivo',
  'editor.group.background': 'Fondo',
  'editor.group.room': 'Habitación',
  'editor.group.editing': 'Edición',
  'editor.group.openings': 'Aberturas',
  'editor.group.settings': 'Ajustes',
  'editor.group.place': 'Colocar',
  'editor.group.types': 'Tipos',
  'editor.group.selectionLayer': 'Capa de Seleccion',

  // ── Editor: Floor selector ───────────────────────────────────────────────
  'editor.floor.label': 'Piso',
  'editor.floor.add': 'Piso',
  'editor.floor.addTip': 'Agregar nuevo piso',
  'editor.floor.duplicate': 'Duplicar',
  'editor.floor.duplicateTip': 'Duplicar piso actual',
  'editor.floor.remove': 'Eliminar',
  'editor.floor.removeTip': 'Eliminar piso actual',
  'editor.floor.confirmRemove': '¿Eliminar "{name}"? Los rooms y entidades de este piso se perderán.',

  // ── Editor: Grid & Snap ──────────────────────────────────────────────────
  'editor.grid.toggle': 'Grilla',
  'editor.grid.toggleTip': 'Alternar grilla (G)',
  'editor.snap.toggle': 'Snap',
  'editor.snap.toggleTip': 'Alternar snap (S)',
  'editor.grid.sizeTip': 'Tamaño de grilla (cm)',
  'editor.grid.sizeLabel': 'Tamaño (cm)',
  'editor.angle.tip': 'Restricción de ángulo',
  'editor.angle.wallTip': 'Restricción de ángulo para muros',

  // ── Editor: File ─────────────────────────────────────────────────────────
  'editor.file.importYaml': 'Importar YAML...',
  'editor.file.importYamlTip': 'Importar archivo YAML',
  'editor.file.newProject': 'Nuevo Proyecto',
  'editor.file.newProjectTip': 'Limpiar canvas',
  'editor.file.clearConfirm': '¿Limpiar el canvas y comenzar un proyecto nuevo?',

  // ── Editor: Background ───────────────────────────────────────────────────
  'editor.bg.import': 'Imagen',
  'editor.bg.importTip': 'Importar imagen de referencia',
  'editor.bg.visibleTip': 'Alternar visibilidad del fondo',
  'editor.bg.lockTip': 'Bloquear posición',
  'editor.bg.unlockTip': 'Desbloquear para mover/redimensionar',
  'editor.bg.opacityTip': 'Opacidad del fondo',
  'editor.bg.clear': 'Limpiar',
  'editor.bg.clearTip': 'Eliminar imagen de fondo',

  // ── Editor: Edit points ──────────────────────────────────────────────────
  'editor.edit.editing': 'Editando',
  'editor.edit.edit': 'Editar',
  'editor.edit.points': 'Puntos',
  'editor.edit.editTip': 'Editar vértices y muros arrastrando',
  'editor.edit.exit': 'Salir',
  'editor.edit.exitTip': 'Salir del modo edición (Esc)',

  // ── Editor: Stats ────────────────────────────────────────────────────────
  'editor.stats.full': '{rooms} hab. · {doors} puertas · {windows} ventanas · {entities} entidades',
  'editor.stats.rooms': '{rooms} hab. · {doors} puertas · {windows} ventanas',
  'editor.stats.entities': '{entities} entidades en {rooms} habitaciones',

  // ── Editor: Selection layers ────────────────────────────────────────────
  'editor.selection.structure': 'Muros/Vertices',
  'editor.selection.structureTip': 'Seleccionar rooms (o vertices en modo edicion)',
  'editor.selection.openings': 'Puertas/Ventanas',
  'editor.selection.openingsTip': 'Seleccionar puertas y ventanas',
  'editor.selection.entities': 'Entidades',
  'editor.selection.entitiesTip': 'Seleccionar entidades',
  'editor.selection.aesthetics': 'Muebles',
  'editor.selection.aestheticsTip': 'Seleccionar muebles y elementos decorativos',

  // ── Editor: Layers panel ────────────────────────────────────────────────
  'editor.layers.title': 'Capas',
  'editor.layers.select': 'Seleccionar',
  'editor.layers.selectTip': 'Capa activa de seleccion',
  'editor.layers.visibleTip': 'Alternar visibilidad',
  'editor.layers.lockTip': 'Alternar bloqueo',

  // ── Editor: Multi-select actions ───────────────────────────────────────
  'editor.multi.duplicateTip': 'Duplicar seleccion (Ctrl+D)',
  'editor.multi.deleteTip': 'Eliminar seleccion (Del)',

  // ── Editor: Import dialog ────────────────────────────────────────────────
  'editor.import.confirm': '¿Importar "{filename}"?\n\n{summary}',
  'editor.import.title': 'Importar "{filename}"',
  'editor.import.replace': 'Reemplazar todo',
  'editor.import.merge': 'Combinar (añadir al actual)',
  'editor.import.cancel': 'Cancelar',
  'editor.calibrate.label': 'Calibrar',
  'editor.calibrate.tip': 'Trazar una línea sobre una medida conocida e indicar la longitud real (cm)',
  'editor.calibrate.title': 'Calibración de escala',
  'editor.calibrate.prompt': 'Longitud real de este segmento (cm):',
  'editor.calibrate.apply': 'Aplicar',
  'editor.calibrate.cancel': 'Cancelar',
  'editor.import.parseFailed': 'No se pudo parsear el YAML:',
  'editor.import.error': 'Error al importar archivo:',
  'editor.import.unknownError': 'Error desconocido',

  // ── Editor: Properties ───────────────────────────────────────────────────
  'editor.props.globalConfig': 'Configuración Global',
  'editor.props.title': 'Título',
  'editor.props.northOffset': 'Offset Norte (grados)',
  'editor.props.floor': 'Piso',
  'editor.props.elevation': 'Elevación (cm)',
  'editor.props.heightCm': 'Altura (cm)',
  'editor.props.bgImage': 'Imagen de Fondo',
  'editor.props.bgLockedHint': 'La imagen está fija. Desmarca para mover/redimensionar.',
  'editor.props.bgUnlockedHint': 'Arrastra la imagen para reposicionar. Arrastra esquinas para redimensionar.',
  'editor.props.xCm': 'X (cm)',
  'editor.props.zCm': 'Z (cm)',
  'editor.props.rotDeg': 'Rotación (°)',
  'editor.props.moveFloorHint': 'Mover esta habitación (con sus entidades) a otro piso.',

  // ── Editor: Room properties ──────────────────────────────────────────────
  'editor.props.room': 'Habitación',
  'editor.props.roomId': 'ID',
  'editor.props.dimensions': 'Dimensiones',
  'editor.props.deleteRoom': 'Eliminar Habitación',

  // ── Editor: Vertex/Wall sub-panel ────────────────────────────────────────
  'editor.props.vertex': 'Vértice #{index}',
  'editor.props.wallBefore': 'Muro anterior',
  'editor.props.wallAfter': 'Muro siguiente',
  'editor.props.deleteVertex': 'Eliminar Vértice',
  'editor.props.wall': 'Muro #{index}',
  'editor.props.length': 'Largo',
  'editor.props.from': 'Desde',
  'editor.props.to': 'Hasta',
  'editor.props.openWall': 'Muro abierto (sin pared física)',
  'editor.props.closedWall': 'Muro cerrado',
  'editor.props.openWallHint': 'Los muros abiertos no tienen barrera física (terrazas, balcones, áreas abiertas).',
  'editor.props.insertVertex': 'Insertar Vértice Aquí',

  // ── Editor: Multi-selection ──────────────────────────────────────────────
  'editor.props.multiSelection': 'Multi-Selección',
  'editor.props.multiCount': '{vertices} vértices, {walls} muros seleccionados',
  'editor.props.deleteSelected': 'Eliminar Selección',
  'editor.props.clearSelection': 'Limpiar Selección',
  'editor.props.multiHint': 'Arrastra un handle seleccionado para mover todos. Presiona Delete para eliminar.',

  // ── Editor: Points editor ────────────────────────────────────────────────
  'editor.props.vertices': 'Vértices ({count})',
  'editor.props.verticesHint': 'Click en un handle para seleccionar. Dbl-click vértice=eliminar, dbl-click muro=agregar.',
  'editor.props.walls': 'Muros ({count})',
  'editor.props.wallOpen': '(abierto)',

  // ── Editor: Aesthetic properties ────────────────────────────────────────
  'editor.props.aesthetic': 'Mueble',
  'editor.props.aestheticType': 'Tipo',
  'editor.props.aestheticWidth': 'Ancho (cm)',
  'editor.props.aestheticDepth': 'Profundidad (cm)',
  'editor.props.deleteAesthetic': 'Eliminar Mueble',
  'editor.props.name': 'Nombre',
  'editor.props.color': 'Color',

  // ── Aesthetic types ──────────────────────────────────────────────────────
  'aesthetic.type.sofa': 'Sofá',
  'aesthetic.type.bed': 'Cama',
  'aesthetic.type.table_round': 'Mesa Redonda',
  'aesthetic.type.table_rect': 'Mesa Rectangular',
  'aesthetic.type.chair': 'Silla',
  'aesthetic.type.bathtub': 'Bañera',
  'aesthetic.type.toilet': 'Inodoro',
  'aesthetic.type.sink': 'Lavabo',
  'aesthetic.type.wardrobe': 'Armario',
  'aesthetic.type.stairs': 'Escalera',
  'aesthetic.type.plant': 'Planta',
  'aesthetic.type.rug': 'Alfombra',
  'aesthetic.type.custom': 'Personalizado',

  // ── Editor: Door/Window/Entity properties ────────────────────────────────
  'editor.props.door': 'Puerta',
  'editor.props.swing': 'Apertura',
  'editor.props.swingIn': 'Adentro',
  'editor.props.swingOut': 'Afuera',
  'editor.props.deleteDoor': 'Eliminar Puerta',
  'editor.props.window': 'Ventana',
  'editor.props.windowElevation': 'Elevación',
  'editor.props.deleteWindow': 'Eliminar Ventana',
  'editor.props.entity': 'Entidad',
  'editor.props.entityId': 'ID de Entidad',
  'editor.props.xRel': 'X (rel, cm)',
  'editor.props.zRel': 'Z (rel, cm)',
  'editor.props.heightOffset': 'Offset de altura',
  'editor.props.deleteEntity': 'Eliminar Entidad',

  // ── Editor: Sidebar ──────────────────────────────────────────────────────
  'editor.sidebar.properties': 'Propiedades',
  'editor.sidebar.yaml': 'YAML',
  'editor.sidebar.preview': 'Preview',
  'editor.sidebar.elements': 'Elementos',
  'editor.sidebar.layersElements': 'Capas y Elementos',
  'editor.sidebar.rooms': 'Habitaciones',
  'editor.sidebar.doors': 'Puertas',
  'editor.sidebar.windows': 'Ventanas',
  'editor.sidebar.entities': 'Entidades',
  'editor.sidebar.noElements': 'Sin elementos',

  // ── Editor: Preview panel ────────────────────────────────────────────────
  'editor.preview.refresh': 'Actualizar',
  'editor.preview.refreshTip': 'Forzar actualización',
  'editor.preview.loading': 'Cargando tarjeta…',
  'editor.preview.mockStates': 'Estados Mock de Entidades',

  // ── Editor: YAML panel ───────────────────────────────────────────────────
  'editor.yaml.copy': 'Copiar',
  'editor.yaml.copied': '¡Copiado!',
  'editor.yaml.download': 'Descargar',
  'editor.yaml.synced': 'Sincronizado',
  'editor.yaml.typing': 'Escribiendo...',
  'editor.yaml.warnings': '{count} advertencias',
  'editor.yaml.parseError': 'Error de parseo',
  'editor.yaml.lines': '{count} líneas',

  // ── Editor: YAML lint messages ───────────────────────────────────────────
  'editor.lint.fewVertices': 'Habitación "{id}": menos de 3 vértices',
  'editor.lint.dupRoomId': 'ID de habitación duplicado: "{id}"',
  'editor.lint.unknownRoom': 'Entidad "{entityId}" referencia habitación desconocida "{room}"',
  'editor.lint.badEntityId': 'ID de entidad "{entityId}" debería ser formato "dominio.nombre"',

   // ── Editor: Statusbar ────────────────────────────────────────────────────
   'editor.status.zoomOut': 'Alejar',
   'editor.status.zoomIn': 'Acercar',
   'editor.status.fit': 'Ajustar',
   'editor.status.fitTip': 'Ajustar todo el contenido a la vista',
   'editor.status.recenter': 'Recentrar 0,0',
   'editor.status.recenterTip': 'Mover todos los puntos para que el bounding box comience en 0,0',

   // ── Door types ───────────────────────────────────────────────────────────
   'door.type.single': 'Estándar',
   'door.type.double': 'Doble',
   'door.type.swing-both': 'Vaivén',
   'door.type.folding': 'Plegable',
   'door.type.sliding': 'Corredera',
   'door.type.custom': 'Personalizada',

   // ── Window types ─────────────────────────────────────────────────────────
   'window.type.standard': 'Estándar',
   'window.type.sliding': 'Corredera',
   'window.type.picture': 'Ventanal',
   'window.type.picture-double': 'Ventanal Doble',
   'window.type.picture-triple': 'Ventanal Triple',
   'window.type.french': 'Puertaventana',
   'window.type.full-wall': 'Muro Completo',
   'window.type.casement': 'Abatible',
   'window.type.custom': 'Personalizada',

   // ── Property labels ──────────────────────────────────────────────────────
   'editor.props.doorType': 'Tipo',
   'editor.props.windowType': 'Tipo',
};
