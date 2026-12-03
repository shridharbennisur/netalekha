// Downloads raw source files into a cache folder (default: data/raw, or $RAW_DIR).
// Usage: node scripts/real-data/fetch-sources.js [rawDir] [--only=members,activity,...] [--force]
//
//   --only   run just these groups (default: all). Groups are listed in GROUPS below.
//   --force  re-download pages that can change (lists, member data, activity, MPLADS).
//            Without it, any file already in the cache is reused, so a plain run only fills gaps.
//            Affidavit detail pages never change once filed, so they are only downloaded when missing.
//
// Each finished group is stamped in <rawDir>/fetched.json, which the site shows as "last updated".
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const flag = (name) => args.find((a) => a.startsWith(`--${name}`));
const RAW = path.resolve(args.find((a) => !a.startsWith('--')) || process.env.RAW_DIR || path.join(__dirname, '..', '..', 'data', 'raw'));
const FORCE = !!flag('force');
const UA = { 'User-Agent': 'Mozilla/5.0 (NetaLekha open-data builder)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MPLADS_API = 'https://mplads.mospi.gov.in/rest/PreLoginDashboardData';
['myneta', 'prs', 'mplads', 'rs/myneta', 'rs/prs', 'rs/mplads', 'fiscal'].forEach((d) => fs.mkdirSync(path.join(RAW, d), { recursive: true }));

// Cached GET. fresh=true re-downloads; the old copy is kept if the download fails.
async function get(url, file, { fresh = false, delay = 1000 } = {}) {
  const out = path.join(RAW, file);
  if (!fresh && fs.existsSync(out) && fs.statSync(out).size > 2000) return fs.readFileSync(out, 'utf8');
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const body = await r.text();
      fs.writeFileSync(`${out}.tmp`, body); fs.renameSync(`${out}.tmp`, out);
      await sleep(delay);
      return body;
    } catch (e) {
      console.warn(`  retry ${attempt} ${url}: ${e.message}`);
      await sleep(3000 * attempt);
    }
  }
  console.error(`  ✖ failed ${url}`);
  return fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : null;
}

// Cached binary GET (PDFs). Only keeps the file if it really is a PDF.
async function getPdf(url, file, { fresh = FORCE } = {}) {
  const out = path.join(RAW, file);
  if (!fresh && fs.existsSync(out) && fs.statSync(out).size > 2000) return out;
  try {
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(120000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.subarray(0, 5).toString() !== '%PDF-') throw new Error('not a PDF');
    fs.writeFileSync(`${out}.tmp`, buf); fs.renameSync(`${out}.tmp`, out);
    console.log(`  ${file} ✓`);
  } catch (e) { console.warn(`  ✖ ${url}: ${e.message}`); } finally { await sleep(1000); }
  return fs.existsSync(out) ? out : null;
}

