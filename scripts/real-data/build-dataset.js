// Merge downloaded sources into data/real/dataset.json (the snapshot db/seed.js loads).
// Usage: node scripts/real-data/build-dataset.js [rawDir]
const fs = require('fs');
const path = require('path');
const { text, tableGrid } = require('./html');
const { parseWiki } = require('./parse-wiki');
const { parseMyneta, parseMynetaCandidate, parsePrs } = require('./parse-sources');
const REF = require('../../data/reference');
const { parseMplads } = require('./parse-mplads');

const RAW = path.resolve(process.argv[2] || path.join(__dirname, '..', '..', 'data', 'raw'));
const OUT = path.join(__dirname, '..', '..', 'data', 'real', 'dataset.json');
const read = (f) => fs.readFileSync(path.join(RAW, f), 'utf8');
const exists = (f) => fs.existsSync(path.join(RAW, f));

const norm = (s) => String(s || '').toLowerCase().replace(/&/g, 'and').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, '');
const tokens = (s) => new Set(String(s || '').toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter((w) => w.length > 1 && !['dr', 'shri', 'smt', 'adv', 'prof', 'kumari', 'sushri'].includes(w)));
const sim = (a, b) => { const A = tokens(a); const B = tokens(b); let n = 0; A.forEach((t) => { if (B.has(t)) n++; }); return n / Math.max(1, Math.min(A.size, B.size)); };
const n = (s) => { const v = Number(String(s).replace(/[₹$,%\s]/g, '').replace(/[–−]/g, '-')); return Number.isFinite(v) && String(s).trim() !== '' ? v : null; };

// ── States ───────────────────────────────────────────
const stateByNorm = new Map();
REF.STATES.forEach((s) => stateByNorm.set(norm(s[1]), s[0]));
[['keralam', 'KL'], ['dadraandnagarhaveli', 'DN'], ['damananddiu', 'DN'], ['andamanandnicobar', 'AN'], ['andamanandnicobarislands', 'AN'], ['dadraandnagarhavelianddamananddiu', 'DN'], ['jammuandkashmir', 'JK'], ['nctofdelhi', 'DL'], ['delhinct', 'DL'], ['odisha', 'OD'], ['orissa', 'OD'], ['pondicherry', 'PY']]
  .forEach(([k, v]) => stateByNorm.set(k, v));
const stateCode = (name) => stateByNorm.get(norm(String(name).replace(/\*|\(.*?\)/g, ''))) || null;

function wikiTables(file) {
  return [...read(file).matchAll(/<table[^>]*wikitable[^>]*>[\s\S]*?<\/table>/gi)].map((m) => tableGrid(m[0]));
}

const states = {};
REF.STATES.forEach(([code, name, type, region, capital, col, row]) => {
  states[code] = { code, name, type, region, capital, tile_col: col, tile_row: row, seats: 0, gsdp_history: [], growth_history: [], per_capita_history: [] };
});

