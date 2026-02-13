/**
 * Calcula la dirección de la cámara para FOV (igual que las luces direccionales).
 * Prioridad: target_offset > rot (sentido horario desde norte, norte = +X con north_offset 90).
 * @param {Object} entity - Entidad cámara con target_offset o rot
 * @param {number} camX - Posición X de la cámara (global)
 * @param {number} camZ - Posición Z de la cámara (global)
 * @param {Object} opts - { x: rMinX, z: rMinZ } (roomBounds, legacy) o { invertX?, invertZ? } para corregir ejes por vista
 * @returns {{ targetX: number, targetZ: number, angleRad: number, dx: number, dz: number }}
 */
export function getCameraDirection(entity, camX, camZ, opts = {}) {
  if (entity.target_offset && (entity.target_offset.x !== undefined || entity.target_offset.z !== undefined)) {
    let dx = entity.target_offset.x || 0;
    let dz = entity.target_offset.z || 0;
    if (opts.invertX) dx = -dx;
    if (opts.invertZ) dz = -dz;
    const tx = camX + dx;
    const tz = camZ + dz;
    const len = Math.hypot(dx, dz) || 1;
    const angleRad = Math.atan2(-dz, dx);
    return { targetX: tx, targetZ: tz, angleRad, dx: dx / len, dz: dz / len };
  }
  const rot = entity.rot ?? 0;
  const range = entity.fov_range ?? 300;
  const angleRad = (Math.PI / 2) - (rot * Math.PI / 180);
  const tx = camX + range * Math.cos(angleRad);
  const tz = camZ - range * Math.sin(angleRad);
  return { targetX: tx, targetZ: tz, angleRad, dx: Math.cos(angleRad), dz: -Math.sin(angleRad) };
}
