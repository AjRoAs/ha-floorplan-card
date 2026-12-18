/**
 * LUTs (Look-Up Tables) para mapear valores de sensores a colores en heatmaps.
 * Cada LUT recibe el valor numérico y opcionalmente min/max para normalizar.
 */

/** Temperatura (°C): frío→azul, cómodo→verde, cálido→naranja, caliente→rojo */
export function lutTemperature(val, min = 10, max = 40) {
  const t = parseFloat(val);
  if (isNaN(t)) return "#888";
  const t_norm = (t - min) / (max - min || 1);
  const t_clamped = Math.max(0, Math.min(1, t_norm));
  
  // Proportional thresholds based on normalized range
  const t1 = (18 - min) / (max - min || 1);  // Cold threshold
  const t2 = (23 - min) / (max - min || 1);  // Comfortable threshold
  const t3 = (28 - min) / (max - min || 1);  // Warm threshold
  const t4 = (35 - min) / (max - min || 1);  // Hot threshold
  
  if (t_clamped < t1) return "#3b82f6";
  if (t_clamped < t2) return lerpColor("#3b82f6", "#10b981", (t_clamped - t1) / (t2 - t1 || 1));
  if (t_clamped < t3) return lerpColor("#10b981", "#f59e0b", (t_clamped - t2) / (t3 - t2 || 1));
  if (t_clamped < t4) return lerpColor("#f59e0b", "#ff7849", (t_clamped - t3) / (t4 - t3 || 1));
  return lerpColor("#ff7849", "#ef4444", (t_clamped - t4) / (1 - t4 || 1));
}

/** Humedad (%): seca→amarillo, óptima→verde, húmeda→azul */
export function lutHumidity(val, min = 0, max = 100) {
  const h = parseFloat(val);
  if (isNaN(h)) return "#888";
  const h_norm = (h - min) / (max - min || 1);
  const h_clamped = Math.max(0, Math.min(1, h_norm));
  
  // Proportional thresholds based on normalized range
  const h1 = (30 - min) / (max - min || 1);  // Dry threshold
  const h2 = (50 - min) / (max - min || 1);  // Low threshold
  const h3 = (70 - min) / (max - min || 1);  // Optimal threshold
  const h4 = (90 - min) / (max - min || 1);  // Humid threshold
  
  if (h_clamped < h1) return "#fbbf24";
  if (h_clamped < h2) return lerpColor("#fbbf24", "#84cc16", (h_clamped - h1) / (h2 - h1 || 1));
  if (h_clamped < h3) return lerpColor("#84cc16", "#22c55e", (h_clamped - h2) / (h3 - h2 || 1));
  if (h_clamped < h4) return lerpColor("#22c55e", "#0ea5e9", (h_clamped - h3) / (h4 - h3 || 1));
  return lerpColor("#0ea5e9", "#3b82f6", (h_clamped - h4) / (1 - h4 || 1));
}

/** Calidad de aire (AQI 0-500): bueno→verde, moderado→amarillo, malo→rojo */
export function lutAirQuality(val, min = 0, max = 500) {
  const a = parseFloat(val);
  if (isNaN(a)) return "#888";
  const a_norm = (a - min) / (max - min || 1);
  const a_clamped = Math.max(0, Math.min(1, a_norm));
  
  // Proportional thresholds based on normalized range
  const a1 = (50 - min) / (max - min || 1);   // Good threshold
  const a2 = (100 - min) / (max - min || 1);  // Moderate threshold
  const a3 = (150 - min) / (max - min || 1);  // Unhealthy threshold
  const a4 = (200 - min) / (max - min || 1);  // Very unhealthy threshold
  
  if (a_clamped <= a1) return "#22c55e";
  if (a_clamped <= a2) return lerpColor("#22c55e", "#eab308", (a_clamped - a1) / (a2 - a1 || 1));
  if (a_clamped <= a3) return lerpColor("#eab308", "#f97316", (a_clamped - a2) / (a3 - a2 || 1));
  if (a_clamped <= a4) return lerpColor("#f97316", "#ef4444", (a_clamped - a3) / (a4 - a3 || 1));
  return lerpColor("#ef4444", "#7f1d1d", (a_clamped - a4) / (1 - a4 || 1));
}

/** CO2 (ppm): bueno→verde, aceptable→amarillo, alto→naranja, muy alto→rojo */
export function lutCo2(val, min = 400, max = 2000) {
  const c = parseFloat(val);
  if (isNaN(c)) return "#888";
  const c_norm = (c - min) / (max - min || 1);
  const c_clamped = Math.max(0, Math.min(1, c_norm));
  
  // Proportional thresholds based on normalized range
  const c1 = (800 - min) / (max - min || 1);   // Good threshold
  const c2 = (1000 - min) / (max - min || 1);  // Acceptable threshold
  const c3 = (1500 - min) / (max - min || 1);  // High threshold
  
  if (c_clamped < c1) return "#22c55e";
  if (c_clamped < c2) return lerpColor("#22c55e", "#eab308", (c_clamped - c1) / (c2 - c1 || 1));
  if (c_clamped < c3) return lerpColor("#eab308", "#f97316", (c_clamped - c2) / (c3 - c2 || 1));
  return lerpColor("#f97316", "#ef4444", (c_clamped - c3) / (1 - c3 || 1));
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
  const lut = HEATMAP_LUTS[sensorType];
  if (lut) return lut(val, min, max);
  return lutGeneric(val, undefined, min, max);
}

/** Leyendas de referencia para UI de heatmap (2D y 3D) */
export const HEATMAP_LEGENDS = {
  temperature: { min: 15, max: 35, unit: '°C', gradient: 'linear-gradient(90deg, #3b82f6 0%, #10b981 40%, #f59e0b 65%, #ef4444 100%)' },
  humidity:    { min: 20, max: 95, unit: '%',  gradient: 'linear-gradient(90deg, #fbbf24 0%, #84cc16 35%, #22c55e 60%, #0ea5e9 85%, #3b82f6 100%)' },
  air_quality: { min: 0,  max: 300, unit: 'AQI', gradient: 'linear-gradient(90deg, #22c55e 0%, #eab308 35%, #f97316 55%, #ef4444 80%, #7f1d1d 100%)' },
  co2:         { min: 400, max: 2000, unit: 'ppm', gradient: 'linear-gradient(90deg, #22c55e 0%, #eab308 35%, #f97316 65%, #ef4444 100%)' },
};

/** Detecta tipo de sensor desde entity_id o device_class */
export function inferSensorType(entityId, deviceClass) {
  const id = (entityId || "").toLowerCase();
  if (id.includes("temp") || id.includes("climate") || deviceClass === "temperature") return "temperature";
  if (id.includes("humid") || deviceClass === "humidity") return "humidity";
  if (id.includes("aqi") || id.includes("pm2") || id.includes("pm25") || id.includes("air_quality") || deviceClass === "pm25") return "air_quality";
  if (id.includes("co2") || deviceClass === "carbon_dioxide") return "co2";
  return "temperature"; // fallback
}