// GSDP history (₹ billion → ₹ lakh crore) and nominal growth
{
  const t = wikiTables('List_of_Indian_states_and_union_territories_by_GDP.html');
  const hist = t.find((g) => /2011/.test(g[0].map((c) => c.text).join()) && g[0].length > 8);
  const grow = t.find((g) => g !== hist && /2012/.test(g[0].map((c) => c.text).join()) && g[0].length > 8);
  const years = hist[0].slice(1).map((c) => c.text.replace('–', '-'));
  hist.slice(1).forEach((r) => {
    const c = stateCode(r[0]?.text); if (!c) return;
    states[c].gsdp_history = years.map((y, i) => ({ year: y, gsdp_lakh_cr: n(r[i + 1]?.text) != null ? Math.round(n(r[i + 1].text)) / 1000 : null })).filter((x) => x.gsdp_lakh_cr);
  });
  const gy = grow[0].slice(1).map((c) => c.text.replace('–', '-'));
  grow.slice(1).forEach((r) => {
    const c = stateCode(r[0]?.text); if (!c) return;
    states[c].growth_history = gy.map((y, i) => ({ year: y, nominal_growth_pct: n(r[i + 1]?.text) })).filter((x) => x.nominal_growth_pct != null);
  });
}
// Per-capita NSDP history
{
  const t = wikiTables('List_of_Indian_states_and_union_territories_by_GDP_per_capita.html');
  const g = t.find((x) => /2011/.test(x[0].map((c) => c.text).join()));
  const iName = g[0].findIndex((c) => /state/i.test(c.text));
  const years = g[0].slice(iName + 1).map((c) => c.text.replace('–', '-'));
  g.slice(1).forEach((r) => {
    const c = stateCode(r[iName]?.text); if (!c) return;
    states[c].per_capita_history = years.map((y, i) => ({ year: y, inr: n(r[iName + 1 + i]?.text) })).filter((x) => x.inr);
  });
}
// Population (Census 2011)
{
  const t = wikiTables('States_and_union_territories_of_India.html');
  t.slice(0, 2).forEach((g) => {
    const iPop = g[0].findIndex((c) => /population/i.test(c.text));
    const iArea = g[0].findIndex((c) => /area/i.test(c.text));
    g.slice(1).forEach((r) => {
      const c = stateCode(r[0]?.text); if (!c) return;
      states[c].population_2011 = n(r[iPop]?.text);
      states[c].area_km2 = n(r[iArea]?.text);
    });
  });
  // Ladakh & J&K were one state in 2011 — the table lists them separately post-2019.
}
// Literacy (Census 2011)
{
  const t = wikiTables('Literacy_in_India.html');
  const g = t.find((x) => /2011/.test(x[0].map((c) => c.text).join()) && /State/i.test(x[0][0].text));
  const i = g[0].findIndex((c) => c.text === '2011');
  g.slice(1).forEach((r) => { const c = stateCode(r[0]?.text); if (c) states[c].literacy_2011 = n(r[i]?.text); });
}

// ── Seats & members ──────────────────────────────────
const seats = parseWiki(path.join(RAW, 'wiki_18ls.html')).map((s) => {
  if (s.current && /^vacant$/i.test(s.current.name)) s.current = null;
  return { ...s, state_code: stateCode(s.state) };
});
seats.forEach((s) => { states[s.state_code].seats++; });

const sansad = JSON.parse(read('sansad_members.json')).membersDtoList;
const myneta = parseMyneta(path.join(RAW, 'myneta'));
const prs = exists('prs') ? parsePrs(path.join(RAW, 'prs')) : [];

const PARTY_MAP = { 'J&KNC': 'JKNC', SS: 'SHS', 'Ind.': 'IND', NCPSP: 'NCP(SP)', 'LJSP(RV)': 'LJP(RV)', SHSUBT: 'SS(UBT)', KEC: 'KC', 'YSR Congress Party': 'YSRCP', 'HAM (S)': 'HAM', 'Apna Dal (S)': 'AD(S)', 'CPI(ML)(L)': 'CPI(ML)L', 'ASP (KR)': 'ASP(KR)' };
const cleanCon = (c) => norm(String(c).replace(/\((SC|ST)\)/gi, '').replace(/\bburdwan\b/i, 'bardhaman').replace(/\bdadar\b/i, 'dadra'));
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const conSim = (a, b) => { const x = cleanCon(a); const y = cleanCon(b); if (x === y) return 1; if (x.startsWith(y) || y.startsWith(x)) return 0.9; return 1 - lev(x, y) / Math.max(x.length, y.length); };
// Best seat(s) for a constituency name, optionally within a state. Returns all seats tied at the best score.
function findSeats(st, con) {
  const pool = seats.filter((s) => !st || s.state_code === st);
  const scored = pool.map((s) => ({ s, v: conSim(s.constituency, con) })).sort((a, b) => b.v - a.v);
  if (!scored.length || scored[0].v < 0.72) return [];
  return scored.filter((x) => x.v === scored[0].v).map((x) => x.s);
}
const findSeat = (st, con) => findSeats(st, con)[0] || null;
const sameSeat = (m, s) => m.state_code === s.state_code && m.constituency === s.constituency;

