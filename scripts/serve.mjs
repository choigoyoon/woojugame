import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, sep } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const portIndex = process.argv.indexOf('--port');
const port = Number(portIndex >= 0 ? process.argv[portIndex + 1] : process.env.PORT || 3000);
const baseIndex = process.argv.indexOf('--base');
const base = baseIndex >= 0 ? process.argv[baseIndex + 1] : '/';
if (!/^\/(?:[\w-]+\/)*$/.test(base)) throw new Error('Base must be a path such as /woojugame/');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json':'application/manifest+json', '.png':'image/png', '.webp':'image/webp', '.ttf':'font/ttf', '.woff2':'font/woff2' };
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (!pathname.startsWith(base)) { response.writeHead(404); response.end('Not found'); return; }
    const relative = pathname.slice(base.length) || 'index.html';
    // Serve only game and store verification assets; repository documents and .git stay private.
    if (!['index.html','privacy.html','manifest.json','sw.js','.well-known/assetlinks.json'].includes(relative) && !/^(js\/[\w-]+\.js|css\/[\w-]+\.css|icons\/[\w-]+\.png|assets\/[\w.-]+\.(?:webp|png|ttf|woff2))$/.test(relative)) {
      response.writeHead(404); response.end('Not found'); return;
    }
    const path = resolve(root, relative);
    if (!path.startsWith(root.endsWith(sep) ? root : root + sep)) throw new Error('Invalid path');
    const body = await readFile(path);
    const extension = path.slice(path.lastIndexOf('.'));
    const isText = ['.html', '.js', '.css', '.json'].includes(extension);
    response.writeHead(200, { 'Content-Type': isText ? `${types[extension]}; charset=utf-8` : types[extension], 'Content-Length': body.byteLength, 'Cache-Control': 'no-store' });
    response.end(body);
  } catch {
    response.writeHead(404); response.end('Not found');
  }
});
server.listen(port, '0.0.0.0', () => {
  const actualPort = server.address().port;
  console.log(`Uju Block Arcade: http://localhost:${actualPort}${base}`);
  console.log(`Mobile: open http://<this computer's LAN IP>:${actualPort}${base} on the same Wi-Fi.`);
});
