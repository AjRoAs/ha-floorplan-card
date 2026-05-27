/**
 * Utilidades para filtrado de entidades por tipo.
 * Clasificación por type en config o por prefijo de entity_id.
 */

export const FILTER_TYPES = ["light", "cover", "climate", "sensor", "switch", "camera", "other"];

/** Obtiene el tipo de filtro para una entidad de config */
export function getEntityFilterType(entity) {
  if (!entity) return "other";
  const type = entity.type;
  const id = (entity.entity_id || "").toLowerCase();
  if (type === "light" || id.startsWith("light.")) return "light";
  if (type === "cover" || id.startsWith("cover.")) return "cover";
  if (type === "climate" || id.startsWith("climate.")) return "climate";
  if (type === "sensor" || id.startsWith("sensor.")) return "sensor";
  if (type === "switch" || id.startsWith("switch.")) return "switch";
  if (type === "camera" || id.startsWith("camera.")) return "camera";
  return "other";
}

/** Indica si la entidad pasa el filtro de dispositivos */
export function passesDeviceFilter(entity, deviceFilters) {
  if (!deviceFilters) return true;
  const ft = getEntityFilterType(entity);
  return deviceFilters[ft] !== false;
}

/** Indica si la entidad es relevante para el heatmap (sensor con valor numérico) */
export function isHeatmapRelevant(entity, heatmapSensorType, entitiesState) {
  if (getEntityFilterType(entity) !== "sensor") return false;
  const state = entitiesState?.[entity.entity_id]?.state;
  if (state == null) return false;
  const val = parseFloat(state);
  if (isNaN(val)) return false;
  const id = (entity.entity_id || "").toLowerCase();
  const dc = entitiesState?.[entity.entity_id]?.attributes?.device_class || "";
  if (heatmapSensorType === "temperature") return id.includes("temp") || id.includes("climate") || dc === "temperature";
  if (heatmapSensorType === "humidity") return id.includes("humid") || dc === "humidity";
  if (heatmapSensorType === "air_quality") return id.includes("aqi") || id.includes("pm2") || id.includes("air") || dc === "pm25";
  if (heatmapSensorType === "co2") return id.includes("co2") || dc === "carbon_dioxide";
  return id.includes("temp") || id.includes("climate");
}