const unmatched = { sansad: [], myneta: [], prs: [], mplads: [] };
const members = sansad.map((m) => {
  const st = stateCode(m.stateName);
  const seat = findSeat(st, m.constName);
  if (!seat) unmatched.sansad.push(`${m.stateName}/${m.constName}`);
  return {
    mpsno: m.mpsno, name: m.mpFirstLastName.replace(/\s+/g, ' ').trim(), title: m.initial, gender: m.gender,
    party: PARTY_MAP[m.partySname] || m.partySname, party_name: m.partyFname, state_code: st, constituency: seat ? seat.constituency : m.constName,
    seat_type: seat ? seat.reserved : null, status: m.status, age: m.age, dob: m.dob, terms: m.noOfTerms,
    education: m.qualification, profession: m.profession, photo: m.imageUrl, sansad_url: `https://sansad.in/ls/members/biography/${m.mpsno}?from=members`, house: 'LS',
  };
});

// MyNeta → member (constituency + name similarity)
const nameSim = (a, b) => Math.max(sim(a, b), 1 - lev(norm(a), norm(b)) / Math.max(norm(a).length, norm(b).length, 1));
myneta.forEach((a) => {
  const ss = findSeats(null, a.constituency);
  const pool = members.filter((m) => ss.some((s) => sameSeat(m, s)));
  // MyNeta lists June-2024 general-election winners. In seats that later had a by-election the
  // winner is a *former* holder, so score former holders (Wikipedia history) as well and skip if one wins.
  const former = ss.flatMap((s) => s.previous.map((p) => ({ m: null, s: nameSim(p.name, a.name) })));
  const scored = [...pool.map((m) => ({ m, s: nameSim(m.name, a.name) })), ...former].sort((x, y) => y.s - x.s);
  let best = scored[0];
  // Fallback 1: seat never changed hands and has exactly one member → that member (name spelt differently)
  if ((!best || !best.m || best.s < 0.5) && pool.length === 1 && !former.length && ss.length === 1) best = { m: pool[0], s: 1 };
  // Fallback 2: same person sitting for another seat (won two seats, kept one) → exact name match anywhere
  if (!best || !best.m || best.s < 0.5) {
    const g = members.filter((m) => m.status === 'Sitting' && norm(m.name) === norm(a.name));
    if (g.length === 1) best = { m: g[0], s: 1 };
  }
  if (best && best.m && best.s >= 0.5) {
    Object.assign(best.m, { assets_inr: a.assets_inr, liabilities_inr: a.liabilities_inr, criminal_cases: a.criminal_cases, affidavit_education: a.education, myneta_url: `https://myneta.info/LokSabha2024/candidate.php?candidate_id=${a.myneta_id}` });
  } else unmatched.myneta.push(`${a.constituency}/${a.name}`);
});

// MPLADS dashboard → member (state + constituency, confirmed by name; or a strong name match within the state)
const mplads = exists('mplads') ? parseMplads(path.join(RAW, 'mplads')) : [];
mplads.forEach((r) => {
  const st = stateCode(String(r.state).replace(/^the\s+/i, ''));
  const con = String(r.constituency).replace(/_[A-Z]{2,3}$/, '');
  const pool = members.filter((m) => m.state_code === st && !m.mplads);
  const scored = pool.map((m) => ({ m, c: conSim(m.constituency, con), s: nameSim(m.name, r.name) }))
    .sort((a, b) => (b.c >= 0.72) - (a.c >= 0.72) || b.s - a.s);
  let best = scored.find((x) => (x.c >= 0.72 && x.s >= 0.4) || x.s >= 0.75);
  // Same seat, spelt differently ("Kani K Navas" = "Navaskani K"): accept when exactly one sitting member holds it
  const seatMates = scored.filter((x) => x.c >= 0.9 && x.m.status === 'Sitting');
  if (!best && seatMates.length === 1) best = seatMates[0];
  if (best) best.m.mplads = { allocated: r.allocated, recommended_n: r.recommended_n, recommended: r.recommended, sanctioned_n: r.sanctioned_n,
    sanctioned: r.sanctioned, completed_n: r.completed_n, completed: r.completed, spent: r.spent, mplads_name: r.name,
    activities: Object.fromEntries(Object.entries(r.activities).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, v]) => [k, Math.round(v)])) };
  else unmatched.mplads.push(`${r.state}/${r.constituency}/${r.name}`);
});

