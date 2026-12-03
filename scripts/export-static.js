// Export NetaLekha as a static site (no server needed) into dist/, for Vercel, Cloudflare Pages, GitHub Pages or any CDN.
// Every API answer is saved as a JSON file under dist/data/, MP photos under dist/photo/, and the open data
// (SQLite database + dataset JSON) under dist/download/. The front end reads these files when window.JD_STATIC is set.
//
// Usage: npm run export                 (copies cached photos, downloads missing ones from sansad.in)
//        npm run export -- --no-photos  (skip downloading; use only cached photos)
const fs = require('fs');
const path = require('path');
const { createApi } = require('../api');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'dist');
const DB = path.join(ROOT, 'db', 'netalekha.db');
const PHOTOS = path.join(ROOT, 'db', 'photos');
const MISSING = path.join(PHOTOS, 'missing.json'); // photos sansad.in does not have; not retried every build
const fetchPhotos = !process.argv.includes('--no-photos');

if (!fs.existsSync(DB)) { console.error('db/netalekha.db is missing. Run `npm run seed` first.'); process.exit(1); }
const api = createApi(DB);
const t0 = Date.now();
let files = 0; let bytes = 0;
const write = (rel, data) => {
  const f = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const s = typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data);
  fs.writeFileSync(f, s); files++; bytes += s.length;
};
const q = (o = {}) => new URLSearchParams(o);

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, 'public'), OUT, { recursive: true });

  // Tell the front end to read the static files
  const index = path.join(OUT, 'index.html');
  const html = fs.readFileSync(index, 'utf8').replace('<script src="/js/ui.js">', '<script>window.JD_STATIC = true;</script>\n  <script src="/js/ui.js">');
  if (!html.includes('JD_STATIC')) throw new Error('Could not mark index.html as static');
  fs.writeFileSync(index, html);

  // Fixed endpoints
  for (const name of ['summary', 'states', 'economy', 'trade', 'investments', 'fiscal', 'sources']) write(`data/${name}.json`, api.handle(`/api/${name}`, q()));
  for (const h of ['LS', 'RS']) {
    write(`data/pay-${h}.json`, api.handle('/api/pay', q({ house: h })));
    write(`data/how-${h}.json`, api.handle('/api/how', q({ house: h })));
  }
  for (const h of ['LS', 'RS', 'all']) write(`data/parties-${h}.json`, api.handle('/api/parties', q({ house: h })));

  // All sitting members with the fields the MP list filters and sorts on (the browser does the filtering)
  const list = api.all(`SELECT m.id, m.house, m.nominated, m.name, m.gender, m.age, m.party, p.color, p.alliance, m.state_code, COALESCE(s.name, 'Nominated') state, m.constituency, m.photo,
    m.terms, m.assets_cr, m.criminal_cases, m.attendance_pct, m.debates, m.questions, m.activity_score, m.grade, m.income_tax_dues_inr
    FROM mps m JOIN parties p ON p.abbr = m.party LEFT JOIN states s ON s.code = m.state_code WHERE m.status = 'Sitting'`);
  write('data/mps.json', list);

  // One file per member and per state
  const ids = api.all('SELECT id FROM mps').map((r) => r.id);
  for (const id of ids) write(`data/mps/${id}.json`, api.handle(`/api/mps/${id}`));
  const codes = api.all('SELECT code FROM states').map((r) => r.code);
  for (const c of codes) write(`data/states/${c}.json`, api.handle(`/api/states/${c}`));

  // Open data downloads
  write('download/netalekha.db', fs.readFileSync(DB));
  const ds = path.join(ROOT, 'data', 'real', 'dataset.json');
  if (fs.existsSync(ds)) write('download/dataset.json', fs.readFileSync(ds));

  // Photos: sansad.in blocks embedding on other sites, so they are served from this site
  fs.mkdirSync(PHOTOS, { recursive: true });
  const missing = new Set(fs.existsSync(MISSING) ? JSON.parse(fs.readFileSync(MISSING, 'utf8')) : []);
  const want = api.all("SELECT id, photo FROM mps WHERE status='Sitting' AND photo LIKE 'https://sansad.in/%'");
  const todo = want.filter((r) => !fs.existsSync(path.join(PHOTOS, `${r.id}.jpg`)) && !missing.has(r.id));
  let got = 0;
  if (fetchPhotos && todo.length) {
    console.log(`Downloading ${todo.length} photos from sansad.in…`);
    const queue = [...todo];
    await Promise.all(Array.from({ length: 6 }, async () => {
      for (let r; (r = queue.shift());) {
        try {
          const res = await fetch(r.photo, { signal: AbortSignal.timeout(20000) });
          const buf = Buffer.from(await res.arrayBuffer());
          if (res.ok && buf.length > 500 && /^image\//.test(res.headers.get('content-type') || 'image/')) { fs.writeFileSync(path.join(PHOTOS, `${r.id}.jpg`), buf); got++; } else missing.add(r.id);
        } catch { /* network error: try again next build */ }
      }
    }));
    fs.writeFileSync(MISSING, JSON.stringify([...missing].sort((a, b) => a - b)));
  }
  let photos = 0;
  for (const r of want) {
    const f = path.join(PHOTOS, `${r.id}.jpg`);
    if (fs.existsSync(f)) { write(`photo/${r.id}.jpg`, fs.readFileSync(f)); photos++; }
  }

  const mb = (bytes / 1048576).toFixed(1);
  console.log(`✔ Static site in dist/: ${files} files, ${mb} MB · ${ids.length} member pages · ${codes.length} states · ${photos}/${want.length} photos${got ? ` (${got} new)` : ''} · ${((Date.now() - t0) / 1000).toFixed(1)}s`);
})().catch((e) => { console.error(e); process.exit(1); });
