import { describe, it, expect } from 'vitest';
import {
  lutTemperature,
  lutHumidity,
  lutAirQuality,
  lutCo2,
  lutGeneric,
  getHeatmapColor,
  inferSensorType,
} from './luts.js';

describe('lutTemperature', () => {
  it('should return gray for NaN values', () => {
    expect(lutTemperature('invalid')).toBe('#888');
    expect(lutTemperature(null)).toBe('#888');
    expect(lutTemperature(undefined)).toBe('#888');
  });

  it('should return blue for cold temperatures (< 18°C in default range)', () => {
    expect(lutTemperature(10)).toBe('#3b82f6'); // At min
    expect(lutTemperature(15)).toBe('#3b82f6'); // Below 18
  });

  it('should interpolate between blue and green for 18-23°C', () => {
    const color = lutTemperature(20);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
    expect(color).not.toBe('#3b82f6'); // Not pure blue
    expect(color).not.toBe('#10b981'); // Not pure green
  });

  it('should interpolate between green and orange for 23-28°C', () => {
    const color = lutTemperature(25);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
    expect(color).not.toBe('#10b981'); // Not pure green
    expect(color).not.toBe('#f59e0b'); // Not pure orange
  });

  it('should interpolate between orange and red-orange for 28-35°C', () => {
    const color = lutTemperature(30);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
    expect(color).not.toBe('#f59e0b'); // Not pure orange
    expect(color).not.toBe('#ff7849'); // Not pure red-orange
  });

  it('should interpolate between red-orange and red for > 35°C', () => {
    const color = lutTemperature(37);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('should clamp values below min to coldest color', () => {
    expect(lutTemperature(5)).toBe('#3b82f6'); // Below min 10
  });

  it('should clamp values above max to hottest color range', () => {
    const color = lutTemperature(45);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('should respect custom min/max range', () => {
    const coldColor = lutTemperature(0, 0, 50);
    expect(coldColor).toBe('#3b82f6'); // At min
    
    const hotColor = lutTemperature(50, 0, 50);
    expect(hotColor).toMatch(/^#[0-9a-f]{6}$/); // At max
  });

  it('should handle min === max gracefully', () => {
    const color = lutTemperature(20, 20, 20);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe('lutHumidity', () => {
  it('should return gray for NaN values', () => {
    expect(lutHumidity('invalid')).toBe('#888');
    expect(lutHumidity(NaN)).toBe('#888');
  });

  it('should return yellow for dry air (< 30%)', () => {
    expect(lutHumidity(0)).toBe('#fbbf24'); // At min
    expect(lutHumidity(20)).toBe('#fbbf24'); // Below 30
  });

  it('should interpolate between yellow and lime for 30-50%', () => {
    const color = lutHumidity(40);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
    expect(color).not.toBe('#fbbf24');
    expect(color).not.toBe('#84cc16');
  });

  it('should interpolate between lime and green for 50-70%', () => {
    const color = lutHumidity(60);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
    expect(color).not.toBe('#84cc16');
    expect(color).not.toBe('#22c55e');
  });

  it('should interpolate between green and cyan for 70-90%', () => {
    const color = lutHumidity(80);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
    expect(color).not.toBe('#22c55e');
    expect(color).not.toBe('#0ea5e9');
  });

  it('should interpolate between cyan and blue for > 90%', () => {
    const color = lutHumidity(95);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('should respect custom min/max range', () => {
    const dryColor = lutHumidity(20, 20, 80);
    expect(dryColor).toBe('#fbbf24');
    
    const wetColor = lutHumidity(80, 20, 80);
    expect(wetColor).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe('lutAirQuality', () => {
  it('should return gray for NaN values', () => {
    expect(lutAirQuality('bad')).toBe('#888');
    expect(lutAirQuality(undefined)).toBe('#888');
  });

  it('should return green for good AQI (<= 50)', () => {
    expect(lutAirQuality(0)).toBe('#22c55e');
    expect(lutAirQuality(30)).toBe('#22c55e');
    expect(lutAirQuality(50)).toBe('#22c55e');
  });

  it('should interpolate between green and yellow for 50-100', () => {
    const color = lutAirQuality(75);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
    expect(color).not.toBe('#22c55e');
    expect(color).not.toBe('#eab308');
  });

  it('should interpolate between yellow and orange for 100-150', () => {
    const color = lutAirQuality(125);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
    expect(color).not.toBe('#eab308');
    expect(color).not.toBe('#f97316');
  });

  it('should interpolate between orange and red for 150-200', () => {
    const color = lutAirQuality(175);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
    expect(color).not.toBe('#f97316');
    expect(color).not.toBe('#ef4444');
  });

  it('should interpolate to dark red for > 200', () => {
    const color = lutAirQuality(350);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('should respect custom min/max range', () => {
    const goodColor = lutAirQuality(0, 0, 300);
    expect(goodColor).toBe('#22c55e');
    
    const badColor = lutAirQuality(300, 0, 300);
    expect(badColor).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe('lutCo2', () => {
  it('should return gray for NaN values', () => {
    expect(lutCo2('text')).toBe('#888');
    expect(lutCo2(null)).toBe('#888');
  });

  it('should return green for good CO2 (< 800 ppm)', () => {
    expect(lutCo2(400)).toBe('#22c55e'); // At min
    expect(lutCo2(600)).toBe('#22c55e');
  });

  it('should interpolate between green and yellow for 800-1000 ppm', () => {
    const color = lutCo2(900);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
    expect(color).not.toBe('#22c55e');
    expect(color).not.toBe('#eab308');
  });

  it('should interpolate between yellow and orange for 1000-1500 ppm', () => {
    const color = lutCo2(1250);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
    expect(color).not.toBe('#eab308');
    expect(color).not.toBe('#f97316');
  });

  it('should interpolate between orange and red for > 1500 ppm', () => {
    const color = lutCo2(1750);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('should respect custom min/max range', () => {
    const goodColor = lutCo2(300, 300, 1500);
    expect(goodColor).toBe('#22c55e');
    
    const badColor = lutCo2(1500, 300, 1500);
    expect(badColor).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe('lutGeneric', () => {
  it('should return gray for NaN values', () => {
    expect(lutGeneric('invalid')).toBe('#888');
    expect(lutGeneric(NaN)).toBe('#888');
  });

  it('should use default stops when not provided', () => {
    const color = lutGeneric(0.5);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('should interpolate between custom stops', () => {
    const stops = [
      [0, '#ff0000'],
      [0.5, '#00ff00'],
      [1, '#0000ff'],
    ];
    
    const color1 = lutGeneric(0.25, stops);
    expect(color1).toMatch(/^#[0-9a-f]{6}$/);
    expect(color1).not.toBe('#ff0000');
    expect(color1).not.toBe('#00ff00');
    
    const color2 = lutGeneric(0.75, stops);
    expect(color2).toMatch(/^#[0-9a-f]{6}$/);
    expect(color2).not.toBe('#00ff00');
    expect(color2).not.toBe('#0000ff');
  });

  it('should return first color for value at first stop', () => {
    const stops = [[0, '#ff0000'], [1, '#0000ff']];
    const color = lutGeneric(0, stops);
    expect(color).toBe('#ff0000');
  });

  it('should return last color for value at last stop', () => {
    const stops = [[0, '#ff0000'], [1, '#0000ff']];
    const color = lutGeneric(1, stops);
    expect(color).toBe('#0000ff');
  });

  it('should respect min/max normalization', () => {
    const stops = [[0, '#ff0000'], [1, '#0000ff']];
    
    const colorMin = lutGeneric(10, stops, 10, 20);
    expect(colorMin).toBe('#ff0000'); // Normalized to 0
    
    const colorMax = lutGeneric(20, stops, 10, 20);
    expect(colorMax).toBe('#0000ff'); // Normalized to 1
    
    const colorMid = lutGeneric(15, stops, 10, 20);
    expect(colorMid).toMatch(/^#[0-9a-f]{6}$/);
    expect(colorMid).not.toBe('#ff0000');
    expect(colorMid).not.toBe('#0000ff');
  });

  it('should clamp normalized values to [0, 1]', () => {
    const stops = [[0, '#ff0000'], [1, '#0000ff']];
    
    const colorBelow = lutGeneric(-10, stops, 0, 100);
    expect(colorBelow).toBe('#ff0000');
    
    const colorAbove = lutGeneric(200, stops, 0, 100);
    expect(colorAbove).toBe('#0000ff');
  });
});

describe('getHeatmapColor', () => {
  it('should use temperature LUT for temperature sensor', () => {
    const color = getHeatmapColor('temperature', 20);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('should use humidity LUT for humidity sensor', () => {
    const color = getHeatmapColor('humidity', 50);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('should use air quality LUT for air_quality sensor', () => {
    const color = getHeatmapColor('air_quality', 100);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('should use CO2 LUT for co2 sensor', () => {
    const color = getHeatmapColor('co2', 1000);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('should fall back to generic LUT for unknown sensor type', () => {
    const color = getHeatmapColor('unknown_type', 0.5);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('should pass min/max to underlying LUT', () => {
    const color = getHeatmapColor('temperature', 25, 20, 30);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe('inferSensorType', () => {
  describe('temperature detection', () => {
    it('should detect from entity_id containing "temp"', () => {
      expect(inferSensorType('sensor.living_temp')).toBe('temperature');
      expect(inferSensorType('sensor.temperature_outside')).toBe('temperature');
    });

    it('should detect from entity_id containing "climate"', () => {
      expect(inferSensorType('sensor.climate_sensor')).toBe('temperature');
    });

    it('should detect from device_class', () => {
      expect(inferSensorType('sensor.abc', 'temperature')).toBe('temperature');
    });
  });

  describe('humidity detection', () => {
    it('should detect from entity_id containing "humid"', () => {
      expect(inferSensorType('sensor.living_humidity')).toBe('humidity');
      expect(inferSensorType('sensor.humid_level')).toBe('humidity');
    });

    it('should detect from device_class', () => {
      expect(inferSensorType('sensor.xyz', 'humidity')).toBe('humidity');
    });
  });

  describe('air quality detection', () => {
    it('should detect from entity_id containing "aqi"', () => {
      expect(inferSensorType('sensor.living_aqi')).toBe('air_quality');
    });

    it('should detect from entity_id containing "pm2" or "pm25"', () => {
      expect(inferSensorType('sensor.pm2_sensor')).toBe('air_quality');
      expect(inferSensorType('sensor.pm25_level')).toBe('air_quality');
    });

    it('should detect from entity_id containing "air_quality"', () => {
      expect(inferSensorType('sensor.air_quality_index')).toBe('air_quality');
    });

    it('should detect from device_class pm25', () => {
      expect(inferSensorType('sensor.abc', 'pm25')).toBe('air_quality');
    });
  });

  describe('CO2 detection', () => {
    it('should detect from entity_id containing "co2"', () => {
      expect(inferSensorType('sensor.living_co2')).toBe('co2');
    });

    it('should detect from device_class', () => {
      expect(inferSensorType('sensor.xyz', 'carbon_dioxide')).toBe('co2');
    });
  });

  describe('fallback behavior', () => {
    it('should default to temperature for unrecognized patterns', () => {
      expect(inferSensorType('sensor.unknown')).toBe('temperature');
      expect(inferSensorType('sensor.some_sensor', 'voltage')).toBe('temperature');
    });

    it('should handle null/undefined gracefully', () => {
      expect(inferSensorType(null, null)).toBe('temperature');
      expect(inferSensorType(undefined, undefined)).toBe('temperature');
      expect(inferSensorType('', '')).toBe('temperature');
    });
  });

  describe('case insensitivity', () => {
    it('should detect regardless of case', () => {
      expect(inferSensorType('SENSOR.TEMP_LIVING')).toBe('temperature');
      expect(inferSensorType('Sensor.Humidity_Level')).toBe('humidity');
      expect(inferSensorType('SeNsOr.Co2_LeVeL')).toBe('co2');
    });
  });
});