// Full affidavit page → income in tax returns, tax & government dues (as declared at nomination, 2024)
members.forEach((m) => {
  const id = m.myneta_url?.match(/candidate_id=(\d+)/)?.[1];
  if (id && exists(`myneta/c_${id}.html`)) m.tax = parseMynetaCandidate(path.join(RAW, 'myneta', `c_${id}.html`));
});

// PRS → member (state + constituency, then name)
prs.forEach((p) => {
  const st = stateCode(p.state);
  const ss = findSeats(st, p.constituency);
  const pool2 = members.filter((m) => ss.some((s) => sameSeat(m, s)));
  const best = pool2.map((m) => ({ m, s: nameSim(m.name, p.slug.replace(/-/g, ' ')) })).sort((x, y) => y.s - x.s)[0];
  if (!best || best.s < 0.45) { unmatched.prs.push(`${p.state}/${p.constituency}/${p.slug}`); return; }
  Object.assign(best.m, {
    prs_url: `https://prsindia.org/mptrack/18th-lok-sabha/${p.slug}`, prs_period: p.period,
    attendance_pct: p.attendance.mp, attendance_nat: p.attendance.national, attendance_state: p.attendance.state,
    debates: p.debates.mp, debates_nat: p.debates.national, debates_state: p.debates.state,
    questions: p.questions.mp, questions_nat: p.questions.national, questions_state: p.questions.state,
    private_bills: p.privateBills.mp, private_bills_nat: p.privateBills.national,
    sessions: p.sessions, recent_debates: p.recentDebates,
  });
});

// ── Rajya Sabha (sitting members) ───────────────────
// sansad.in RS member numbers overlap Lok Sabha ones, so RS ids are offset.
const RS_OFFSET = 100000;
const RS_PARTY = { 'J&KNC': 'JKNC', SS: 'SHS', 'NCP-SCP': 'NCP(SP)', 'SS-UBT': 'SS(UBT)', 'IND.': 'IND', 'NOM.': 'NOM', 'UPP(L)': 'UPPL', 'RPI (ATWL)': 'RPI(A)' };
const dmy = (s) => { const d = String(s || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/); return d ? `${d[3]}-${d[2]}-${d[1]}` : null; };
const rsUnmatched = { myneta: [], prs: [], mplads: [] };
const rsMembers = !exists('rs/sansad_members.json') ? [] : JSON.parse(read('rs/sansad_members.json')).records
  .filter((r) => r.mpFlag === 1 && r.status === 'Sitting').map((r) => {
    const stName = r.state.trim(); const nominated = /^nominated$/i.test(stName);
    const code = RS_PARTY[r.partyCode] || r.partyCode;
    return {
      mpsno: RS_OFFSET + r.mpsno, house: 'RS', nominated, name: `${r.firstName.trim()} ${r.lastName.trim()}`.replace(/\s+/g, ' ').trim(),
      title: r.initial.trim() || null, gender: r.gender, party: code, party_name: code === 'NOM' ? 'Nominated' : code === 'IND' ? 'Independent & Others' : r.party.trim(),
      state_code: nominated ? null : stateCode(stName), constituency: nominated ? 'Nominated' : stName, seat_type: null, status: 'Sitting',
      age: r.age, dob: r.dob, terms: r.termCount, minister: !!r.currentMinister, service_start: dmy(r.notificationDate), term_end: dmy(r.expirationDate),
      photo: r.imageUrl, sansad_url: 'https://sansad.in/rs/members',
    };
  });
