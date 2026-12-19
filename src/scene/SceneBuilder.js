/**
 * SceneBuilder — Orchestrates 3D floorplan geometry.
 * Individual builders live in src/assets/models3d/.
 */

import { DIMENSIONS } from '../constants.js';
import { buildRoom, buildCeilingSlab } from '../assets/models3d/rooms.js';
import { buildEntities } from '../assets/models3d/entities.js';
import { buildWindows } from '../assets/models3d/windows.js';
import { buildDoors } from '../assets/models3d/doors.js';
import { buildAesthetics } from '../assets/models3d/aesthetics.js';

/**
 * Build the full 3D floorplan: rooms, walls, entities, windows, doors, and furniture.
 * Supports single-floor and multi-floor stacked rendering.
 *
 * @param {object} view - FloorplanView3D instance
 */
export function buildFloorplan(view) {
  if (!view.config || !view.scene) return;

  if (view.showAllFloors && view.allFloors?.length > 1) {
    _buildMultiFloor(view);
  } else {
    _buildSingleFloor(view, view.config, 0, 1.0, view.activeFloorIndex ?? 0);
  }

  view.updateLightsState();
  view.updateLayerVisuals();
}

function _buildSingleFloor(view, floorConfig, yOffset, opacity, floorIndex = 0) {
  const WALL_HEIGHT = DIMENSIONS.WALL_HEIGHT;
  const WALL_THICKNESS = DIMENSIONS.WALL_THICKNESS;
  const FLOOR_THICKNESS = DIMENSIONS.FLOOR_THICKNESS;

  const floorRooms = floorConfig.rooms || [];
  const floorRoomMap = new Map(floorRooms.map((r) => [r.id, r]));
  const wallSegmentMap = new Map();

  floorRooms.forEach((room) => {
    buildRoom(
      view,
      room,
      WALL_HEIGHT,
      WALL_THICKNESS,
      FLOOR_THICKNESS,
      yOffset,
      floorConfig,
      opacity,
      wallSegmentMap,
      floorIndex
    );
  });

  buildEntities(view, WALL_HEIGHT, floorConfig, yOffset, floorRoomMap);
  buildWindows(view, WALL_THICKNESS, floorConfig, yOffset, opacity, floorIndex);
  buildDoors(view, WALL_HEIGHT, WALL_THICKNESS, floorConfig, yOffset, opacity, floorIndex);
  buildAesthetics(view, floorConfig, yOffset, opacity);
}

function _buildMultiFloor(view) {
  const activeIndex = view.activeFloorIndex ?? 0;

  for (let i = 0; i < view.allFloors.length; i++) {
    const floor = view.allFloors[i];
    const yOffset = floor.elevation ?? 0;
    const isActive = i === activeIndex;
    const opacity = isActive ? 1.0 : 0.3;

    const floorConfig = {
      rooms: floor.rooms || [],
      doors: floor.doors || [],
      windows: floor.windows || [],
      entities: floor.entities || [],
      aesthetics: floor.aesthetics || [],
      height: floor.height ?? DIMENSIONS.WALL_HEIGHT,
      elevation: yOffset,
    };

    _buildSingleFloor(view, floorConfig, yOffset, opacity, i);

    if (i < view.allFloors.length - 1) {
      buildCeilingSlab(
        view,
        floorConfig.rooms,
        yOffset + (floor.height || DIMENSIONS.WALL_HEIGHT),
        isActive ? 0.15 : 0.08
      );
    }
  }
}
