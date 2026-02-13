/**
 * LUTs (Look-Up Tables) para mapear valores de sensores a colores en heatmaps.
 * Cada LUT recibe el valor numérico y opcionalmente min/max para normalizar.
 */

/** Temperatura (°C): frío→azul, cómodo→verde, cálido→naranja, caliente→rojo */
export function lutTemperature(val, min = 10, max = 40) {
  const t = parseFloat(val);
  if (isNaN(t)) return "#888";
  if (t < 18) return "#3b82f6";
  if (t < 23) return "#10b981";
  if (t < 28) return "#f59e0b";
  if (t < 35) return "#ff7849";
  return "#ef4444";
}

/** Humedad (%): seca→amarillo, óptima→verde, húmeda→azul */
export function lutHumidity(val, min = 0, max = 100) {
  const h = parseFloat(val);
  if (isNaN(h)) return "#888";
  if (h < 30) return "#fbbf24";
  if (h < 50) return "#84cc16";
  if (h < 70) return "#22c55e";
  if (h < 90) return "#0ea5e9";
  return "#3b82f6";
}

/** Calidad de aire (AQI 0-500): bueno→verde, moderado→amarillo, malo→rojo */
export function lutAirQuality(val, min = 0, max = 500) {
  const a = parseFloat(val);
  if (isNaN(a)) return "#888";
  if (a <= 50) return "#22c55e";
  if (a <= 100) return "#eab308";
  if (a <= 150) return "#f97316";
  if (a <= 200) return "#ef4444";
  return "#7f1d1d";
}

/** CO2 (ppm): bueno→verde, aceptable→amarillo, alto→naranja, muy alto→rojo */
export function lutCo2(val, min = 400, max = 2000) {
  const c = parseFloat(val);
  if (isNaN(c)) return "#888";
  if (c < 800) return "#22c55e";
  if (c < 1000) return "#eab308";
  if (c < 1500) return "#f97316";
  return "#ef4444";
}

/** LUT genérica: interpola entre colores según valor normalizado en [0,1] */
export function lutGeneric(val, stops = [
  [0, "#3b82f6"],
  [0.5, "#22c55e"],
  [1, "#ef4444"],
], min, max) {
  const v = parseFloat(val);
  if (isNaN(v)) return "#888";
  const n = (max !== undefined && min !== undefined)
    ? Math.max(0, Math.min(1, (v - min) / (max - min || 1)))
    : Math.max(0, Math.min(1, v));
  for (let i = 0; i < stops.length - 1; i++) {
    const [p0, c0] = stops[i];
    const [p1, c1] = stops[i + 1];
    if (n >= p0 && n <= p1) {
      const t = (n - p0) / (p1 - p0 || 1);
      return lerpColor(c0, c1, t);
    }
  }
  return stops[stops.length - 1][1];
}

function lerpColor(hex0, hex1, t) {
  const r0 = parseInt(hex0.slice(1, 3), 16);
  const g0 = parseInt(hex0.slice(3, 5), 16);
  const b0 = parseInt(hex0.slice(5, 7), 16);
  const r1 = parseInt(hex1.slice(1, 3), 16);
  const g1 = parseInt(hex1.slice(3, 5), 16);
  const b1 = parseInt(hex1.slice(5, 7), 16);
  const r = Math.round(r0 + (r1 - r0) * t);
  const g = Math.round(g0 + (g1 - g0) * t);
  const b = Math.round(b0 + (b1 - b0) * t);
  return "#" + [r, g, b].map(x => x.toString(16).padStart(2, "0")).join("");
}

const HEATMAP_LUTS = {
  temperature: lutTemperature,
  humidity: lutHumidity,
  air_quality: lutAirQuality,
  co2: lutCo2,
};

/** Obtiene color según tipo de sensor y valor */
export function getHeatmapColor(sensorType, val, min, max) {
  const lut = HEATMAP_LUTS[sensorType] || lutGeneric;
  return lut(val, min, max);
}

/** Detecta tipo de sensor desde entity_id o device_class */
export function inferSensorType(entityId, deviceClass) {
  const id = (entityId || "").toLowerCase();
  if (id.includes("temp") || id.includes("climate") || deviceClass === "temperature") return "temperature";
  if (id.includes("humid") || deviceClass === "humidity") return "humidity";
  if (id.includes("aqi") || id.includes("pm2") || id.includes("pm25") || id.includes("air_quality") || deviceClass === "pm25") return "air_quality";
  if (id.includes("co2") || deviceClass === "carbon_dioxide") return "co2";
  return "temperature"; // fallback
}
