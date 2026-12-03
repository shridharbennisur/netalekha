// NetaLekha — data sync API. Re-downloads one group of sources, rebuilds the dataset and the database,
// then tells the server to switch to the new database. No restart needed.
//
//   GET  /api/sync                    sources, how often each changes, when each was last synced, running job
//   POST /api/sync/<group>[,<group>]  start a sync job → 202 { job }   (groups below, or "all", or "rebuild")
//                                     ?force=0 reuses cached pages and only fills gaps (default: re-download)
//   GET  /api/sync/jobs               recent jobs
//   GET  /api/sync/jobs/<id>          one job: status, current step, log, what changed
//   POST /api/sync/jobs/<id>/cancel   stop a running job (the current database stays as it was)
//
// Access: a signed-in admin (session cookie from /api/admin/login), or a script sending
// "Authorization: Bearer <SYNC_TOKEN>" (for cron). Anything else gets 401.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const SOURCES = [
  { group: 'totals', label: 'MPLADS headline totals', sources: ['MPLADS-eSAKSHI dashboard tiles'],
    feeds: 'How Your MP Works page: national fund totals for each House', changes: 'Every day', suggested: 'Daily', typical: 'Under 1 minute' },
  { group: 'mplads', label: 'MPLADS works per MP', sources: ['MPLADS-eSAKSHI dashboard (works recommended, sanctioned, completed, payments)'],
    feeds: 'Each MP\'s fund card, MPLADS ranking', changes: 'Every day as districts sanction works and pay contractors', suggested: 'Weekly (or nightly)', typical: '30–60 minutes, about 350 MB' },
  { group: 'activity', label: 'Parliament activity', sources: ['PRS Legislative Research — MP Track (Lok Sabha and Rajya Sabha)'],
    feeds: 'Attendance, questions, debates, private member bills, activity score and grade, session attendance, recent debates, pay-vs-work ranking',
    changes: 'During and shortly after each session of Parliament (Budget: Feb–Apr, Monsoon: Jul–Aug, Winter: Nov–Dec); unchanged between sessions', suggested: 'Weekly during a session, once after it ends', typical: '15–20 minutes' },
  { group: 'members', label: 'Who sits where', sources: ['sansad.in Lok Sabha and Rajya Sabha member APIs', 'Wikipedia seat history'],
    feeds: 'MP list, party strength, vacant seats, ministers, Rajya Sabha terms', changes: 'Occasionally: by-elections, deaths, resignations, Rajya Sabha elections, cabinet changes', suggested: 'Weekly', typical: 'Under 1 minute' },
  { group: 'affidavits', label: 'Sworn affidavits', sources: ['ADR / MyNeta — Lok Sabha 2024 and sitting Rajya Sabha'],
    feeds: 'Assets, liabilities, criminal cases, tax returns, tax and government dues', changes: 'Only when new members are elected (affidavits are fixed once filed)', suggested: 'After a by-election or Rajya Sabha election', typical: 'A few minutes; new members\' pages take about 7 seconds each' },
  { group: 'economy', label: 'Economy', sources: ['Wikipedia tables citing MoSPI, RBI, IMF, Ministry of Commerce, Union Budget'],
    feeds: 'GDP, state GSDP and per-capita income, trade, trading partners, FDI, ministry budgets', changes: 'A few times a year (GDP quarterly, trade monthly-to-yearly, budget each February)', suggested: 'Monthly', typical: 'Under 1 minute' },
  { group: 'fiscal', label: 'Centre ↔ States money', sources: ['Union Budget — Receipt Budget Annex-4 (tax devolution to states)', 'GSTN — March GST revenue report (GST collected in each state)'],
    feeds: 'Centre & States page and the money card on each state page', changes: 'Once a year (Union Budget on 1 February; GST full-year report in early April)', suggested: 'Monthly', typical: 'Under 1 minute' },
];
// Data that is not synced: it changes only by law or notification, so it is edited by hand in data/*.js
const MANUAL = [
  { file: 'data/mp-pay.js', what: 'MP salary, allowances, pension and perks', changes: 'When the Government notifies new rates in the Gazette (last: March 2025)' },
  { file: 'data/mplads.js', what: 'MPLADS rules and steps (headline totals are synced; these figures are the fallback)', changes: 'When MoSPI revises the MPLADS Guidelines (last: April 2023)' },
  { file: 'data/reference.js', what: 'States, party colours and alliances, flagship schemes, source list', changes: 'When alliances change or a new state/UT is formed' },
];
const GROUPS = SOURCES.map((s) => s.group);

