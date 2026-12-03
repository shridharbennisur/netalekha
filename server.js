// JanDarpan — zero-dependency API + static server (Node 22+, built-in node:sqlite).
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 4321;
const DB_PATH = path.join(__dirname, 'db', 'jandarpan.db');
if (!fs.existsSync(DB_PATH)) { console.error('Database missing. Run `npm run seed` first.'); process.exit(1); }
const RAW_DIR = path.resolve(process.env.RAW_DIR || path.join(__dirname, 'data', 'raw'));
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon' };
const api = require('./api').createApi(DB_PATH);
const { meta, snapshot, openDb } = api;
const auth = require('./auth').createAuth({ root: __dirname });
const sync = require('./sync').createSync({ root: __dirname, rawDir: RAW_DIR, onRebuilt: openDb, snapshot, auth });

// MP photos: sansad.in blocks cross-site embedding, so fetch server-side once and cache on disk.
const PHOTO_DIR = path.join(__dirname, 'db', 'photos');
fs.mkdirSync(PHOTO_DIR, { recursive: true });
async function photo(id, res) {
  const file = path.join(PHOTO_DIR, `${id}.jpg`);
  if (!fs.existsSync(file)) {
    const src = api.photoOf(id);
    if (!src || !/^https:\/\/sansad\.in\//.test(src)) return send(res, 404, { error: 'No photo' });
    try {
      const r = await fetch(src, { signal: AbortSignal.timeout(20000) });
      const buf = Buffer.from(await r.arrayBuffer());
      if (!r.ok || buf.length < 500 || !/^image\//.test(r.headers.get('content-type') || 'image/')) return send(res, 404, { error: 'No photo' });
      fs.writeFileSync(file, buf);
    } catch { return send(res, 504, { error: 'Photo fetch failed' }); }
  }
  res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=604800' });
  fs.createReadStream(file).pipe(res);
}

function send(res, code, body, type = 'application/json') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
}

http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const p = url.pathname;
  try {
    const ph = p.match(/^\/photo\/(\d+)$/);
    if (ph) return void photo(Number(ph[1]), res);
    // Open data downloads (the same files the static build publishes)
    const dl = { '/download/jandarpan.db': [DB_PATH, 'application/vnd.sqlite3'], '/download/dataset.json': [path.join(__dirname, 'data', 'real', 'dataset.json'), 'application/json'] }[p];
    if (dl && fs.existsSync(dl[0])) {
      res.writeHead(200, { 'Content-Type': dl[1], 'Content-Disposition': `attachment; filename="${path.basename(dl[0])}"`, 'Cache-Control': 'no-cache' });
      return void fs.createReadStream(dl[0]).pipe(res);
    }
    if (p.startsWith('/api/admin/')) return void auth.handle(req, res, url, send).catch((e) => send(res, 500, { error: e.message }));
    if (sync.handle(req, res, url, send, () => JSON.parse(meta('fetched_groups') || '{}'))) return;
    if (p.startsWith('/api/')) {
      const d = api.handle(p, url.searchParams);
      if (d) return send(res, 200, d);
      return send(res, 404, { error: 'Not found' });
    }
    const pub = path.join(__dirname, 'public');
    let file = path.normalize(path.join(pub, p === '/' ? 'index.html' : p));
    if (!file.startsWith(pub) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(pub, 'index.html');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    console.error(e);
    send(res, 500, { error: e.message });
  }
}).listen(PORT, () => console.log(`🇮🇳 JanDarpan running → http://localhost:${PORT}`));
