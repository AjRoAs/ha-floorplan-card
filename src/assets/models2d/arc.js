/**
 * SVG path for a circular arc (no radii), shared by the SVG card renderer and the Konva editor.
 * Angles in degrees, 0° = +x, increasing clockwise in screen coordinates (y down).
 */
export function arcPath(cx, cy, r, startDeg, endDeg) {
  const a0 = (startDeg * Math.PI) / 180;
  const a1 = (endDeg * Math.PI) / 180;
  const sweep = endDeg - startDeg;
  const largeArc = Math.abs(sweep) > 180 ? 1 : 0;
  const sweepFlag = sweep > 0 ? 1 : 0;
  return `M ${cx + r * Math.cos(a0)} ${cy + r * Math.sin(a0)} A ${r} ${r} 0 ${largeArc} ${sweepFlag} ${cx + r * Math.cos(a1)} ${cy + r * Math.sin(a1)}`;
}
