// Builds db/netalekha.db (SQLite) from data/real/dataset.json — real, sourced data only.
// Refresh the dataset with: npm run fetch && npm run build-data
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const R = require('../data/reference');
const PAY = require('../data/mp-pay');

const DATA = path.join(__dirname, '..', 'data', 'real', 'dataset.json');
if (!fs.existsSync(DATA)) { console.error('Missing data/real/dataset.json — run `npm run fetch && npm run build-data`.'); process.exit(1); }
const D = JSON.parse(fs.readFileSync(DATA, 'utf8'));

// Build into a temporary file and swap it in at the end, so a running server never sees a half-built database
const DB_PATH = path.join(__dirname, 'netalekha.db');
const TMP_PATH = `${DB_PATH}.building`;
if (fs.existsSync(TMP_PATH)) fs.unlinkSync(TMP_PATH);
const db = new DatabaseSync(TMP_PATH);
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

const tx = (fn) => { db.exec('BEGIN'); try { fn(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } };
const cr = (inr) => (inr == null ? null : Math.round(inr / 1e5) / 100); // ₹ → ₹ crore (2 dp)
// First day in this Lok Sabha: PRS period "24-06-2024 to …" (dd-mm-yyyy); by-election winners start later
const startDate = (m) => { const d = m.prs_period?.match(/^(\d{2})-(\d{2})-(\d{4})/); return d ? `${d[3]}-${d[2]}-${d[1]}` : null; };
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// Activity score (0–100) from PRS data only. Ministers and the Speaker do not sign the attendance
// register or ask questions, so PRS publishes no figures for them → no score.
function score(m) {
  if (m.attendance_pct == null) return null;
  const dRef = (m.debates_nat || 1) * 2; const qRef = (m.questions_nat || 1) * 2;
  return Math.round(
    40 * clamp01(m.attendance_pct / 100) +
    25 * clamp01((m.debates || 0) / dRef) +
    25 * clamp01((m.questions || 0) / qRef) +
    10 * clamp01((m.private_bills || 0) / 2),
  );
}
const grade = (s) => (s == null ? null : s >= 75 ? 'A+' : s >= 60 ? 'A' : s >= 45 ? 'B' : s >= 30 ? 'C' : 'D');

tx(() => {
  const partyNames = {};
  D.members.forEach((m) => { partyNames[m.party] = partyNames[m.party] || m.party_name; });
  const insP = db.prepare('INSERT INTO parties (abbr, name, alliance, color) VALUES (?,?,?,?)');
  const known = new Set();
  R.PARTIES.forEach(([abbr, alliance, color]) => { if (partyNames[abbr]) { insP.run(abbr, partyNames[abbr], alliance, color); known.add(abbr); } });
  Object.keys(partyNames).filter((p) => !known.has(p)).forEach((p) => { insP.run(p, partyNames[p], 'Others', '#9e9e9e'); console.warn(`  party without colour: ${p}`); });

  const insS = db.prepare(`INSERT INTO states (code, name, type, region, capital, seats, gsdp_lakh_cr, gsdp_year, nominal_growth_pct, growth_year,
    per_capita_inr, per_capita_year, population_2011, area_km2, literacy_2011, tile_col, tile_row) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const insH = db.prepare('INSERT INTO state_gdp_history VALUES (?,?,?)');
  const insPC = db.prepare('INSERT INTO state_per_capita_history VALUES (?,?,?)');
  D.states.forEach((s) => {
    insS.run(s.code, s.name, s.type, s.region, s.capital, s.seats, s.gsdp_lakh_cr, s.gsdp_year, s.nominal_growth_pct, s.growth_year,
      s.per_capita_inr, s.per_capita_year, s.population_2011 ?? null, s.area_km2 ?? null, s.literacy_2011 ?? null, s.tile_col, s.tile_row);
    s.gsdp_history.forEach((h) => insH.run(s.code, h.year, h.gsdp_lakh_cr));
    s.per_capita_history.forEach((h) => insPC.run(s.code, h.year, h.inr));
  });

  const insM = db.prepare(`INSERT INTO mps (id, name, title, gender, age, dob, education, profession, party, state_code, constituency, seat_type,
    terms, status, photo, sansad_url, myneta_url, prs_url, prs_period, assets_cr, liabilities_cr, criminal_cases, affidavit_education,
    attendance_pct, attendance_nat, attendance_state, debates, debates_nat, debates_state, questions, questions_nat, questions_state,
    private_bills, private_bills_nat, activity_score, grade, service_start, itr_fy, itr_income_inr, income_tax_dues_inr, govt_dues_inr, disputed_inr, dues, dues_notes, it_dues_contested,
    mplads_allocated, mplads_recommended_n, mplads_recommended, mplads_sanctioned_n, mplads_sanctioned, mplads_completed_n, mplads_completed, mplads_spent, mplads_activities)
    VALUES (${Array(54).fill('?').join(',')})`);
  const insItr = db.prepare('INSERT INTO mp_itr VALUES (?,?,?)');
  const setHouse = db.prepare('UPDATE mps SET house=?, nominated=?, minister=?, term_end=? WHERE id=?');
  const insSe = db.prepare('INSERT INTO mp_sessions VALUES (?,?,?)');
  const insDe = db.prepare('INSERT INTO mp_debates VALUES (?,?,?,?)');
  D.members.forEach((m) => {
    const sc = score(m);
    insM.run(m.mpsno, m.name, m.title || null, m.gender || null, m.age || null, m.dob || null, m.education || null, m.profession || null,
      m.party, m.state_code, m.constituency, m.seat_type, m.terms || null, m.status, m.photo || null, m.sansad_url, m.myneta_url || null,
      m.prs_url || null, m.prs_period || null, cr(m.assets_inr), cr(m.liabilities_inr), m.criminal_cases ?? null, m.affidavit_education || null,
      m.attendance_pct ?? null, m.attendance_nat ?? null, m.attendance_state ?? null, m.debates ?? null, m.debates_nat ?? null, m.debates_state ?? null,
      m.questions ?? null, m.questions_nat ?? null, m.questions_state ?? null, m.private_bills ?? null, m.private_bills_nat ?? null, sc, grade(sc),
      m.service_start || startDate(m), m.tax?.itr[0]?.fy ?? null, m.tax?.itr[0]?.income ?? null, m.tax?.dues.income_tax ?? null, m.tax?.govt_dues_total ?? null,
      m.tax?.disputed_total ?? null, m.tax ? JSON.stringify(m.tax.dues) : null,
      m.tax && Object.keys(m.tax.notes).length ? JSON.stringify(m.tax.notes) : null,
      m.tax?.dues.income_tax > 0 ? Number(/disput|appeal|rectification|pending (before|with)/i.test(m.tax.notes.income_tax || '')) : null,
      ...(() => { const p = m.mplads; if (!p) return Array(9).fill(null);
        const top = Object.entries(p.activities || {}).sort((a, b) => b[1] - a[1]);
        return [p.allocated, p.recommended_n, p.recommended, p.sanctioned_n, p.sanctioned, p.completed_n, p.completed, p.spent, top.length ? JSON.stringify(top) : null]; })());
    setHouse.run(m.house || 'LS', m.nominated == null ? null : Number(m.nominated), m.minister == null ? null : Number(m.minister), m.term_end || null, m.mpsno);
    (m.tax?.itr || []).forEach((x) => insItr.run(m.mpsno, x.fy, x.income));
    (m.sessions || []).forEach((x) => insSe.run(m.mpsno, x.session, x.pct));
    (m.recent_debates || []).forEach((x) => insDe.run(m.mpsno, x.date, x.title, x.type));
  });

  const insSeat = db.prepare('INSERT INTO seats VALUES (?,?,?,?,?,?)');
  D.seats.forEach((s) => insSeat.run(s.state_code, s.no, s.constituency, s.reserved, s.mpsno, JSON.stringify({ previous: s.previous, former: s.former })));

  const N = D.national;
  const ins = (sql, rows, f) => { const p = db.prepare(sql); rows.forEach((r) => p.run(...f(r))); };
  ins('INSERT INTO gdp_national VALUES (?,?,?,?,?,?)', N.gdp, (r) => [r.year, r.gdp_usd_bn, r.per_capita_usd, r.growth_pct, r.inflation_pct, r.debt_pct_gdp]);
  ins('INSERT INTO trade_fy VALUES (?,?,?,?,?,?,?)', N.trade_fy, (r) => [r.year, r.merch_exports, r.merch_imports, r.services_exports, r.services_imports, r.total_exports, r.total_imports]);
  ins('INSERT INTO trade_calendar VALUES (?,?,?)', N.trade_calendar, (r) => [r.year, r.exports_bn, r.imports_bn]);
  ins('INSERT INTO trade_partners VALUES (?,?,?,?,?,?)', N.partners, (r) => [r.rank, r.country, r.exports_bn, r.imports_bn, r.total_bn, r.balance_bn]);
  ins('INSERT INTO net_fdi VALUES (?,?)', N.net_fdi, (r) => [r.year, r.net_bn]);
  ins('INSERT OR IGNORE INTO budget_ministries VALUES (?,?,?)', N.budget_ministries, (r) => [r.ministry, r.crore, r.share_pct]);
  const F = D.fiscal || { devolution: [], gst: [] };
  ins('INSERT INTO fiscal_devolution VALUES (?,?,?,?)', F.devolution, (r) => [r.fy, r.state_code, r.share_pct, r.amount_cr]);
  ins('INSERT INTO fiscal_gst VALUES (?,?,?,?,?,?,?,?)', F.gst, (r) => [r.fy, r.state_code, r.cgst_cr ?? null, r.sgst_cr ?? null, r.igst_cr ?? null, r.gst_total_cr ?? null, r.sgst_pre_cr ?? null, r.sgst_post_cr ?? null]);
  ins('INSERT INTO schemes (name, ministry, category, launched, icon, description, url) VALUES (?,?,?,?,?,?,?)', R.SCHEMES, (r) => r);
  ins('INSERT INTO sources (publisher, dataset, url) VALUES (?,?,?)', R.SOURCES, (r) => r);
  const insPay = db.prepare('INSERT INTO pay_entitlements (item, amount_inr, was_inr, unit, kind, text, tax, source_title, source_url) VALUES (?,?,?,?,?,?,?,?,?)');
  PAY.ENTITLEMENTS.forEach((e) => insPay.run(e.item, e.amount ?? null, e.was ?? null, e.unit ?? null, e.kind, e.text ?? null, e.tax ?? null, ...PAY.SRC[e.src]));
  const meta = db.prepare('INSERT INTO meta VALUES (?,?)');
  meta.run('pay', JSON.stringify({ monthly_fixed: PAY.MONTHLY_FIXED, term_start: PAY.TERM_START }));
  meta.run('fetched_at', D.fetched_at || D.built_at);
  meta.run('fetched_groups', JSON.stringify(D.fetched || {}));
  meta.run('mplads_totals', JSON.stringify(D.mplads_totals || {}));
  meta.run('built_at', D.built_at);
  meta.run('sources_note', JSON.stringify({ gdp: N.gdp_source, trade: N.trade_source, fdi: N.fdi_source, budget: N.budget_source }));
});

const q = (s) => db.prepare(s).get();
console.log(`✔ NetaLekha database built at ${DB_PATH}`);
console.log(`  ${q("SELECT COUNT(*) n FROM mps WHERE status='Sitting'").n} sitting MPs · ${q('SELECT COUNT(*) n FROM seats WHERE mp_id IS NULL').n} vacant seats · `
  + `${q('SELECT COUNT(*) n FROM mps WHERE assets_cr IS NOT NULL AND status=\'Sitting\'').n} affidavits · ${q('SELECT COUNT(*) n FROM mps WHERE activity_score IS NOT NULL AND status=\'Sitting\'').n} activity scores`);
console.log(`  by house: ${JSON.stringify(db.prepare("SELECT house, COUNT(*) n FROM mps WHERE status='Sitting' GROUP BY house").all())}`);
db.close();
fs.renameSync(TMP_PATH, DB_PATH);
