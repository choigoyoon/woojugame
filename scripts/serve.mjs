import { createServer } from 'node:http';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, sep } from 'node:path';
import { mergePlaytestEntries, sanitizePlaytestEntry } from '../js/game.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const portIndex = process.argv.indexOf('--port');
const requestedPort = Number(portIndex >= 0 ? process.argv[portIndex + 1] : process.env.PORT || 3000);
const baseIndex = process.argv.indexOf('--base');
const base = baseIndex >= 0 ? process.argv[baseIndex + 1] : '/';
if (!/^\/(?:[\w-]+\/)*$/.test(base)) throw new Error('Base must be a path such as /woojugame/');
const playlogIndex = process.argv.indexOf('--playlog');
const playlogPath = playlogIndex >= 0 && process.argv[playlogIndex + 1] ? resolve(process.argv[playlogIndex + 1]) : null;
const openIndex = process.argv.indexOf('--open');
const rawOpenSuffix = openIndex >= 0 ? (process.argv[openIndex + 1] || '') : null;
if (rawOpenSuffix !== null && !/^(?:\?[A-Za-z0-9._~%&=-]{0,160})?$/.test(rawOpenSuffix)) {
  throw new Error('Invalid --open query suffix');
}
const openSuffix = rawOpenSuffix;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json':'application/manifest+json', '.png':'image/png', '.webp':'image/webp', '.ttf':'font/ttf', '.woff2':'font/woff2' };
let playlogQueue = Promise.resolve();

