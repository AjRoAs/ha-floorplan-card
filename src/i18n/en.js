export const en = {
  // ── Common ───────────────────────────────────────────────────────────────
  'common.on': 'ON',
  'common.off': 'OFF',
  'common.na': 'N/A',
  'common.cancel': 'Cancel',
  'common.delete': 'Delete',
  'common.name': 'Name',
  'common.color': 'Color',
  'common.type': 'Type',
  'common.visible': 'Visible',
  'common.hidden': 'Hidden',
  'common.locked': 'Locked',
  'common.unlocked': 'Unlocked',
  'common.opacity': 'Opacity',
  'common.rotation': 'Rotation',
  'common.width': 'Width',
  'common.height': 'Height',
  'common.scale': 'Scale',
  'common.angle': 'Angle',
  'common.free': 'Free',
  'common.info': 'Info',
  'common.copy': 'Copy',

  // ── Common: Floors ───────────────────────────────────────────────────────
  'common.floor.ground': 'Ground Floor',
  'common.floor.single': 'Single Floor',
  'common.floor.name': 'Floor {index}',
  'common.floor.copy': '{name} (copy)',

  // ── Common: Entity types ─────────────────────────────────────────────────
  'common.entityType.light': 'Light',
  'common.entityType.climate': 'Climate',
  'common.entityType.sensor': 'Sensor',
  'common.entityType.camera': 'Camera',
  'common.entityType.switch': 'Switch',
  'common.entityType.cover': 'Cover',
  'common.entityType.other': 'Other',

  // ── Common: Sensor types ─────────────────────────────────────────────────
  'common.sensor.temperature': 'Temperature',
  'common.sensor.humidity': 'Humidity',
  'common.sensor.airQuality': 'Air Quality',
  'common.sensor.co2': 'CO₂',
  'common.sensor.motion': 'Motion',
  'common.sensor.occupancy': 'Occupancy',

  // ── Card ─────────────────────────────────────────────────────────────────
  'card.description': 'Interactive 2D/3D architectural floorplan with real-time entities',
  'card.name': 'Floorplan Card',
  'card.tab.devices': 'Devices',
  'card.tab.heatmap': 'Heatmap',
  'card.label.sensor': 'Sensor:',
  'card.toggle': 'Toggle',
  'card.noDevices': 'No devices configured.',
  'card.loading3d': 'Loading 3D view…',
  'card.showAllFloors': 'Show all floors stacked',
  'card.showActiveFloor': 'Show active floor only',
  'card.allFloors': 'All',

  // ── Card: Errors ─────────────────────────────────────────────────────────
  'card.error.configRequired': 'Floorplan Card: configuration required.',
  'card.error.roomsRequired': "Floorplan Card: 'rooms' or 'floors[]' required in configuration.",
  'card.error.noConfig': 'Floorplan Card: no configuration.',
  'card.error.webglNotSupported': 'WebGL not supported on this device. Please use the 2D view.',

  // ── Editor: Toolbar ──────────────────────────────────────────────────────
  'editor.title': 'Floorplan Editor',
  'editor.toolbar.undo': 'Undo',
  'editor.toolbar.redo': 'Redo',
  'editor.toolbar.undoTip': 'Undo (Ctrl+Z)',
  'editor.toolbar.redoTip': 'Redo (Ctrl+Shift+Z)',
  'editor.toolbar.import': 'Import',
  'editor.toolbar.importTip': 'Import YAML',
  'editor.toolbar.export': 'Export',
  'editor.toolbar.exportTip': 'Export YAML',
  'editor.toolbar.exportPng': 'PNG',
  'editor.toolbar.exportPngTip': 'Export canvas as PNG image',
  'editor.toolbar.new': 'New',
  'editor.toolbar.newTip': 'New project',

  // ── Editor: Tabs ─────────────────────────────────────────────────────────
  'editor.tab.floor': 'Floor',
  'editor.tab.room': 'Room',
  'editor.tab.entities': 'Entities',

  // ── Editor: Tools ────────────────────────────────────────────────────────
  'editor.tool.select': 'Select',
  'editor.tool.selectTip': 'Select (1)',
  'editor.tool.room': 'Draw',
  'editor.tool.roomTip': 'Draw new room (2)',
  'editor.tool.door': 'Door',
  'editor.tool.doorTip': 'Place Door (3)',
  'editor.tool.window': 'Window',
  'editor.tool.windowTip': 'Place Window (4)',
  'editor.tool.entity': 'Entity',
  'editor.tool.entityTip': 'Place Entity (5)',
  'editor.tool.aesthetic': 'Furniture',
  'editor.tool.aestheticTip': 'Place Furniture (6)',

  // ── Editor: Groups ───────────────────────────────────────────────────────
  'editor.group.cursor': 'Cursor',
  'editor.group.floors': 'Floors',
  'editor.group.gridSnap': 'Grid & Snap',
  'editor.group.history': 'History',
  'editor.group.file': 'File',
  'editor.group.background': 'Background',
  'editor.group.room': 'Room',
  'editor.group.editing': 'Editing',
  'editor.group.openings': 'Openings',
  'editor.group.settings': 'Settings',
  'editor.group.place': 'Place',
  'editor.group.types': 'Types',
  'editor.group.selectionLayer': 'Selection Layer',

  // ── Editor: Floor selector ───────────────────────────────────────────────
  'editor.floor.label': 'Floor',
  'editor.floor.add': 'Floor',
  'editor.floor.addTip': 'Add new floor',
  'editor.floor.duplicate': 'Duplicate',
  'editor.floor.duplicateTip': 'Duplicate current floor',
  'editor.floor.remove': 'Remove',
  'editor.floor.removeTip': 'Remove current floor',
  'editor.floor.confirmRemove': 'Delete "{name}"? All rooms and entities on this floor will be lost.',

  // ── Editor: Grid & Snap ──────────────────────────────────────────────────
  'editor.grid.toggle': 'Grid',
  'editor.grid.toggleTip': 'Toggle grid (G)',
  'editor.snap.toggle': 'Snap',
  'editor.snap.toggleTip': 'Toggle snap (S)',
  'editor.grid.sizeTip': 'Grid size (cm)',
  'editor.grid.sizeLabel': 'Size (cm)',
  'editor.angle.tip': 'Angle constraint',
  'editor.angle.wallTip': 'Angle constraint for walls',

  // ── Editor: File ─────────────────────────────────────────────────────────
  'editor.file.importYaml': 'Import YAML...',
  'editor.file.importYamlTip': 'Import YAML file',
  'editor.file.newProject': 'New Project',
  'editor.file.newProjectTip': 'Clear canvas',
  'editor.file.clearConfirm': 'Clear the canvas and start a new project?',

  // ── Editor: Background ───────────────────────────────────────────────────
  'editor.bg.import': 'Image',
  'editor.bg.importTip': 'Import reference image',
  'editor.bg.visibleTip': 'Toggle background visibility',
  'editor.bg.lockTip': 'Lock position',
  'editor.bg.unlockTip': 'Unlock to move/resize',
  'editor.bg.opacityTip': 'Background opacity',
  'editor.bg.clear': 'Clear',
  'editor.bg.clearTip': 'Remove background image',

  // ── Editor: Edit points ──────────────────────────────────────────────────
  'editor.edit.editing': 'Editing',
  'editor.edit.edit': 'Edit',
  'editor.edit.points': 'Points',
  'editor.edit.editTip': 'Edit vertices & walls by dragging',
  'editor.edit.exit': 'Exit',
  'editor.edit.exitTip': 'Exit edit mode (Esc)',

  // ── Editor: Stats ────────────────────────────────────────────────────────
  'editor.stats.full': '{rooms} rooms · {doors} doors · {windows} windows · {entities} entities',
  'editor.stats.rooms': '{rooms} rooms · {doors} doors · {windows} windows',
  'editor.stats.entities': '{entities} entities in {rooms} rooms',

  // ── Editor: Selection layers ────────────────────────────────────────────
  'editor.selection.structure': 'Walls/Vertices',
  'editor.selection.structureTip': 'Select rooms (or vertices in edit mode)',
  'editor.selection.openings': 'Doors/Windows',
  'editor.selection.openingsTip': 'Select doors and windows',
  'editor.selection.entities': 'Entities',
  'editor.selection.entitiesTip': 'Select entities',
  'editor.selection.aesthetics': 'Furniture',
  'editor.selection.aestheticsTip': 'Select furniture and decorative elements',

  // ── Editor: Layers panel ────────────────────────────────────────────────
  'editor.layers.title': 'Layers',
  'editor.layers.select': 'Select',
  'editor.layers.selectTip': 'Active selection layer',
  'editor.layers.visibleTip': 'Toggle visibility',
  'editor.layers.lockTip': 'Toggle lock',

  // ── Editor: Multi-select actions ───────────────────────────────────────
  'editor.multi.duplicateTip': 'Duplicate selection (Ctrl+D)',
  'editor.multi.deleteTip': 'Delete selection (Del)',

  // ── Editor: Import dialog ────────────────────────────────────────────────
  'editor.import.confirm': 'Import "{filename}"?\n\n{summary}',
  'editor.import.title': 'Import "{filename}"',
  'editor.import.replace': 'Replace all',
  'editor.import.merge': 'Merge (add to current)',
  'editor.import.cancel': 'Cancel',
  'editor.calibrate.label': 'Calibrate',
  'editor.calibrate.tip': 'Draw a line over a known length, then enter real length (cm)',
  'editor.calibrate.title': 'Scale calibration',
  'editor.calibrate.prompt': 'Real length of this segment (cm):',
  'editor.calibrate.apply': 'Apply',
  'editor.calibrate.cancel': 'Cancel',
  'editor.import.parseFailed': 'Could not parse YAML:',
  'editor.import.error': 'Error importing file:',
  'editor.import.unknownError': 'Unknown error',

  // ── Editor: Properties ───────────────────────────────────────────────────
  'editor.props.globalConfig': 'Global Configuration',
  'editor.props.title': 'Title',
  'editor.props.northOffset': 'North Offset (degrees)',
  'editor.props.floor': 'Floor',
  'editor.props.elevation': 'Elevation (cm)',
  'editor.props.heightCm': 'Height (cm)',
  'editor.props.bgImage': 'Background Image',
  'editor.props.bgLockedHint': 'Image is fixed. Uncheck to move/resize.',
  'editor.props.bgUnlockedHint': 'Drag image to reposition. Drag corners to resize.',
  'editor.props.xCm': 'X (cm)',
  'editor.props.zCm': 'Z (cm)',
  'editor.props.rotDeg': 'Rotation (°)',
  'editor.props.moveFloorHint': 'Move this room (with its entities) to another floor.',

  // ── Editor: Room properties ──────────────────────────────────────────────
  'editor.props.room': 'Room',
  'editor.props.roomId': 'ID',
  'editor.props.dimensions': 'Dimensions',
  'editor.props.deleteRoom': 'Delete Room',

  // ── Editor: Vertex/Wall sub-panel ────────────────────────────────────────
  'editor.props.vertex': 'Vertex #{index}',
  'editor.props.wallBefore': 'Wall before',
  'editor.props.wallAfter': 'Wall after',
  'editor.props.deleteVertex': 'Delete Vertex',
  'editor.props.wall': 'Wall #{index}',
  'editor.props.length': 'Length',
  'editor.props.from': 'From',
  'editor.props.to': 'To',
  'editor.props.openWall': 'Open wall (no physical wall)',
  'editor.props.closedWall': 'Closed wall',
  'editor.props.openWallHint': 'Open walls have no physical barrier (terraces, balconies, open-plan areas).',
  'editor.props.insertVertex': 'Insert Vertex Here',

  // ── Editor: Multi-selection ──────────────────────────────────────────────
  'editor.props.multiSelection': 'Multi-Selection',
  'editor.props.multiCount': '{vertices} vertices, {walls} walls selected',
  'editor.props.deleteSelected': 'Delete Selected',
  'editor.props.clearSelection': 'Clear Selection',
  'editor.props.multiHint': 'Drag a selected handle to move all. Press Delete to remove.',

  // ── Editor: Points editor ────────────────────────────────────────────────
  'editor.props.vertices': 'Vertices ({count})',
  'editor.props.verticesHint': 'Click a handle to select. Dbl-click vertex=delete, dbl-click wall=add.',
  'editor.props.walls': 'Walls ({count})',
  'editor.props.wallOpen': '(open)',

  // ── Editor: Aesthetic properties ────────────────────────────────────────
  'editor.props.aesthetic': 'Furniture',
  'editor.props.aestheticType': 'Type',
  'editor.props.aestheticWidth': 'Width (cm)',
  'editor.props.aestheticDepth': 'Depth (cm)',
  'editor.props.deleteAesthetic': 'Delete Furniture',
  'editor.props.name': 'Name',
  'editor.props.color': 'Color',

  // ── Aesthetic types ──────────────────────────────────────────────────────
  'aesthetic.type.sofa': 'Sofa',
  'aesthetic.type.bed': 'Bed',
  'aesthetic.type.table_round': 'Round Table',
  'aesthetic.type.table_rect': 'Rect. Table',
  'aesthetic.type.chair': 'Chair',
  'aesthetic.type.bathtub': 'Bathtub',
  'aesthetic.type.toilet': 'Toilet',
  'aesthetic.type.sink': 'Sink',
  'aesthetic.type.wardrobe': 'Wardrobe',
  'aesthetic.type.stairs': 'Stairs',
  'aesthetic.type.plant': 'Plant',
  'aesthetic.type.rug': 'Rug',
  'aesthetic.type.custom': 'Custom',

  // ── Editor: Door/Window/Entity properties ────────────────────────────────
  'editor.props.door': 'Door',
  'editor.props.swing': 'Swing',
  'editor.props.swingIn': 'In',
  'editor.props.swingOut': 'Out',
  'editor.props.deleteDoor': 'Delete Door',
  'editor.props.window': 'Window',
  'editor.props.windowElevation': 'Elevation',
  'editor.props.deleteWindow': 'Delete Window',
  'editor.props.entity': 'Entity',
  'editor.props.entityId': 'Entity ID',
  'editor.props.xRel': 'X (rel, cm)',
  'editor.props.zRel': 'Z (rel, cm)',
  'editor.props.heightOffset': 'Height offset',
  'editor.props.deleteEntity': 'Delete Entity',

  // ── Editor: Sidebar ──────────────────────────────────────────────────────
  'editor.sidebar.properties': 'Properties',
  'editor.sidebar.yaml': 'YAML',
  'editor.sidebar.preview': 'Preview',
  'editor.sidebar.elements': 'Elements',
  'editor.sidebar.layersElements': 'Layers & Elements',
  'editor.sidebar.rooms': 'Rooms',
  'editor.sidebar.doors': 'Doors',
  'editor.sidebar.windows': 'Windows',
  'editor.sidebar.entities': 'Entities',
  'editor.sidebar.noElements': 'No elements',

  // ── Editor: Preview panel ────────────────────────────────────────────────
  'editor.preview.refresh': 'Refresh',
  'editor.preview.refreshTip': 'Force refresh',
  'editor.preview.loading': 'Loading card…',
  'editor.preview.mockStates': 'Mock Entity States',

  // ── Editor: YAML panel ───────────────────────────────────────────────────
  'editor.yaml.copy': 'Copy',
  'editor.yaml.copied': 'Copied!',
  'editor.yaml.download': 'Download',
  'editor.yaml.synced': 'Synced',
  'editor.yaml.typing': 'Typing...',
  'editor.yaml.warnings': '{count} warnings',
  'editor.yaml.parseError': 'Parse error',
  'editor.yaml.lines': '{count} lines',

  // ── Editor: YAML lint messages ───────────────────────────────────────────
  'editor.lint.fewVertices': 'Room "{id}": less than 3 vertices',
  'editor.lint.dupRoomId': 'Duplicate room ID: "{id}"',
  'editor.lint.unknownRoom': 'Entity "{entityId}" references unknown room "{room}"',
  'editor.lint.badEntityId': 'Entity ID "{entityId}" should be in "domain.name" format',

   // ── Editor: Statusbar ────────────────────────────────────────────────────
   'editor.status.zoomOut': 'Zoom out',
   'editor.status.zoomIn': 'Zoom in',
   'editor.status.fit': 'Fit',
   'editor.status.fitTip': 'Fit all content in view',
   'editor.status.recenter': 'Recenter 0,0',
   'editor.status.recenterTip': 'Move all points so bounding box starts at 0,0',

   // ── Door types ───────────────────────────────────────────────────────────
   'door.type.single': 'Standard',
   'door.type.double': 'Double',
   'door.type.swing-both': 'Swing Both',
   'door.type.folding': 'Folding',
   'door.type.sliding': 'Sliding',
   'door.type.custom': 'Custom',

   // ── Window types ─────────────────────────────────────────────────────────
   'window.type.standard': 'Standard',
   'window.type.sliding': 'Sliding',
   'window.type.picture': 'Picture',
   'window.type.picture-double': 'Double Picture',
   'window.type.picture-triple': 'Triple Picture',
   'window.type.french': 'French Door',
   'window.type.full-wall': 'Full Wall',
   'window.type.casement': 'Casement',
   'window.type.custom': 'Custom',

   // ── Property labels ──────────────────────────────────────────────────────
   'editor.props.doorType': 'Type',
   'editor.props.windowType': 'Type',
};
