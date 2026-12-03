// NetaLekha — every read API, as plain functions over the SQLite database.
// Used by server.js (live API) and scripts/export-static.js (static JSON for Vercel / Cloudflare Pages).
const { DatabaseSync } = require('node:sqlite');
const MPLADS = require('./data/mplads');

function createApi(DB_PATH) {
  let db;
  const all = (sql, ...p) => db.prepare(sql).all(...p);
  const get = (sql, ...p) => db.prepare(sql).get(...p);
  const meta = (k) => get('SELECT value FROM meta WHERE key=?', k)?.value;

  const SORTABLE = new Set(['name', 'party', 'state_code', 'constituency', 'assets_cr', 'attendance_pct', 'debates', 'questions', 'criminal_cases', 'age', 'activity_score', 'terms']);
  const SITTING = "m.status = 'Sitting' AND m.house = 'LS'"; // pages default to the Lok Sabha
  const houseOf = (q) => (q?.get?.('house') === 'RS' ? 'RS' : 'LS');
  const sit = (h) => `m.status = 'Sitting' AND m.house = '${h === 'RS' ? 'RS' : 'LS'}'`;
  // Values read from the database; refreshed whenever a sync swaps in a new database
  let PAY; let AS_OF; let PAID; let MPLADS_LIVE;
  function openDb() {
    const next = new DatabaseSync(DB_PATH, { readOnly: true });
    const old = db; db = next;
    try { old?.close(); } catch { /* already closed */ }
    PAY = JSON.parse(meta('pay') || '{}');
    AS_OF = (meta('fetched_at') || new Date().toISOString()).slice(0, 10);
    // Fixed monthly pay (salary + constituency + office allowances) × months served, up to the date the data was fetched
    PAID = `ROUND((julianday('${AS_OF}') - julianday(m.service_start)) / 30.4375 * ${Number(PAY.monthly_fixed) || 0})`;
    MPLADS_LIVE = JSON.parse(meta('mplads_totals') || '{}'); // live dashboard tiles; data/mplads.js is the fallback
  }
  openDb();

  // Figures a sync compares before and after, to report what changed
  function snapshot() {
    const one = (sql) => get(sql);
    const h = (x) => one(`SELECT COUNT(*) n, COUNT(assets_cr) affidavits, COUNT(attendance_pct) attendance_n, ROUND(AVG(attendance_pct),2) attendance,
      SUM(questions) questions, SUM(debates) debates, ROUND(SUM(mplads_sanctioned)/1e7,2) mplads_sanctioned_cr, ROUND(SUM(mplads_spent)/1e7,2) mplads_spent_cr,
      SUM(mplads_sanctioned_n) mplads_works_sanctioned FROM mps m WHERE ${sit(x)}`);
    const ls = h('LS'); const rs = h('RS');
    const numbers = {};
    for (const [pre, o] of [['Lok Sabha', ls], ['Rajya Sabha', rs]]) {
      numbers[`${pre}: sitting members`] = o.n; numbers[`${pre}: affidavits`] = o.affidavits; numbers[`${pre}: members with attendance`] = o.attendance_n;
      numbers[`${pre}: average attendance %`] = o.attendance; numbers[`${pre}: questions asked`] = o.questions; numbers[`${pre}: debates`] = o.debates;
      numbers[`${pre}: MPLADS sanctioned ₹ crore`] = o.mplads_sanctioned_cr; numbers[`${pre}: MPLADS paid out ₹ crore`] = o.mplads_spent_cr; numbers[`${pre}: MPLADS works sanctioned`] = o.mplads_works_sanctioned;
    }
    numbers['Vacant Lok Sabha seats'] = one('SELECT COUNT(*) n FROM seats WHERE mp_id IS NULL').n;
    const t = JSON.parse(meta('mplads_totals') || '{}');
    for (const [k, l] of [['LS', 'Lok Sabha'], ['RS', 'Rajya Sabha']]) if (t[k]) { numbers[`MPLADS ${l} total: recommended ₹ crore`] = t[k].recommended_cr; numbers[`MPLADS ${l} total: paid out ₹ crore`] = t[k].spent_cr; }
    numbers['Latest GDP year'] = one('SELECT MAX(year) y FROM gdp_national').y;
    numbers['Latest trade year'] = one('SELECT MAX(year) y FROM trade_fy').y;
    const members = Object.fromEntries(all("SELECT id, name, house FROM mps m WHERE status='Sitting'").map((r) => [r.id, `${r.name} (${r.house === 'RS' ? 'Rajya Sabha' : 'Lok Sabha'})`]));
    return { numbers, members };
  }
  const routes = {
    '/api/summary': () => ({
      mp: get(`SELECT COUNT(*) total, SUM(gender='Female') women, ROUND(AVG(age),1) avg_age,
        SUM(terms=1) first_timers, ROUND(AVG(attendance_pct),1) attendance, COUNT(attendance_pct) with_attendance,
        SUM(questions) questions, SUM(debates) debates,
        COUNT(assets_cr) with_affidavit, ROUND(AVG(assets_cr),2) avg_assets, SUM(criminal_cases>0) with_cases,
        SUM(assets_cr >= 1) crorepatis FROM mps m WHERE ${SITTING}`),
      vacant: all('SELECT state_code, constituency FROM seats WHERE mp_id IS NULL'),
      totalSeats: get('SELECT COUNT(*) n FROM seats').n,
      gdp: all('SELECT * FROM gdp_national ORDER BY year'),
      tradeFy: all('SELECT * FROM trade_fy ORDER BY year'),
      tradeCal: all('SELECT * FROM trade_calendar ORDER BY year'),
      fdi: all('SELECT * FROM net_fdi ORDER BY year'),
      budgetTotal: get('SELECT SUM(crore) total FROM budget_ministries').total,
      parties: all(`SELECT p.abbr, p.name, p.alliance, p.color, COUNT(m.id) seats FROM parties p
        JOIN mps m ON m.party = p.abbr AND ${SITTING} GROUP BY p.abbr ORDER BY seats DESC`),
      alliances: all(`SELECT p.alliance, COUNT(*) seats FROM mps m JOIN parties p ON p.abbr = m.party WHERE ${SITTING} GROUP BY p.alliance`),
      topStates: all('SELECT code, name, gsdp_lakh_cr, gsdp_year, nominal_growth_pct FROM states WHERE gsdp_lakh_cr IS NOT NULL ORDER BY gsdp_lakh_cr DESC LIMIT 10'),
      topMps: all(`SELECT m.id, m.name, m.party, p.color, m.constituency, s.name state, m.activity_score, m.grade, m.photo
        FROM mps m JOIN parties p ON p.abbr=m.party JOIN states s ON s.code=m.state_code WHERE ${SITTING} AND activity_score IS NOT NULL
        ORDER BY activity_score DESC, attendance_pct DESC LIMIT 6`),
      states: all('SELECT code, name, seats, gsdp_lakh_cr, nominal_growth_pct, per_capita_inr, literacy_2011, tile_col, tile_row FROM states'),
      counts: get(`SELECT COUNT(*) states_uts, SUM(type='State') states, SUM(type='UT') uts FROM states`),
      fetchedAt: meta('fetched_at'),
      rs: get(`SELECT COUNT(*) total, SUM(gender='Female') women, SUM(nominated) nominated, COUNT(assets_cr) with_affidavit, ROUND(AVG(assets_cr),2) avg_assets,
        SUM(criminal_cases>0) with_cases, ROUND(AVG(attendance_pct),1) attendance FROM mps m WHERE ${sit('RS')}`),
      rsAlliances: all(`SELECT p.alliance, COUNT(*) seats FROM mps m JOIN parties p ON p.abbr = m.party WHERE ${sit('RS')} GROUP BY p.alliance ORDER BY seats DESC`),
    }),

    '/api/mps': (q) => {
      const h = q.get('house');
      const where = [h === 'all' ? "m.status = 'Sitting'" : sit(houseOf(q))]; const params = [];
      if (q.get('search')) { where.push("(m.name LIKE ? OR m.constituency LIKE ? OR COALESCE(s.name, 'Nominated') LIKE ?)"); const t = `%${q.get('search')}%`; params.push(t, t, t); }
      for (const [k, col] of [['state', 'm.state_code'], ['party', 'm.party'], ['alliance', 'p.alliance'], ['grade', 'm.grade'], ['gender', 'm.gender']]) {
        if (q.get(k)) { where.push(`${col} = ?`); params.push(q.get(k)); }
      }
      if (q.get('cases') === '1') where.push('m.criminal_cases > 0');
      if (q.get('taxdues') === '1') where.push('m.income_tax_dues_inr > 0');
      const sort = SORTABLE.has(q.get('sort')) ? q.get('sort') : 'activity_score';
      const order = q.get('order') === 'asc' ? 'ASC' : 'DESC';
      const limit = Math.min(Number(q.get('limit')) || 25, 600);
      const page = Math.max(Number(q.get('page')) || 1, 1);
      const base = `FROM mps m JOIN parties p ON p.abbr = m.party LEFT JOIN states s ON s.code = m.state_code WHERE ${where.join(' AND ')}`;
      const total = get(`SELECT COUNT(*) n ${base}`, ...params).n;
      // NULLs always last regardless of direction
      const rows = all(`SELECT m.id, m.house, m.nominated, m.name, m.gender, m.age, m.party, p.color, p.alliance, m.state_code, COALESCE(s.name, 'Nominated') state, m.constituency, m.photo,
        m.terms, m.assets_cr, m.criminal_cases, m.attendance_pct, m.debates, m.questions, m.activity_score, m.grade
        ${base} ORDER BY (m.${sort} IS NULL), m.${sort} ${order}, m.name LIMIT ? OFFSET ?`, ...params, limit, (page - 1) * limit);
      return { total, page, limit, rows };
    },

    '/api/parties': (q) => all(`SELECT p.*, COUNT(m.id) seats FROM parties p JOIN mps m ON m.party=p.abbr AND ${q.get('house') === 'all' ? "m.status = 'Sitting'" : sit(houseOf(q))} GROUP BY p.abbr ORDER BY seats DESC`),

    '/api/states': () => all(`SELECT s.*, (SELECT ROUND(AVG(attendance_pct),1) FROM mps m WHERE m.state_code=s.code AND ${SITTING}) avg_attendance,
        (SELECT COUNT(*) FROM seats WHERE state_code=s.code AND mp_id IS NULL) vacant
        FROM states s ORDER BY (s.gsdp_lakh_cr IS NULL), s.gsdp_lakh_cr DESC`),

    '/api/economy': () => ({
      gdp: all('SELECT * FROM gdp_national ORDER BY year'),
      states: all('SELECT code, name, region, gsdp_lakh_cr, gsdp_year, nominal_growth_pct, growth_year, per_capita_inr, per_capita_year, population_2011, literacy_2011 FROM states ORDER BY (gsdp_lakh_cr IS NULL), gsdp_lakh_cr DESC'),
      regions: all('SELECT region, ROUND(SUM(gsdp_lakh_cr),1) gsdp, SUM(seats) seats FROM states GROUP BY region ORDER BY gsdp DESC'),
      source: JSON.parse(meta('sources_note')),
    }),

    '/api/trade': () => ({
      fy: all('SELECT * FROM trade_fy ORDER BY year'),
      calendar: all('SELECT * FROM trade_calendar ORDER BY year'),
      partners: all('SELECT * FROM trade_partners ORDER BY rank'),
      source: JSON.parse(meta('sources_note')),
    }),

    '/api/investments': () => ({
      fdi: all('SELECT * FROM net_fdi ORDER BY year'),
      ministries: all('SELECT * FROM budget_ministries ORDER BY crore DESC'),
      schemes: all('SELECT * FROM schemes ORDER BY launched DESC'),
      source: JSON.parse(meta('sources_note')),
    }),

    '/api/pay': (q) => {
      const h = houseOf(q); const S = sit(h);
      const from = `FROM mps m JOIN parties p ON p.abbr=m.party LEFT JOIN states s ON s.code=m.state_code WHERE ${S}`;
      return {
        house: h, members: get(`SELECT COUNT(*) n FROM mps m WHERE ${S}`).n,
        entitlements: all('SELECT * FROM pay_entitlements ORDER BY id'),
        monthlyFixed: PAY.monthly_fixed, termStart: PAY.term_start, asOf: AS_OF,
        seats: get('SELECT COUNT(*) n FROM seats').n,
        tax: get(`SELECT COUNT(m.dues) with_detail, SUM(m.income_tax_dues_inr > 0) it_dues_n, SUM(m.it_dues_contested) it_contested_n, SUM(m.income_tax_dues_inr) it_dues_sum,
          SUM(m.govt_dues_inr > 0) govt_dues_n, SUM(m.govt_dues_inr) govt_dues_sum, SUM(m.disputed_inr > 0) disputed_n, SUM(m.disputed_inr) disputed_sum,
          COUNT(m.itr_income_inr) itr_n ${from}`),
        itrMedian: get(`SELECT itr_income_inr v FROM mps m WHERE ${S} AND itr_income_inr IS NOT NULL ORDER BY itr_income_inr
          LIMIT 1 OFFSET (SELECT COUNT(itr_income_inr)/2 FROM mps m WHERE ${S})`)?.v ?? null,
        itrBands: all(`SELECT CASE WHEN itr_income_inr < 1000000 THEN 'Under ₹10 lakh' WHEN itr_income_inr < 2500000 THEN '₹10–25 lakh'
          WHEN itr_income_inr < 5000000 THEN '₹25–50 lakh' WHEN itr_income_inr < 10000000 THEN '₹50 lakh–1 crore' ELSE '₹1 crore +' END band,
          MIN(itr_income_inr) lo, COUNT(*) n FROM mps m WHERE ${S} AND itr_income_inr IS NOT NULL GROUP BY band ORDER BY lo`),
        dues: all(`SELECT m.id, m.name, m.party, p.color, COALESCE(s.name, 'Nominated') state, m.constituency, m.photo, m.income_tax_dues_inr, m.govt_dues_inr, m.disputed_inr,
          m.dues, m.dues_notes, m.it_dues_contested, m.myneta_url ${from} AND (m.govt_dues_inr > 0 OR m.disputed_inr > 0) ORDER BY m.govt_dues_inr DESC`),
        value: all(`SELECT m.id, m.terms, m.name, m.party, p.color, COALESCE(s.name, 'Nominated') state, m.constituency, m.photo, m.service_start, ${PAID} paid,
          m.attendance_pct, m.questions, m.debates, m.private_bills, m.activity_score, m.grade
          ${from} AND m.attendance_pct IS NOT NULL AND m.service_start IS NOT NULL`),
      };
    },

    '/api/how': (q) => { const h = houseOf(q); const S = sit(h); return {
      ...MPLADS, house: h, TOTALS: MPLADS_LIVE[h] || (h === 'RS' ? MPLADS.RS_TOTALS : MPLADS.TOTALS),
      members: get(`SELECT COUNT(*) n FROM mps m WHERE ${S}`).n,
      mps: all(`SELECT m.id, m.name, m.party, p.color, COALESCE(s.name, 'Nominated') state, m.constituency, m.photo, m.mplads_allocated allocated,
        m.mplads_recommended recommended, m.mplads_recommended_n recommended_n, m.mplads_sanctioned sanctioned, m.mplads_sanctioned_n sanctioned_n, m.mplads_completed_n completed_n, m.mplads_spent spent
        FROM mps m JOIN parties p ON p.abbr=m.party LEFT JOIN states s ON s.code=m.state_code WHERE ${S} AND m.mplads_allocated > 0 AND m.mplads_sanctioned IS NOT NULL`),
      seats: get('SELECT COUNT(*) n FROM seats').n,
      avg: get(`SELECT ROUND(AVG(attendance_pct),1) attendance, ROUND(AVG(questions),1) questions, ROUND(AVG(debates),1) debates FROM mps m WHERE ${S} AND attendance_pct IS NOT NULL`),
    }; },

    // Centre ↔ States: devolution of Union taxes (budget estimates) and GST collected in each state (₹ crore)
    '/api/fiscal': () => {
      const devoYears = all('SELECT fy, ROUND(SUM(amount_cr), 2) total, COUNT(*) n FROM fiscal_devolution GROUP BY fy ORDER BY fy');
      const gstYears = all('SELECT fy, SUM(gst_total_cr) total, SUM(sgst_pre_cr) sgst_pre, SUM(sgst_post_cr) sgst_post FROM fiscal_gst GROUP BY fy ORDER BY fy');
      const devoFy = devoYears.at(-1)?.fy ?? null;
      const gstFy = gstYears.filter((y) => y.total != null).at(-1)?.fy ?? null; // the year with full GST collection figures
      return {
        devoFy, gstFy, devoYears, gstYears,
        states: all(`SELECT s.code, s.name, s.type, s.population_2011, d.share_pct, d.amount_cr, c.share_pct cmp_share_pct, c.amount_cr cmp_amount_cr,
          g.cgst_cr, g.sgst_cr, g.igst_cr, g.gst_total_cr, g.sgst_pre_cr, g.sgst_post_cr
          FROM states s LEFT JOIN fiscal_devolution d ON d.state_code = s.code AND d.fy = ?
          LEFT JOIN fiscal_devolution c ON c.state_code = s.code AND c.fy = ?
          LEFT JOIN fiscal_gst g ON g.state_code = s.code AND g.fy = ?
          WHERE d.amount_cr IS NOT NULL OR g.gst_total_cr IS NOT NULL ORDER BY (d.amount_cr IS NULL), d.amount_cr DESC, g.gst_total_cr DESC`, devoFy, gstFy, gstFy),
        history: all('SELECT fy, state_code, amount_cr FROM fiscal_devolution ORDER BY fy'),
      };
    },

    '/api/sources': () => ({ sources: all('SELECT * FROM sources'), fetchedAt: meta('fetched_at'), fetched: JSON.parse(meta('fetched_groups') || '{}') }),
  };

  function dynamicRoute(p) {
    let m = p.match(/^\/api\/mps\/(\d+)$/);
    if (m) {
      const mp = get(`SELECT m.*, p.name party_name, p.color, p.alliance, COALESCE(s.name, 'Nominated') state FROM mps m JOIN parties p ON p.abbr=m.party
        LEFT JOIN states s ON s.code=m.state_code WHERE m.id=?`, Number(m[1]));
      if (!mp) return null;
      const SITTING = sit(mp.house); // rank within the member's own house
      const ranked = get(`SELECT COUNT(*) n FROM mps m WHERE ${SITTING} AND activity_score IS NOT NULL`).n;
      const rank = mp.activity_score == null ? null : get(`SELECT COUNT(*)+1 r FROM mps m WHERE ${SITTING} AND activity_score > ?`, mp.activity_score).r;
      const seat = mp.house === 'RS' ? null : get('SELECT * FROM seats WHERE state_code=? AND constituency=?', mp.state_code, mp.constituency);
      const mpladsRank = mp.mplads_allocated > 0 && mp.mplads_sanctioned != null ? get(`SELECT COUNT(*)+1 r FROM mps m WHERE ${SITTING} AND mplads_allocated > 0
        AND mplads_sanctioned IS NOT NULL AND mplads_sanctioned * 1.0 / mplads_allocated > ?`, mp.mplads_sanctioned / mp.mplads_allocated).r : null;
      const mpladsRanked = get(`SELECT COUNT(*) n FROM mps m WHERE ${SITTING} AND mplads_allocated > 0 AND mplads_sanctioned IS NOT NULL`).n;
      const paid = mp.service_start ? get(`SELECT ${PAID} v FROM mps m WHERE id=?`, mp.id).v : null;
      return {
        mp, rank, ranked, mpladsRank, mpladsRanked, pay: { paid, monthlyFixed: PAY.monthly_fixed, asOf: AS_OF }, itr: all('SELECT fy, income_inr FROM mp_itr WHERE mp_id=?', mp.id), history: seat ? JSON.parse(seat.history) : null,
        sessions: all('SELECT session, pct FROM mp_sessions WHERE mp_id=?', mp.id),
        debates: all('SELECT date, title, type FROM mp_debates WHERE mp_id=? ORDER BY date DESC', mp.id),
      };
    }
    m = p.match(/^\/api\/states\/([A-Z]{2})$/);
    if (m) {
      const state = get('SELECT * FROM states WHERE code=?', m[1]);
      if (!state) return null;
      return {
        state,
        history: all('SELECT year, gsdp_lakh_cr FROM state_gdp_history WHERE state_code=? ORDER BY year', m[1]),
        perCapita: all('SELECT year, inr FROM state_per_capita_history WHERE state_code=? ORDER BY year', m[1]),
        parties: all(`SELECT m.party, p.color, p.alliance, COUNT(*) seats FROM mps m JOIN parties p ON p.abbr=m.party WHERE state_code=? AND ${SITTING} GROUP BY m.party ORDER BY seats DESC`, m[1]),
        mps: all(`SELECT m.id, m.name, m.party, p.color, m.constituency, m.photo, m.attendance_pct, m.questions, m.assets_cr, m.criminal_cases, m.activity_score, m.grade
          FROM mps m JOIN parties p ON p.abbr=m.party WHERE state_code=? AND ${SITTING} ORDER BY (activity_score IS NULL), activity_score DESC`, m[1]),
        rsMps: all(`SELECT m.id, m.name, m.party, p.color, m.term_end, m.photo, m.attendance_pct, m.questions, m.assets_cr, m.criminal_cases, m.activity_score, m.grade
          FROM mps m JOIN parties p ON p.abbr=m.party WHERE state_code=? AND ${sit('RS')} ORDER BY (activity_score IS NULL), activity_score DESC`, m[1]),
        vacant: all('SELECT constituency, history FROM seats WHERE state_code=? AND mp_id IS NULL', m[1]).map((v) => ({ ...v, history: JSON.parse(v.history) })),
        rank: state.gsdp_lakh_cr == null ? null : get('SELECT COUNT(*)+1 r FROM states WHERE gsdp_lakh_cr > ?', state.gsdp_lakh_cr).r,
        nationalShare: state.gsdp_lakh_cr == null ? null : get('SELECT ROUND(? * 100.0 / SUM(gsdp_lakh_cr), 2) v FROM states', state.gsdp_lakh_cr).v,
        attendance: get(`SELECT ROUND(AVG(attendance_pct),1) avg FROM mps m WHERE state_code=? AND ${SITTING}`, m[1]).avg,
        fiscal: {
          devolution: all(`SELECT d.fy, d.share_pct, d.amount_cr, t.total FROM fiscal_devolution d
            JOIN (SELECT fy, SUM(amount_cr) total FROM fiscal_devolution GROUP BY fy) t ON t.fy = d.fy WHERE d.state_code=? ORDER BY d.fy`, m[1]),
          gst: all(`SELECT g.*, t.total india_total FROM fiscal_gst g
            JOIN (SELECT fy, SUM(gst_total_cr) total FROM fiscal_gst GROUP BY fy) t ON t.fy = g.fy WHERE g.state_code=? ORDER BY g.fy`, m[1]),
        },
      };
    }
    return undefined;
  }

  // Answer one API path (with its query string) or return undefined
  function handle(pathname, searchParams = new URLSearchParams()) {
    if (routes[pathname]) return routes[pathname](searchParams);
    return dynamicRoute(pathname);
  }
  const photoOf = (id) => get('SELECT photo FROM mps WHERE id=?', id)?.photo;
  return { handle, routes, dynamicRoute, openDb, snapshot, meta, all, get, photoOf };
}

module.exports = { createApi };