rsMembers.filter((m) => !m.nominated && !m.state_code).forEach((m) => console.warn(`  ⚠ RS state not recognised: ${m.constituency}`));
// Same state (or both nominated), best name match
const rsBest = (st, nm, min, extra = () => true, soft = false) => {
  const nominated = /^nominated/i.test(String(st).trim());
  const code = nominated ? null : stateCode(st);
  const pool = rsMembers.filter((m) => (nominated ? m.nominated : m.state_code === code) && extra(m));
  const ranked = pool.map((m) => ({ m, s: nameSim(m.name, nm) })).sort((a, b) => b.s - a.s);
  const best = ranked[0];
  if (best && best.s >= min) return best.m;
  // soft: same first name, and nobody else in the state has it ("Alka Singh" = "Alka Gurjar", Rajasthan)
  if (soft && best && best.s >= 0.5) {
    const first = (x) => [...tokens(x)][0];
    const same = ranked.filter((r) => first(r.m.name) === first(nm));
    if (first(nm) && same.length === 1 && same[0] === best) return best.m;
  }
  // Nominated members are filed under a state on some sites: accept a near-exact name match anywhere
  const any = rsMembers.filter(extra).map((m) => ({ m, s: nameSim(m.name, nm) })).sort((a, b) => b.s - a.s);
  return any[0] && any[0].s >= 0.85 && (!any[1] || any[1].s < any[0].s) ? any[0].m : null;
};
if (exists('rs/myneta')) {
  // RS table columns: candidate, party, state (parseMyneta reads them as constituency=party, party=state)
  // MyNeta uses the name on the affidavit, which can differ from the sansad.in name
  // 'sangita' (UP): affidavit filed 2024 (latest return 2023-24), PhD → Dr. Sangeeta Balwant, not Sangeeta Yadav (elected 2022)
  const RS_ALIAS = { 'mohd. imaran khan': 'Imran Pratapgarhi', 'sri dr bandi partha saradhi': 'Parthasaradhi Reddy', sangita: 'Sangeeta Balwant' };
  parseMyneta(path.join(RAW, 'rs', 'myneta')).forEach((a) => {
    const m = rsBest(a.party, RS_ALIAS[a.name.toLowerCase().trim()] || a.name, 0.5, (x) => x.assets_inr == null);
    if (!m) { rsUnmatched.myneta.push(`${a.party}/${a.name}`); return; }
    Object.assign(m, { assets_inr: a.assets_inr, liabilities_inr: a.liabilities_inr, criminal_cases: a.criminal_cases, affidavit_education: a.education,
      myneta_url: `https://www.myneta.info/rajsab09aff/candidate.php?candidate_id=${a.myneta_id}` });
    const f = `rs/myneta/c_${a.myneta_id}.html`;
    if (exists(f)) m.tax = parseMynetaCandidate(path.join(RAW, f));
  });
}
if (exists('rs/prs')) {
  // PRS lists former members too: only use pages of members still in office
  parsePrs(path.join(RAW, 'rs', 'prs')).filter((p) => !p.end || /in office/i.test(p.end)).forEach((p) => {
    const m = rsBest(p.state || '', p.slug.replace(/-/g, ' '), 0.45, (x) => !x.prs_url);
    if (!m) { rsUnmatched.prs.push(`${p.state}/${p.slug}`); return; }
    Object.assign(m, {
      prs_url: `https://prsindia.org/mptrack/rajya-sabha/${p.slug}`, prs_period: p.period,
      attendance_pct: p.attendance.mp, attendance_nat: p.attendance.national, attendance_state: p.attendance.state,
      debates: p.debates.mp, debates_nat: p.debates.national, debates_state: p.debates.state,
      questions: p.questions.mp, questions_nat: p.questions.national, questions_state: p.questions.state,
      private_bills: p.privateBills.mp, private_bills_nat: p.privateBills.national,
      sessions: p.sessions, recent_debates: p.recentDebates,
    });
  });
}
const rsMplads = exists('rs/mplads') ? parseMplads(path.join(RAW, 'rs', 'mplads')) : [];
rsMplads.forEach((r) => {
  const nm = String(r.name).replace(/\(\d{4}-\d{2,4}\)/g, '');
  const m = rsBest(String(r.state).replace(/^the\s+/i, ''), nm, 0.6, (x) => !x.mplads, true);
  if (!m) { rsUnmatched.mplads.push(`${r.state}/${r.name}`); return; }
  m.mplads = { allocated: r.allocated, recommended_n: r.recommended_n, recommended: r.recommended, sanctioned_n: r.sanctioned_n,
    sanctioned: r.sanctioned, completed_n: r.completed_n, completed: r.completed, spent: r.spent, mplads_name: r.name,
    activities: Object.fromEntries(Object.entries(r.activities).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, v]) => [k, Math.round(v)])) };
});
members.push(...rsMembers);