// MPLADS dashboard POST (some responses are 100 MB and take 15+ minutes)
async function mpladsPost(endpoint, body, file, { fresh = FORCE, timeout = 2400000 } = {}) {
  const out = path.join(RAW, file);
  if (!fresh && fs.existsSync(out) && fs.statSync(out).size > 200) return true;
  try {
    const r = await fetch(`${MPLADS_API}/${endpoint}`, { method: 'POST', headers: { ...UA, 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(timeout) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const text = await r.text();
    JSON.parse(text); // refuse truncated responses
    fs.writeFileSync(`${out}.tmp`, text); fs.renameSync(`${out}.tmp`, out);
    console.log(`  ${file} ✓ (${(text.length / 1e6).toFixed(1)} MB)`);
    return true;
  } catch (e) { console.error(`  ✖ ${file}: ${e.message} (keeping the previous copy)`); return false; } finally { await sleep(3000); }
}

// Follow a paginated list until two pages in a row add nothing new
async function crawlList(urlFor, fileFor, re, max) {
  const found = new Set(); let idle = 0;
  for (let p = 0; p < max && idle < 2; p++) {
    const html = await get(urlFor(p), fileFor(p), { fresh: FORCE });
    if (!html) break;
    const before = found.size;
    for (const m of html.matchAll(re)) found.add(m[1]);
    idle = found.size === before ? idle + 1 : 0;
  }
  return [...found];
}

const TILES = { 'allocated.json': "Allocated Limit for Hon'ble MPs", 'expenditure.json': 'Expenditure on Completed and On-going Works as on Date',
  'recommended.json': 'Works Recommended', 'sanctioned.json': 'Works Sanctioned', 'completed.json': 'Works Completed' };

const GROUPS = {
  // Who sits where — changes with by-elections, deaths, resignations, Rajya Sabha elections, cabinet changes
  async members() {
    await get('https://sansad.in/api_ls/member?loksabha=18&page=1&size=600&locale=en', 'sansad_members.json', { fresh: FORCE });
    await get('https://en.wikipedia.org/api/rest_v1/page/html/List_of_members_of_the_18th_Lok_Sabha', 'wiki_18ls.html', { fresh: FORCE });
    await get('https://sansad.in/api_rs/member/sitting-members?locale=en&size=3000&page=1', 'rs/sansad_members.json', { fresh: FORCE });
  },

  // Attendance, questions, debates — PRS updates these during and after each session
  async activity() {
    const ls = await crawlList((p) => `https://prsindia.org/mptrack?slug1=18th-lok-sabha&page=${p}&per-page=9`, (p) => `prs/list_${p}.html`,
      /href="\/mptrack\/18th-lok-sabha\/([a-z0-9-]+)"/g, 120);
    fs.writeFileSync(path.join(RAW, 'prs', 'slugs.json'), JSON.stringify(ls));
    console.log(`  Lok Sabha: ${ls.length} PRS pages`);
    let i = 0;
    for (const s of ls) { await get(`https://prsindia.org/mptrack/18th-lok-sabha/${s}`, `prs/mp_${s}.html`, { fresh: FORCE }); if (++i % 100 === 0) console.log(`  ${i}/${ls.length}`); }
    const rs = await crawlList((p) => `https://prsindia.org/mptrack?slug1=rajya-sabha&page=${p}&per-page=9`, (p) => `rs/prs/list_${p}.html`,
      /href="\/mptrack\/rajya-sabha\/([a-z0-9-]+)"/g, 60);
    console.log(`  Rajya Sabha: ${rs.length} PRS pages`);
    i = 0;
    for (const s of rs) { await get(`https://prsindia.org/mptrack/rajya-sabha/${s}`, `rs/prs/mp_${s}.html`, { fresh: FORCE }); if (++i % 100 === 0) console.log(`  ${i}/${rs.length}`); }
  },

  // Sworn affidavits — fixed once filed; the lists change only when new members are elected
  async affidavits() {
    for (let p = 1; p <= 40; p++) {
      const html = await get(`https://myneta.info/LokSabha2024/index.php?action=summary&subAction=winner_analyzed&sort=candidate&page=${p}`, `myneta/p${p}.html`, { fresh: FORCE });
      if (!html || !/candidate\.php\?candidate_id/.test(html)) break;
    }
    const winners = require('./parse-sources').parseMyneta(path.join(RAW, 'myneta'));
    console.log(`  Lok Sabha: ${winners.length} affidavits`);
    for (const c of winners) await get(`https://myneta.info/LokSabha2024/candidate.php?candidate_id=${c.myneta_id}`, `myneta/c_${c.myneta_id}.html`);
    const rsHome = await get('https://www.myneta.info/rajsab09aff/', 'rs/myneta/p1.html', { fresh: FORCE });
    const rsIds = [...new Set([...(rsHome || '').matchAll(/candidate\.php\?candidate_id=(\d+)/g)].map((m) => m[1]))];
    console.log(`  Rajya Sabha: ${rsIds.length} affidavits`);
    for (const id of rsIds) await get(`https://www.myneta.info/rajsab09aff/candidate.php?candidate_id=${id}`, `rs/myneta/c_${id}.html`);
  },

  // MPLADS headline totals — small, changes every day
  async totals() {
    await mpladsPost('getTilesData', { uname: '0,0,0,2' }, 'mplads/tiles.json', { fresh: true, timeout: 120000 });
    await mpladsPost('getTilesData', { uname: '0,0,0,1' }, 'rs/mplads/tiles.json', { fresh: true, timeout: 120000 });
  },

  // MPLADS per-MP works — changes every day; about 350 MB and 30–60 minutes in all
  async mplads() {
    await GROUPS.totals();
    for (const [file, key] of Object.entries(TILES)) await mpladsPost('getTilesReportData', { combo: '0,0,0,2,7', key }, `mplads/${file}`);
    for (const [file, key] of Object.entries(TILES)) await mpladsPost('getTilesReportData', { combo: '0,0,0,1,0', key }, `rs/mplads/${file}`);
  },

  // Centre ↔ States money: tax devolution (Union Budget, Receipt Budget Annex-4) and GST collected in each state
  // (GSTN's March report covers the whole financial year). Both are published once a year.
  async fiscal() {
    const { pdfRows } = require('./pdf-rows');
    const { parseAnnex4 } = require('./parse-fiscal');
    const cur = await getPdf('https://www.indiabudget.gov.in/doc/rec/annex4.pdf', 'fiscal/annex4_current.pdf', { fresh: FORCE });
    if (cur) {
      const y = Number(parseAnnex4(pdfRows(cur)).fy.slice(0, 4)); // current budget is for y-(y+1)
      for (const k of [1, 2]) { // earlier budgets stay online under /budget<YYYY-YY>/
        await getPdf(`https://www.indiabudget.gov.in/budget${y - k}-${String(y - k + 1).slice(-2)}/doc/rec/annex4.pdf`,
          `fiscal/annex4_${y - k}-${String(y - k + 1).slice(-2)}.pdf`, { fresh: false });
      }
    }
    // GST: look for "revenue collections for the month of Mar(ch), YYYY" in GSTN's news feed. The feed lists only the
    // latest 20 items, so report links found are remembered in gst_reports.json (seeded with the March 2026 report).
    const listFile = path.join(RAW, 'fiscal', 'gst_reports.json');
    const known = fs.existsSync(listFile) ? JSON.parse(fs.readFileSync(listFile, 'utf8'))
      : { 2026: 'https://tutorial.gst.gov.in/downloads/news/monthly_gst_data_for_mar_2026_for_publishing_final.pdf' };
    try {
      const r = await fetch('https://www.gst.gov.in/fomessage/newsupdates', { headers: UA, signal: AbortSignal.timeout(60000) });
      for (const it of (await r.json()).data || []) {
        const m = String(it.title).match(/revenue collections for the month of Mar(?:ch)?,?\s+(\d{4})/i);
        if (!m || known[m[1]]) continue;
        const d = await (await fetch(`https://www.gst.gov.in/fomessage/newsupdates/${it.id}`, { headers: UA, signal: AbortSignal.timeout(60000) })).json();
        const pdf = String(d.data?.[0]?.content || '').match(/href="(https:[^"]+\.pdf)"/i);
        if (pdf) { known[m[1]] = pdf[1]; console.log(`  new GST March report: ${m[1]}`); }
      }
    } catch (e) { console.warn(`  GSTN news feed: ${e.message}`); }
    fs.writeFileSync(listFile, JSON.stringify(known, null, 2));
    for (const [year, url] of Object.entries(known)) await getPdf(url, `fiscal/gst_mar_${year}.pdf`, { fresh: false });
  },

  // State GDP, national GDP, trade, FDI, budget — published yearly or quarterly
  async economy() {
    const WIKI = {
      'List_of_Indian_states_and_union_territories_by_GDP.html': 'List_of_Indian_states_and_union_territories_by_GDP',
      'List_of_Indian_states_and_union_territories_by_GDP_per_capita.html': 'List_of_Indian_states_and_union_territories_by_GDP_per_capita',
      'States_and_union_territories_of_India.html': 'States_and_union_territories_of_India',
      'Literacy_in_India.html': 'Literacy_in_India',
      'Economy_of_India.html': 'Economy_of_India',
      'Foreign_trade_of_India.html': 'Foreign_trade_of_India',
      'trading_partners.html': 'List_of_largest_trading_partners_of_India',
      'Foreign_direct_investment_in_India.html': 'Foreign_direct_investment_in_India',
      '2025_Union_budget_of_India.html': '2025_Union_budget_of_India',
    };
    for (const [file, title] of Object.entries(WIKI)) await get(`https://en.wikipedia.org/api/rest_v1/page/html/${title}`, file, { fresh: FORCE });
  },
};

(async () => {
  const only = flag('only') ? flag('only').split('=')[1].split(',').map((s) => s.trim()).filter(Boolean) : Object.keys(GROUPS).filter((g) => g !== 'totals');
  const bad = only.filter((g) => !GROUPS[g]);
  if (bad.length) { console.error(`Unknown group(s): ${bad.join(', ')}. Use: ${Object.keys(GROUPS).join(', ')}`); process.exit(2); }
  console.log(`Raw cache: ${RAW}${FORCE ? ' · force refresh' : ''} · groups: ${only.join(', ')}`);
  const stampFile = path.join(RAW, 'fetched.json');
  for (const [i, g] of only.entries()) {
    console.log(`${i + 1}/${only.length} ${g}`);
    const t0 = Date.now();
    await GROUPS[g]();
    const stamps = fs.existsSync(stampFile) ? JSON.parse(fs.readFileSync(stampFile, 'utf8')) : {};
    stamps[g] = new Date().toISOString();
    if (g === 'mplads') stamps.totals = stamps[g];
    fs.writeFileSync(stampFile, JSON.stringify(stamps, null, 2));
    console.log(`  ✓ ${g} in ${Math.round((Date.now() - t0) / 1000)}s`);
  }
  fs.writeFileSync(path.join(RAW, 'fetched_at.txt'), new Date().toISOString());
  console.log('✔ done');
})();