function detectLanIp() {
  const nets = networkInterfaces();
  const candidates = [];
  for (const [name, list] of Object.entries(nets)) {
    const isVirtual = /vEthernet|WSL|Hyper-V|VirtualBox|VMware|Docker|Loopback|Tailscale|ZeroTier/i.test(name);
    const isWifiOrEth = /Wi-Fi|WLAN|Wireless|Ethernet|이더넷|무선/i.test(name);
    for (const info of list ?? []) {
      if (!info || info.family !== 'IPv4' || info.internal) continue;
      if (!/^(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(info.address)) continue;
      if (info.address === '192.168.56.1') continue; // VirtualBox host-only default
      let score = 0;
      if (!isVirtual) score += 100;
      if (isWifiOrEth) score += 40;
      if (info.address.startsWith('192.168.')) score += 20;
      else if (info.address.startsWith('10.')) score += 10;
      candidates.push({ address: info.address, score });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.address ?? null;
}

function launchLocalBrowser(url) {
  if (!/^http:\/\/127\.0\.0\.1:\d+\/[\w/-]*(?:\?[A-Za-z0-9._~%&=-]{0,160})?$/.test(url)) return;
  try {
    if (process.platform === 'win32') {
      spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], { detached: true, stdio: 'ignore' }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch {}
}

function readJsonBody(request, maxBytes = 16384) {
  return new Promise((resolveBody, rejectBody) => {
    const chunks = [];
    let total = 0;
    request.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        rejectBody(Object.assign(new Error('Payload too large'), { statusCode: 413 }));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => resolveBody(Buffer.concat(chunks).toString('utf8')));
    request.on('error', rejectBody);
  });
}

async function upsertPlaylogFile(filePath, entry) {
  await mkdir(dirname(filePath), { recursive: true });
  let rawExisting = '';
  try {
    rawExisting = await readFile(filePath, 'utf8');
  } catch (err) {
    if (err?.code !== 'ENOENT') throw err;
  }
  const outLines = [];
  let matched = false;
  for (const rawLine of rawExisting.split('\n')) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    try {
      const parsedObj = JSON.parse(trimmed);
      if (parsedObj && typeof parsedObj === 'object' && parsedObj.roundId === entry.roundId) {
        const prevClean = sanitizePlaytestEntry(parsedObj);
        const merged = prevClean ? mergePlaytestEntries(prevClean, entry) : entry;
        outLines.push(JSON.stringify(merged));
        matched = true;
        continue;
      }
    } catch {}
    outLines.push(trimmed);
  }
  if (!matched) outLines.push(JSON.stringify(entry));
  const tmpFile = `${filePath}.${process.pid}.tmp`;
  await writeFile(tmpFile, outLines.join('\n') + '\n', 'utf8');
  await rename(tmpFile, filePath);
}

const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (!pathname.startsWith(base)) { response.writeHead(404); response.end('Not found'); return; }
    const relative = pathname.slice(base.length) || 'index.html';
    if (request.method === 'POST' && relative === '__playlog') {
      if (!playlogPath) {
        response.writeHead(204, { 'Cache-Control': 'no-store' });
        response.end();
        return;
      }
      const rawBody = await readJsonBody(request);
      const entry = sanitizePlaytestEntry(JSON.parse(rawBody));
      if (!entry) {
        response.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        response.end('{"ok":false,"error":"invalid_playlog"}');
        return;
      }
      const run = playlogQueue.then(() => upsertPlaylogFile(playlogPath, entry));
      playlogQueue = run.catch(() => {});
      await run;
      const okBody = Buffer.from(JSON.stringify({ ok: true, roundId: entry.roundId }));
      response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': okBody.byteLength, 'Cache-Control': 'no-store' });
      response.end(okBody);
      return;
    }
    // Serve only game and store verification assets; repository documents and .git stay private.
    if (!['index.html','privacy.html','manifest.json','sw.js','.well-known/assetlinks.json'].includes(relative) && !/^(js\/[\w-]+\.js|css\/[\w-]+\.css|icons\/[\w-]+\.png|assets\/[\w.-]+\.(?:webp|png|ttf|woff2))$/.test(relative)) {
      response.writeHead(404); response.end('Not found'); return;
    }
    const path = resolve(root, relative);
    if (!path.startsWith(root.endsWith(sep) ? root : root + sep)) throw new Error('Invalid path');
    let body = await readFile(path);
    // In --playlog playtest mode, auto-activate updated sw.js immediately so repeat runs never serve stale cached JS.
    if (playlogPath && relative === 'sw.js') {
      const swText = body.toString('utf8').replace(
        "self.addEventListener('install',event=>event.waitUntil((async()=>{",
        "self.addEventListener('install',event=>event.waitUntil((async()=>{self.skipWaiting();"
      );
      body = Buffer.from(swText, 'utf8');
    }
    const extension = path.slice(path.lastIndexOf('.'));
    const isText = ['.html', '.js', '.css', '.json'].includes(extension);
    response.writeHead(200, { 'Content-Type': isText ? `${types[extension]}; charset=utf-8` : types[extension], 'Content-Length': body.byteLength, 'Cache-Control': 'no-store' });
    response.end(body);
  } catch (err) {
    const code = err?.statusCode === 413 ? 413 : 404;
    response.writeHead(code); response.end(code === 413 ? 'Payload too large' : 'Not found');
  }
});

let retriedFreePort = false;
server.on('error', (err) => {
  if (err?.code === 'EADDRINUSE' && openSuffix !== null && !retriedFreePort) {
    retriedFreePort = true;
    server.listen(0, '0.0.0.0');
    return;
  }
  throw err;
});

server.listen(requestedPort, '0.0.0.0', () => {
  const actualPort = server.address().port;
  const suffix = openSuffix ?? '';
  const lanIp = detectLanIp();
  console.log(`Uju Block Arcade: http://localhost:${actualPort}${base}`);
  if (lanIp) {
    console.log(`Mobile (same Wi-Fi): http://${lanIp}:${actualPort}${base}${suffix}`);
  } else {
    console.log(`Mobile: open http://<this computer's LAN IP>:${actualPort}${base}${suffix} on the same Wi-Fi.`);
  }
  if (playlogPath) console.log(`Playlog Recorder: ${playlogPath}`);
  if (openSuffix !== null) launchLocalBrowser(`http://127.0.0.1:${actualPort}${base}${suffix}`);
});