// Seat → sitting member id (Lok Sabha only)
seats.forEach((s) => {
  const sitting = members.filter((m) => m.house === 'LS' && sameSeat(m, s) && m.status === 'Sitting');
  if (sitting.length > 1) console.warn(`  ⚠ ${sitting.length} sitting members for ${s.state_code}/${s.constituency}`);
  s.mpsno = sitting.length ? sitting[0].mpsno : null;
  s.former = members.filter((m) => m.house === 'LS' && sameSeat(m, s) && m.status !== 'Sitting')
    .map((m) => ({ mpsno: m.mpsno, name: m.name, status: m.status }));
});

// ── National economy ─────────────────────────────────
const national = {};
{
  const g = wikiTables('Economy_of_India.html')[0];
  const head = g[0].map((c) => c.text);
  const iN = head.findIndex((h) => /GDP\(in Bil\. US\$nominal\)/i.test(h.replace(/\s/g, '')) || /nominal\)$/i.test(h) && /GDP\(in/i.test(h));
  const iPC = head.findIndex((h) => /per capita\(in US\$ nominal\)/i.test(h));
  const iG = head.findIndex((h) => /growth/i.test(h));
  const iInf = head.findIndex((h) => /inflation/i.test(h));
  const iDebt = head.findIndex((h) => /debt/i.test(h));
  national.gdp = g.slice(1).map((r) => ({ year: Number(r[0]?.text.slice(0, 4)), gdp_usd_bn: n(r[iN]?.text), per_capita_usd: n(r[iPC]?.text), growth_pct: n(r[iG]?.text), inflation_pct: n(r[iInf]?.text), debt_pct_gdp: n(r[iDebt]?.text) }))
    .filter((r) => r.year >= 2010 && r.gdp_usd_bn && r.year <= new Date().getFullYear() - 1);
  national.gdp_source = 'IMF World Economic Outlook (via Wikipedia "Economy of India")';
}
{
  const t = wikiTables('trading_partners.html');
  const fy = t[0];
  national.trade_fy = fy.slice(2).map((r) => ({ year: r[0].text.replace('–', '-'), merch_exports: n(r[1].text), merch_imports: n(r[2].text), services_exports: n(r[5].text), services_imports: n(r[6].text), total_exports: n(r[9].text), total_imports: n(r[10].text) })).filter((r) => r.merch_exports);
  national.partners = t[1].slice(1).filter((r) => n(r[0]?.text)).map((r) => ({ rank: n(r[0].text), country: r[1].text, exports_bn: n(r[2].text), imports_bn: n(r[3].text), total_bn: n(r[4].text), balance_bn: n(r[5].text) }));
  national.trade_source = 'Ministry of Commerce & Industry, FY 2025-26 (via Wikipedia "List of largest trading partners of India")';
  const cal = wikiTables('Foreign_trade_of_India.html')[1];
  national.trade_calendar = cal.slice(1).map((r) => ({ year: n(r[0].text), exports_bn: n(r[1].text), imports_bn: n(r[2].text) })).filter((r) => r.year && r.year >= 2010).sort((a, b) => a.year - b.year);
}
{
  const t = text(read('Foreign_direct_investment_in_India.html'));
  const grab = (re) => { const m = t.match(re); return m ? Number(m[1]) : null; };
  national.net_fdi = [
    { year: '2022-23', net_bn: grab(/\$\s?([\d.]+) billion in FY 2022-23/) },
    { year: '2023-24', net_bn: grab(/\$\s?([\d.]+)\s*billion in FY 2023-24/) },
    { year: '2024-25', net_bn: grab(/\$\s?([\d.]+) billion in FY 2024-25/) },
    { year: '2025-26', net_bn: grab(/FY 2025-26 to \$([\d.]+) billion/) },
  ].filter((r) => r.net_bn != null);
  national.fdi_source = 'RBI net FDI (via Wikipedia "Foreign direct investment in India")';
}
{
  const g = wikiTables('2025_Union_budget_of_India.html').find((x) => /Ministry/i.test(x[0][0]?.text));
  national.budget_ministries = g.slice(1).map((r) => ({ ministry: r[0].text.replace(/^Ministry of /, ''), crore: n(r[1]?.text), share_pct: n(r[2]?.text) })).filter((r) => r.crore && !/^total/i.test(r.ministry));
  national.budget_source = 'Union Budget 2025-26, Budget Estimates (via Wikipedia "2025 Union budget of India")';
}

