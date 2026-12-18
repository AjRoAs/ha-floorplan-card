// Minimal static server that mimics how Home Assistant serves a HACS plugin:
//   /hacsfiles/ha-floorplan-card/<file>  -> dist/<file>
//   /local/floorplan/<file>              -> dist/<file>
//   /                                    -> scripts/ha-harness/index.html
// Usage: node scripts/ha-harness/server.mjs [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dist = path.join(root, 'dist');
const port = Number(process.argv[2] || 8124);
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json' };
const log = [];

http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  if (pathname === '/__requests') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(log.splice(0)));
    return;
  }
  log.push(req.url);
  let file;
  const m = pathname.match(/^\/(?:hacsfiles\/ha-floorplan-card|local\/floorplan)\/([\w.-]+)$/);
  if (m) file = path.join(dist, m[1]);
  else if (pathname === '/') file = path.join(root, 'scripts/ha-harness/index.html');
  if (!file || !file.startsWith(root) || !fs.existsSync(file)) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(port, () => console.log(`HA harness on http://localhost:${port}/?base=hacsfiles`));