function createSync({ root, rawDir, onRebuilt, snapshot, auth }) {
  const STATE_FILE = path.join(root, 'db', 'sync-jobs.json');
  let jobs = [];
  try { jobs = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { /* first run */ }
  // A job that was running when the server stopped did not finish
  jobs.filter((j) => j.status === 'running' || j.status === 'queued').forEach((j) => Object.assign(j, { status: 'failed', error: 'Server stopped during the job' }));
  let current = null;
  const save = () => fs.writeFileSync(STATE_FILE, JSON.stringify(jobs.slice(0, 30).map(({ child, ...j }) => j), null, 2));
  const pub = ({ child, ...j }) => j;

  function run(job) {
    const node = process.execPath;
    const s = (f) => path.join(root, f);
    const steps = [];
    if (job.groups.length) steps.push(['Downloading', [s('scripts/real-data/fetch-sources.js'), rawDir, `--only=${job.groups.join(',')}`, ...(job.force ? ['--force'] : [])]]);
    steps.push(['Building dataset', [s('scripts/real-data/build-dataset.js'), rawDir]]);
    steps.push(['Building database', [s('db/seed.js')]]);
    const before = snapshot();
    job.status = 'running'; job.started_at = new Date().toISOString(); save();
    const log = (line) => { job.log.push(line.split(rawDir).join('data/raw').split(root).join('.')); if (job.log.length > 400) job.log.splice(0, job.log.length - 400); };
    const next = (i) => {
      if (job.status === 'cancelled') return finish();
      if (i >= steps.length) {
        try { onRebuilt(); job.changes = diff(before, snapshot()); job.status = 'succeeded'; } catch (e) { job.status = 'failed'; job.error = `Database switch failed: ${e.message}`; }
        return finish();
      }
      const [name, argv] = steps[i];
      job.step = `${i + 1}/${steps.length} ${name}`; log(`▶ ${job.step}`); save();
      const child = spawn(node, ['--no-warnings', ...argv], { cwd: root, env: { ...process.env, RAW_DIR: rawDir } });
      job.child = child;
      let buf = '';
      const onData = (d) => { buf += d; const lines = buf.split('\n'); buf = lines.pop(); lines.forEach((l) => l.trim() && log(l)); };
      child.stdout.on('data', onData); child.stderr.on('data', onData);
      child.on('close', (code) => {
        job.child = null; if (buf.trim()) log(buf);
        if (job.status === 'cancelled') return finish();
        if (code !== 0) { job.status = 'failed'; job.error = `${name} exited with code ${code}`; return finish(); }
        next(i + 1);
      });
    };
    const finish = () => {
      job.finished_at = new Date().toISOString();
      job.duration_s = Math.round((Date.parse(job.finished_at) - Date.parse(job.started_at)) / 1000);
      job.step = null; current = null; save();
      console.log(`sync ${job.id} ${job.status}${job.error ? `: ${job.error}` : ''}`);
    };
    next(0);
  }

  function start(groups, force) {
    if (current) return { code: 409, body: { error: 'A sync is already running', job: pub(current) } };
    const job = { id: crypto.randomBytes(4).toString('hex'), groups, force, status: 'queued', step: null, created_at: new Date().toISOString(), log: [], changes: null, error: null };
    jobs.unshift(job); current = job; save();
    setImmediate(() => run(job));
    return { code: 202, body: { job: pub(job), status_url: `/api/sync/jobs/${job.id}` } };
  }

  function authorised(req) {
    const token = process.env.SYNC_TOKEN;
    const got = (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || req.headers['x-sync-token'] || '';
    if (token && got) return got.length === token.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(token));
    // Signed-in admin; writes must also come from this site
    return !!auth.session(req) && (req.method === 'GET' || auth.sameOrigin(req));
  }

  // Returns true if it handled the request
  function handle(req, res, url, send, lastSynced) {
    const p = url.pathname;
    if (p !== '/api/sync' && !p.startsWith('/api/sync/')) return false;
    if (!authorised(req)) { send(res, 401, { error: 'Sign in as admin, or send Authorization: Bearer <SYNC_TOKEN>' }); return true; }
    const m = req.method;
    if (p === '/api/sync' && m === 'GET') {
      const last = lastSynced();
      send(res, 200, {
        sources: SOURCES.map((s) => ({ ...s, last_synced: last[s.group] || null })), manual: MANUAL,
        running: current ? pub(current) : null, recent: jobs.slice(0, 5).map(({ log, ...j }) => ({ ...pub(j), log: undefined })),
        how: { start: 'POST /api/sync/<group>  e.g. /api/sync/activity or /api/sync/members,totals', all: 'POST /api/sync/all', rebuild: 'POST /api/sync/rebuild (no download)', status: 'GET /api/sync/jobs/<id>' },
      });
      return true;
    }
    if (p === '/api/sync/jobs' && m === 'GET') { send(res, 200, jobs.map(({ log, ...j }) => pub(j))); return true; }
    let r = p.match(/^\/api\/sync\/jobs\/([a-f0-9]+)$/);
    if (r && m === 'GET') {
      const job = jobs.find((j) => j.id === r[1]);
      send(res, job ? 200 : 404, job ? pub(job) : { error: 'No such job' }); return true;
    }
    r = p.match(/^\/api\/sync\/jobs\/([a-f0-9]+)\/cancel$/);
    if (r && m === 'POST') {
      const job = jobs.find((j) => j.id === r[1]);
      if (!job || job !== current) { send(res, 404, { error: 'No running job with that id' }); return true; }
      job.status = 'cancelled'; job.child?.kill('SIGTERM'); save();
      send(res, 200, { job: pub(job) }); return true;
    }
    r = p.match(/^\/api\/sync\/([a-z,]+)$/);
    if (r && m === 'POST') {
      const asked = r[1].split(',').filter(Boolean);
      const groups = asked.includes('all') ? GROUPS.filter((g) => g !== 'totals') : asked.includes('rebuild') ? [] : asked;
      const bad = groups.filter((g) => !GROUPS.includes(g));
      if (bad.length) { send(res, 400, { error: `Unknown group: ${bad.join(', ')}`, groups: [...GROUPS, 'all', 'rebuild'] }); return true; }
      const { code, body } = start([...new Set(groups)], url.searchParams.get('force') !== '0');
      send(res, code, body); return true;
    }
    send(res, 405, { error: 'Use GET /api/sync, POST /api/sync/<group>, GET /api/sync/jobs/<id>' });
    return true;
  }

  return { handle };
}

// What changed between two snapshots: numbers that moved, and members who joined or left
function diff(a, b) {
  const out = { numbers: [], joined: [], left: [] };
  for (const k of Object.keys(b.numbers)) if (JSON.stringify(a.numbers[k]) !== JSON.stringify(b.numbers[k])) out.numbers.push({ what: k, before: a.numbers[k] ?? null, after: b.numbers[k] ?? null });
  for (const [id, name] of Object.entries(b.members)) if (!(id in a.members)) out.joined.push(name);
  for (const [id, name] of Object.entries(a.members)) if (!(id in b.members)) out.left.push(name);
  out.summary = out.numbers.length || out.joined.length || out.left.length
    ? `${out.numbers.length} figure(s) changed${out.joined.length ? `, ${out.joined.length} member(s) joined` : ''}${out.left.length ? `, ${out.left.length} left` : ''}`
    : 'No change: the sources had nothing new';
  return out;
}

module.exports = { createSync, diff, SOURCES, MANUAL };