// finalize states
Object.values(states).forEach((s) => {
  const lastG = s.gsdp_history[s.gsdp_history.length - 1];
  s.gsdp_lakh_cr = lastG?.gsdp_lakh_cr ?? null; s.gsdp_year = lastG?.year ?? null;
  const lastGr = s.growth_history[s.growth_history.length - 1];
  s.nominal_growth_pct = lastGr?.nominal_growth_pct ?? null; s.growth_year = lastGr?.year ?? null;
  const lastPc = s.per_capita_history[s.per_capita_history.length - 1];
  s.per_capita_inr = lastPc?.inr ?? null; s.per_capita_year = lastPc?.year ?? null;
});

// MPLADS headline tiles (live totals) → { allocated_cr, recommended_n, recommended_cr, … }
function mpladsTiles(file) {
  if (!exists(file)) return null;
  const j = JSON.parse(read(file));
  const cr = (v) => { const s = [].concat(v || []).find((x) => /crore/i.test(String(x))); return s ? Number(String(s).replace(/[^\d.]/g, '')) : null; };
  const cnt = (v) => { const a = [].concat(v || []); return a.length === 3 ? Number(a[0]) : null; };
  const t = {
    allocated_cr: cr(j["Allocated Limit for Hon'ble MPs"]), spent_cr: cr(j['Expenditure on Completed and On-going Works as on Date']),
    recommended_n: cnt(j['Works Recommended']), recommended_cr: cr(j['Works Recommended']),
    sanctioned_n: cnt(j['Works Sanctioned']), sanctioned_cr: cr(j['Works Sanctioned']),
    completed_n: cnt(j['Works Completed']), completed_cr: cr(j['Works Completed']),
    calamity_n: cnt(j['Amount consented for Calamity']), calamity_cr: cr(j['Amount consented for Calamity']),
    as_of: fs.statSync(path.join(RAW, file)).mtime.toISOString().slice(0, 10),
  };
  return t.allocated_cr ? t : null;
}

// ── Centre ↔ States money (Union Budget Annex-4 + GSTN March reports) ──
function buildFiscal() {
  const out = { devolution: [], gst: [] };
  if (!exists('fiscal')) return out;
  const { pdfRows } = require('./pdf-rows');
  const { parseAnnex4, parseGstMarch } = require('./parse-fiscal');
  const alias = { chattisgarh: 'CG', maharastra: 'MH', dadraandnagarhaveli: 'DN', puducherryandamanandnicobar: null };
  const code = (name) => { const k = norm(name); return k in alias ? alias[k] : stateCode(name); };
  const files = fs.readdirSync(path.join(RAW, 'fiscal')).filter((f) => f.endsWith('.pdf')).sort();
  const devo = new Map(); const gst = new Map();
  for (const f of files) {
    let text;
    try { text = pdfRows(path.join(RAW, 'fiscal', f)); } catch (e) { console.warn(`  fiscal: ${e.message}`); return out; }
    try {
      if (f.startsWith('annex4')) {
        const a = parseAnnex4(text);
        for (const r of a.rows) {
          const c = code(r.name); if (!c) { console.warn(`  fiscal: unknown state "${r.name}" in ${f}`); continue; }
          devo.set(`${a.fy}|${c}`, { fy: a.fy, state_code: c, share_pct: r.share_pct, amount_cr: r.amount_cr });
        }
      } else if (f.startsWith('gst_mar')) {
        const g = parseGstMarch(text);
        const row = (fy, c) => { const k = `${fy}|${c}`; if (!gst.has(k)) gst.set(k, { fy, state_code: c }); return gst.get(k); };
        for (const r of g.sgst) {
          const c = code(r.name); if (!c) continue; // "Other Territory" and similar
          for (const fy of [g.prev, g.fy]) Object.assign(row(fy, c), { sgst_pre_cr: r[fy].pre, sgst_post_cr: r[fy].post });
        }
        for (const r of g.collected) {
          const c = code(r.name); if (!c) { console.warn(`  fiscal: unknown state "${r.name}" in ${f}`); continue; }
          Object.assign(row(g.fy, c), { cgst_cr: r.cgst, sgst_cr: r.sgst, igst_cr: r.igst, gst_total_cr: r.total });
        }
      }
    } catch (e) { console.warn(`  fiscal: ${f}: ${e.message}`); }
  }
  out.devolution = [...devo.values()];
  out.gst = [...gst.values()];
  return out;
}
const fiscal = buildFiscal();

