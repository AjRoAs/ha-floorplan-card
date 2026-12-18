/**
 * Importer registry.
 *
 * Central dispatcher that routes file imports to the appropriate importer
 * based on file extension, then wraps the result in the same
 * { config, errors } shape that yamlToConfig() returns.
 *
 * Supported formats:
 *   .yaml / .yml / .txt  → YAML parser (existing flow)
 *   .sh3d                → Sweet Home 3D importer
 *   .dxf                 → DXF importer
 *   .svg                 → SVG importer
 */

/**
 * Import a file (File object or { name, text, buffer } plain object).
 * Returns the same shape as yamlToConfig: { config, errors }.
 *
 * @param {File|{ name: string, text?: string, buffer?: ArrayBuffer }} fileOrObj
 * @returns {Promise<{ config: Object|null, errors: string[] }>}
 */
export async function importFile(fileOrObj) {
  const name = fileOrObj.name || '';
  const ext = name.split('.').pop().toLowerCase();

  switch (ext) {
    case 'yaml':
    case 'yml':
    case 'txt': {
      const text = typeof fileOrObj.text === 'string'
        ? fileOrObj.text
        : await fileOrObj.text();
      const { yamlToConfig } = await import('../utils/yaml-parser.js');
      return yamlToConfig(text);
    }

    case 'sh3d': {
      const { importSH3D } = await import('./sh3d-importer.js');
      const buffer = fileOrObj.buffer instanceof ArrayBuffer
        ? fileOrObj.buffer
        : await fileOrObj.arrayBuffer();
      const result = await importSH3D(buffer);
      return floorplanResultToConfig(result);
    }

    case 'dxf': {
      const { importDXF } = await import('./dxf-importer.js');
      const text = typeof fileOrObj.text === 'string'
        ? fileOrObj.text
        : await fileOrObj.text();
      const result = importDXF(text);
      return floorplanResultToConfig(result);
    }

    case 'svg': {
      const { importSVG } = await import('./svg-importer.js');
      const text = typeof fileOrObj.text === 'string'
        ? fileOrObj.text
        : await fileOrObj.text();
      const result = importSVG(text);
      return floorplanResultToConfig(result);
    }

    default:
      return {
        config: null,
        errors: [`Unsupported file format: .${ext}. Supported: .yaml, .yml, .sh3d, .dxf, .svg`]
      };
  }
}

/**
 * Convert a { rooms, doors, windows, errors } importer result to the
 * internal editor config format ({ config, errors }) expected by the toolbar.
 *
 * @param {{ rooms: Object[], doors: Object[], windows: Object[], errors: string[] }} result
 * @returns {{ config: Object, errors: string[] }}
 */
function floorplanResultToConfig({ rooms, doors, windows, errors }) {
  if (rooms.length === 0 && errors.length > 0) {
    return { config: null, errors };
  }

  const config = {
    title: '',
    north_offset: 0,
    scale_factor: 1,
    levels: 1,
    floors: [],
    rooms,
    doors,
    windows,
    entities: [],
    aesthetics: []
  };

  return { config, errors };
}

/**
 * Return the file accept string for <input type="file">.
 */
export const IMPORT_ACCEPT = '.yaml,.yml,.txt,.sh3d,.dxf,.svg';
