// --- Color Utils ---
export const getTempColor = (temp) => {
  const t = parseFloat(temp);
  if(isNaN(t)) return '#888';
  if(t < 18) return '#3b82f6'; // Cold Blue
  if(t < 23) return '#10b981'; // Comfy Green
  if(t < 28) return '#f59e0b'; // Warm Orange
  if(t < 35) return '#ff7849'; // Hot Orange
  return '#ef4444'; // Hot Red (35+)
};

// --- Geometry Utils ---

/**
 * Calculates the projected distance of a point (px, pz) onto a line segment (ax, az) -> (bx, bz).
 * Returns the distance from 'a' along the segment if the projection falls within the segment, otherwise null.
 */
export const getProjectedDist = (px, pz, ax, az, bx, bz) => {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx*dx + dz*dz;
  if(l2 === 0) return null;
  const t = ((px - ax) * dx + (pz - az) * dz) / l2;
  if (t > 0 && t < 1) {
      // Check if point is close to the line (within 20 units for wall thickness tolerance)
      const projX = ax + t * dx;
      const projZ = az + t * dz;
      if (Math.hypot(px - projX, pz - projZ) < 20) return t * Math.sqrt(l2);
  }
  return null;
};