const dataset = {
  built_at: new Date().toISOString(),
  fiscal,
  fetched_at: exists('fetched_at.txt') ? read('fetched_at.txt').trim() : null,
  fetched: exists('fetched.json') ? JSON.parse(read('fetched.json')) : {},
  mplads_totals: { LS: mpladsTiles('mplads/tiles.json'), RS: mpladsTiles('rs/mplads/tiles.json') },
  states: Object.values(states), seats, members, national,
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(dataset));

const sitting = members.filter((m) => m.status === 'Sitting' && m.house === 'LS');
console.log(`✔ ${OUT}`);
console.log(`  seats ${seats.length} (vacant ${seats.filter((s) => !s.mpsno).length}) · members ${members.length} (sitting ${sitting.length})`);
console.log(`  affidavit detail (tax) ${sitting.filter((m) => m.tax).length} · declaring income-tax dues ${sitting.filter((m) => m.tax?.dues.income_tax > 0).length}`);
console.log(`  affidavit matched ${sitting.filter((m) => m.assets_inr != null).length}/${sitting.length} · PRS matched ${sitting.filter((m) => m.prs_url).length}/${sitting.length} · PRS attendance ${sitting.filter((m) => m.attendance_pct != null).length}`);
console.log(`  states missing GSDP: ${Object.values(states).filter((s) => !s.gsdp_lakh_cr).map((s) => s.code).join(',') || 'none'} · missing pop: ${Object.values(states).filter((s) => !s.population_2011).map((s) => s.code).join(',') || 'none'} · missing lit: ${Object.values(states).filter((s) => !s.literacy_2011).map((s) => s.code).join(',') || 'none'} · missing pc: ${Object.values(states).filter((s) => !s.per_capita_inr).map((s) => s.code).join(',') || 'none'}`);
console.log(`  national: gdp ${national.gdp.length} yrs · trade_fy ${national.trade_fy.length} · partners ${national.partners.length} · fdi ${national.net_fdi.length} · ministries ${national.budget_ministries.length}`);
console.log(`  MPLADS rows ${mplads.length} · matched sitting ${sitting.filter((m) => m.mplads).length}/${sitting.length}`);
console.log('  unmatched:', JSON.stringify({ sansad: unmatched.sansad, myneta: unmatched.myneta.length, prs: unmatched.prs.length, mplads: unmatched.mplads }));
const rsS = rsMembers;
console.log(`  Rajya Sabha: ${rsS.length} sitting · affidavit ${rsS.filter((m) => m.assets_inr != null).length} · tax detail ${rsS.filter((m) => m.tax).length} · PRS ${rsS.filter((m) => m.prs_url).length} (attendance ${rsS.filter((m) => m.attendance_pct != null).length}) · MPLADS ${rsS.filter((m) => m.mplads).length}/${rsMplads.length}`);
console.log('  RS unmatched:', JSON.stringify(rsUnmatched));
if (process.env.VERBOSE) console.log(unmatched);
