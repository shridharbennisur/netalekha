/* NetaLekha — page views (real data only). Each page returns { html, wire? } */
const Pages = (() => {
  const { api, $, $$, esc, fmt, avatar, gradeBadge, chip, bar, scoreColor, chart, SERIES, grad, axis, noGrid } = JD;
  const ALLIANCE_ORDER = { INDIA: 0, Others: 1, Vacant: 1.5, NDA: 2 };
  const ALLIANCE_COLOR = { NDA: '#f47230', INDIA: '#257de0', Others: '#9e9e9e' };
  const last = (a) => a[a.length - 1];
  const prev = (a) => a[a.length - 2];
  const delta = (a, b) => ((a - b) / Math.abs(b)) * 100;
  const trend = (d) => `<span class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'} ${fmt.n(Math.abs(d), 1)}%</span>`;
  const NA = (why = 'Not published') => `<span class="na" title="${esc(why)}">—</span>`;
  const v = (x, f, why) => (x == null ? NA(why) : f(x));
  const src = (label, url) => `<div class="src">Source: ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)} ↗</a>` : esc(label)}</div>`;
  // Indian rupee amounts: ₹12,345 · ₹2.86 lakh · ₹1.25 crore
  const rs = (x) => (x == null ? '—' : x >= 1e7 ? `₹${fmt.n(x / 1e7, x >= 1e9 ? 0 : 2)} crore` : x >= 1e5 ? `₹${fmt.n(x / 1e5, 2)} lakh` : `₹${fmt.n(x)}`);
  const DUES_NOTE = 'Declared in the 2024 nomination affidavit (MP + spouse + dependents). Dues may have been paid since.';
  const HOUSE = { LS: 'Lok Sabha', RS: 'Rajya Sabha', all: 'Both Houses' };
  const MYNETA = (h) => (h === 'RS' ? 'https://www.myneta.info/rajsab09aff/' : 'https://myneta.info/LokSabha2024/');
  const duesNote = (h) => (h === 'RS' ? 'Declared in the nomination affidavit for their latest Rajya Sabha election (MP + spouse + dependents). Dues may have been paid since.' : DUES_NOTE);
  // "Baramati, Maharashtra" for Lok Sabha; "Rajya Sabha · Kerala" for Rajya Sabha
  const seatOf = (m) => (m.house === 'RS' ? (m.nominated ? 'Rajya Sabha · nominated' : `Rajya Sabha · ${m.state}`) : `${m.constituency}, ${m.state}`);
  const houseSwitch = (route, h, both = false) => `<div class="seg house-seg">${[['LS', 'Lok Sabha'], ['RS', 'Rajya Sabha'], ...(both ? [['all', 'Both']] : [])]
    .map(([k, l]) => `<a href="#/${route}?house=${k}" class="${h === k ? 'on' : ''}">${l}</a>`).join('')}</div>`;
  const fyDate = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

  const kpi = (ico, label, value, sub, bg) => `<div class="card kpi hover reveal" style="--k-bg:${bg}">
    <div class="k-ico">${ico}</div><div class="k-label">${label}</div><div class="k-value">${value}</div><div class="k-sub">${sub}</div></div>`;
  const count = (val, dec = 0, pre = '', suf = '') => (val == null ? '—' : `<span data-count="${val}" data-dec="${dec}" data-pre="${pre}" data-suf="${suf}">0</span>`);
  const NO_ACTIVITY = 'PRS publishes no attendance for ministers and presiding officers (they do not sign the register), or the MP joined recently';

  // ───────────────────────── Dashboard ─────────────────────────
  async function home() {
    const d = await api('/api/summary');
    const g = last(d.gdp); const gp = prev(d.gdp);
    const t = last(d.tradeFy); const tp = prev(d.tradeFy);
    const f = last(d.fdi);
    const parties = [...d.parties, ...(d.vacant.length ? [{ abbr: 'VACANT', name: 'Vacant seat', alliance: 'Vacant', color: '#3a4257', seats: d.vacant.length }] : [])]
      .sort((a, b) => ALLIANCE_ORDER[a.alliance] - ALLIANCE_ORDER[b.alliance] || b.seats - a.seats);
    const partyMap = Object.fromEntries(parties.map((p) => [p.abbr, p]));
    const majority = Math.floor(d.totalSeats / 2) + 1;
    const allianceSeats = Object.fromEntries(d.alliances.map((a) => [a.alliance, a.seats]));
    const casesPct = (d.mp.with_cases / d.mp.with_affidavit) * 100;

    const html = `
    <section class="hero reveal">
      <svg class="hero-chakra" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" stroke-width="3"/>
        ${Array.from({ length: 24 }, (_, i) => `<line x1="50" y1="50" x2="${50 + 46 * Math.cos((i * Math.PI) / 12)}" y2="${50 + 46 * Math.sin((i * Math.PI) / 12)}" stroke="currentColor" stroke-width="1.4"/>`).join('')}</svg>
      <div class="eyebrow">🇮🇳 Real data · official sources · updated ${fyDate(d.fetchedAt)}</div>
      <h2>Know your <span class="grad">MP</span>, your state, and where the <span class="grad">nation's money</span> goes.</h2>
      <p>NetaLekha keeps the public record of Indian democracy in one place: parliamentary performance and sworn affidavits of all ${d.mp.total} sitting Lok Sabha MPs and ${d.rs.total} Rajya Sabha members, state economies, imports &amp; exports and public spending — explained simply, for every citizen.</p>
      <div class="hero-cta">
        <a class="btn primary" href="#/mps">🏛️ Find your MP</a>
        <a class="btn" href="#/states">🗺️ Explore states</a>
        <a class="btn" href="#/about">📚 See the sources</a>
      </div>
    </section>

    <div class="grid kpis">
      ${kpi('🏛️', 'Sitting MPs', count(d.mp.total), `Lok Sabha · ${d.mp.women} women · ${d.vacant.length} seats vacant · + ${d.rs.total} in Rajya Sabha`, 'rgba(255,153,51,.15)')}
      ${kpi('📈', `GDP ${g.year}`, `${count(g.gdp_usd_bn / 1000, 2, '$')}<small>T</small>`, `${trend(g.growth_pct)} real growth · IMF`, 'rgba(61,214,140,.14)')}
      ${kpi('🚢', `Exports FY ${t.year}`, `${count(t.total_exports, 1, '$')}<small>B</small>`, `${trend(delta(t.total_exports, tp.total_exports))} goods + services`, 'rgba(79,140,255,.15)')}
      ${kpi('📦', `Imports FY ${t.year}`, `${count(t.total_imports, 1, '$')}<small>B</small>`, `Trade gap $${fmt.n(t.total_imports - t.total_exports, 1)}B`, 'rgba(238,127,172,.15)')}
      ${kpi('💹', `Net FDI FY ${f.year}`, `${count(f.net_bn, 2, '$')}<small>B</small>`, 'Inflows minus repatriation (RBI)', 'rgba(242,166,0,.15)')}
      ${kpi('🏗️', 'Union Budget 2025-26', `${count(d.budgetTotal / 1e5, 1, '₹')}<small>L Cr</small>`, 'Ministry-wise budget estimates', 'rgba(106,76,226,.16)')}
      ${kpi('🗳️', 'Average MP attendance', count(d.mp.attendance, 1, '', '%'), `PRS, ${d.mp.with_attendance} MPs tracked`, 'rgba(0,184,148,.15)')}
      ${kpi('⚖️', 'MPs declaring criminal cases', count(casesPct, 0, '', '%'), `${d.mp.with_cases} of ${d.mp.with_affidavit} affidavits analysed`, 'rgba(236,70,71,.14)')}
    </div>

    <div class="grid g-21 mb">
      <div class="card reveal">
        <div class="card-h"><div><h3>18th Lok Sabha — who sits where today</h3><p>Every dot is one seat. Hover a dot or a party to highlight it.</p></div></div>
        <div class="hemi-wrap">
          <div>${JD.hemicycle(parties, d.totalSeats, majority)}</div>
          <div>
            <div class="alliance-bar">${['INDIA', 'Others', 'NDA'].map((a) => `<div style="width:${((allianceSeats[a] || 0) / d.totalSeats) * 100}%;background:${ALLIANCE_COLOR[a]}"></div>`).join('')}</div>
            <div class="legend" style="margin-bottom:14px">${['NDA', 'INDIA', 'Others'].map((a) => `<span><i style="background:${ALLIANCE_COLOR[a]}"></i>${a} <b>${allianceSeats[a] || 0}</b></span>`).join('')}${d.vacant.length ? `<span><i style="background:#3a4257"></i>Vacant <b>${d.vacant.length}</b></span>` : ''}</div>
            <div class="party-list">${parties.map((p) => `<div class="party-row" data-party="${esc(p.abbr)}"><i style="background:${p.color}"></i><span>${esc(p.abbr === 'VACANT' ? 'Vacant' : p.abbr)} <span class="muted small">· ${esc(p.name)}</span></span><b>${p.seats}</b></div>`).join('')}</div>
          </div>
        </div>
        ${src('Lok Sabha Secretariat (sansad.in) · alliances as at the 2024 election', 'https://sansad.in/ls/members')}
      </div>
      <div class="card reveal">
        <div class="card-h"><div><h3>🏆 Most active MPs</h3><p>NetaLekha activity score from PRS data</p></div><a class="btn" href="#/mps" style="padding:8px 12px">All</a></div>
        <div class="leader">${d.topMps.map((m, i) => `<a href="#/mp/${m.id}"><span class="pos ${i < 3 ? 'gold' : ''}">${i + 1}</span>${avatar(m.name, m.color, 'avatar', m.photo && `/photo/${m.id}`)}
          <div><div style="font-weight:700">${esc(m.name)}</div><div class="small muted">${esc(m.party)} · ${esc(m.constituency)}, ${esc(m.state)}</div></div>${gradeBadge(m.grade)}</a>`).join('')}</div>
        ${src('PRS Legislative Research — MP Track', 'https://prsindia.org/mptrack/18th-lok-sabha')}
      </div>
    </div>

    <div class="card reveal mb"><div class="card-h"><div><h3>🏛️ Rajya Sabha — the Council of States</h3><p>${d.rs.total} sitting members, each serving six years: ${d.rs.total - (d.rs.nominated || 0)} elected by state assemblies and ${d.rs.nominated || 0} nominated by the President</p></div><a class="btn" href="#/mps?house=RS" style="padding:8px 12px">See members</a></div>
      <div class="alliance-bar">${d.rsAlliances.map((a) => `<div style="width:${(a.seats / d.rs.total) * 100}%;background:${ALLIANCE_COLOR[a.alliance] || '#78909c'}"></div>`).join('')}</div>
      <div class="legend" style="margin:10px 0 14px">${d.rsAlliances.map((a) => `<span><i style="background:${ALLIANCE_COLOR[a.alliance] || '#78909c'}"></i>${esc(a.alliance)} <b>${a.seats}</b></span>`).join('')}</div>
      <div class="mini-stats">
        <div class="mini"><div class="l">Women</div><div class="v">${d.rs.women}</div></div>
        <div class="mini"><div class="l">Average attendance</div><div class="v">${d.rs.attendance == null ? '—' : `${d.rs.attendance}%`}</div></div>
        <div class="mini"><div class="l">Average declared assets</div><div class="v">${d.rs.avg_assets == null ? '—' : `₹${fmt.n(d.rs.avg_assets, 1)} Cr`}</div></div>
        <div class="mini"><div class="l">Declaring criminal cases</div><div class="v">${d.rs.with_cases ?? '—'} <span class="muted small">of ${d.rs.with_affidavit}</span></div></div>
      </div>
      ${src('Rajya Sabha Secretariat (sansad.in) · PRS · ADR/MyNeta · alliances by party', 'https://sansad.in/rs/members')}</div>

    <div class="grid g-2 mb">
      <div class="card reveal">
        <div class="card-h"><div><h3>India's GDP</h3><p>Nominal GDP, US$ billion, calendar year</p></div></div>
        <div class="chart-box"><canvas id="cGdp"></canvas></div>${src('IMF World Economic Outlook', 'https://en.wikipedia.org/wiki/Economy_of_India')}
      </div>
      <div class="card reveal">
        <div class="card-h"><div><h3>State economies at a glance</h3><p>Tile map of India · click a state</p></div>
          <div class="seg" id="tileSeg">${Object.entries(JD.METRICS).map(([k, m], i) => `<button data-m="${k}" class="${i === 0 ? 'on' : ''}">${m.label}</button>`).join('')}</div></div>
        <div class="tilemap" id="tilemap"></div>
        <div class="scale-bar"></div><div class="scale-labels"><span id="tLo"></span><span id="tHi"></span></div>
        ${src('MoSPI GSDP 2022-23, per-capita NSDP, Census 2011', 'https://en.wikipedia.org/wiki/List_of_Indian_states_and_union_territories_by_GDP')}
      </div>
    </div>

    <div class="grid g-2 mb">
      <div class="card reveal">
        <div class="card-h"><div><h3>Exports vs imports</h3><p>Goods + services, US$ billion, calendar year</p></div><a class="btn" href="#/trade" style="padding:8px 12px">Details</a></div>
        <div class="chart-box"><canvas id="cTrade"></canvas></div>${src('Ministry of Commerce & Industry', 'https://en.wikipedia.org/wiki/Foreign_trade_of_India')}
      </div>
      <div class="card reveal">
        <div class="card-h"><div><h3>Top 10 state economies</h3><p>GSDP ${d.topStates[0]?.gsdp_year || ''}, ₹ lakh crore</p></div><a class="btn" href="#/economy" style="padding:8px 12px">Details</a></div>
        <div class="chart-box"><canvas id="cStates"></canvas></div>${src('MoSPI via RBI Handbook', 'https://en.wikipedia.org/wiki/List_of_Indian_states_and_union_territories_by_GDP')}
      </div>
    </div>

    <div class="section-title reveal"><div><h2>What the data says</h2><p>Numbers from this dataset, in plain words.</p></div></div>
    <div class="facts reveal">
      <div class="fact"><span class="fi">💼</span><b>${d.mp.crorepatis} of ${d.mp.with_affidavit}</b> MPs with analysed affidavits declared assets of ₹1 crore or more. The average is <b>₹${fmt.n(d.mp.avg_assets, 1)} crore</b>.</div>
      <div class="fact"><span class="fi">⚖️</span><b>${d.mp.with_cases}</b> MPs declared at least one criminal case in their sworn 2024 affidavit. Declared cases are not convictions.</div>
      <div class="fact"><span class="fi">❓</span>Tracked MPs have asked <b>${fmt.n(d.mp.questions)}</b> questions and joined <b>${fmt.n(d.mp.debates)}</b> debates so far in the 18th Lok Sabha.</div>
      <div class="fact"><span class="fi">👩</span><b>${d.mp.women}</b> of ${d.mp.total} sitting MPs are women (${fmt.n((d.mp.women / d.mp.total) * 100, 1)}%). Average age: <b>${d.mp.avg_age}</b>.</div>
    </div>`;

    const wire = (root) => {
      JD.wireHemicycle(root, partyMap);
      const drawTiles = (m) => {
        const r = JD.tilemap(d.states, m);
        $('#tilemap', root).innerHTML = r.html; $('#tLo', root).textContent = r.lo; $('#tHi', root).textContent = r.hi;
        JD.wireTiles(root, d.states);
      };
      drawTiles('gsdp_lakh_cr');
      $('#tileSeg', root).addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        $$('#tileSeg button', root).forEach((x) => x.classList.toggle('on', x === b)); drawTiles(b.dataset.m);
      });
      chart('cGdp', { type: 'line', data: { labels: d.gdp.map((x) => x.year), datasets: [{ label: 'GDP', data: d.gdp.map((x) => x.gdp_usd_bn), borderColor: '#f47230', backgroundColor: (c) => grad(c, '#f47230'), fill: true, tension: 0.35, borderWidth: 2, pointRadius: 0, pointHoverRadius: 6 }] },
        options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` $${fmt.n(c.raw, 0)} billion · real growth ${d.gdp[c.dataIndex].growth_pct}%` } } }, scales: { x: noGrid, y: axis((x) => `$${fmt.n(x)}B`) } } });
      const tc = d.tradeCal.filter((x) => x.year >= 2010);
      chart('cTrade', { type: 'line', data: { labels: tc.map((x) => x.year), datasets: [
        { label: 'Exports', data: tc.map((x) => x.exports_bn), borderColor: SERIES[0], backgroundColor: SERIES[0], tension: 0.35, borderWidth: 2, pointRadius: 0, pointHoverRadius: 6 },
        { label: 'Imports', data: tc.map((x) => x.imports_bn), borderColor: SERIES[1], backgroundColor: SERIES[1], tension: 0.35, borderWidth: 2, pointRadius: 0, pointHoverRadius: 6 }] },
      options: { maintainAspectRatio: false, plugins: { legend: { position: 'top', align: 'end' }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: $${c.raw}B` } } }, scales: { x: noGrid, y: axis((x) => `$${x}B`) } } });
      chart('cStates', { type: 'bar', data: { labels: d.topStates.map((s) => s.name), datasets: [{ data: d.topStates.map((s) => s.gsdp_lakh_cr), backgroundColor: SERIES[2], borderRadius: 4, borderSkipped: 'start', barThickness: 14 }] },
        options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ₹${c.raw} lakh crore · nominal growth ${d.topStates[c.dataIndex].nominal_growth_pct}%` } } }, scales: { x: axis((x) => `₹${x}`), y: noGrid } } });
    };
    return { html, wire };
  }

  // ───────────────────────── MPs list ─────────────────────────
  const mpState = { house: 'LS', search: '', state: '', party: '', alliance: '', grade: '', gender: '', cases: '', taxdues: '', sort: 'activity_score', order: 'desc', page: 1, limit: 20 };
  async function mps(params) {
    if (['LS', 'RS', 'all'].includes(params?.house)) { mpState.house = params.house; mpState.page = 1; }
    if (params?.q != null) { mpState.search = params.q; mpState.page = 1; }
    if (params?.state) { mpState.state = params.state; mpState.page = 1; }
    if (params?.taxdues) { mpState.taxdues = params.taxdues; mpState.page = 1; }
    const [states, parties] = await Promise.all([api('/api/states'), api(`/api/parties?house=${mpState.house}`)]);
    const opt = (val, l, sel) => `<option value="${esc(val)}" ${sel === val ? 'selected' : ''}>${esc(l)}</option>`;
    const cols = [['name', 'Member'], ['party', 'Party'], ['state_code', 'State'], ['attendance_pct', 'Attendance', 'num'], ['questions', 'Questions', 'num'], ['debates', 'Debates', 'num'], ['assets_cr', 'Declared assets', 'num'], ['criminal_cases', 'Declared cases', 'num'], ['activity_score', 'Activity score', 'num']];
    const html = `
      <div class="page-head reveal"><div class="crumbs"><a href="#/">Dashboard</a> / MPs</div>
        <h1>🏛️ Members of Parliament</h1><p>${mpState.house === 'RS' ? 'All sitting Rajya Sabha members with their parliamentary record (PRS) and the sworn affidavit from their latest Rajya Sabha election (ADR/MyNeta).' : mpState.house === 'all' ? 'Every sitting MP in both Houses, with their parliamentary record (PRS) and sworn affidavit (ADR/MyNeta).' : 'All sitting Lok Sabha MPs with their real parliamentary record (PRS) and sworn 2024 affidavit (ADR/MyNeta).'} Click any row for the full report card. "—" means the source publishes no figure. Ministers and presiding officers have no attendance record.</p>
        <div style="margin-top:14px">${houseSwitch('mps', mpState.house, true)}</div></div>
      <div class="filters reveal">
        <input id="fSearch" placeholder="🔍  Name, constituency or state…" value="${esc(mpState.search)}" />
        <select id="fState"><option value="">All states</option>${states.slice().sort((a, b) => a.name.localeCompare(b.name)).map((s) => opt(s.code, s.name, mpState.state)).join('')}</select>
        <select id="fParty"><option value="">All parties</option>${parties.map((p) => opt(p.abbr, `${p.abbr} (${p.seats})`, mpState.party)).join('')}</select>
        <select id="fAlliance"><option value="">All alliances</option>${['NDA', 'INDIA', 'Others', ...(mpState.house === 'LS' ? [] : ['Nominated'])].map((a) => opt(a, a, mpState.alliance)).join('')}</select>
        <select id="fGrade"><option value="">All grades</option>${['A+', 'A', 'B', 'C', 'D'].map((x) => opt(x, `Grade ${x}`, mpState.grade)).join('')}</select>
        <select id="fGender"><option value="">All genders</option>${opt('Female', 'Women', mpState.gender)}${opt('Male', 'Men', mpState.gender)}</select>
        <select id="fCases"><option value="">Any record</option>${opt('1', 'Declared criminal cases', mpState.cases)}</select>
        <select id="fTax"><option value="">Any tax status</option>${opt('1', 'Declared income-tax dues', mpState.taxdues)}</select>
      </div>
      <div class="table-wrap reveal"><table><thead><tr>${cols.map(([k, l, c]) => `<th data-k="${k}" class="${c || ''} ${mpState.sort === k ? 'sorted' : ''}">${l} ${mpState.sort === k ? (mpState.order === 'asc' ? '↑' : '↓') : ''}</th>`).join('')}</tr></thead><tbody id="mpBody"></tbody></table></div>
      <div class="pager" id="pager"></div>
      ${src('sansad.in · PRS MP Track · ADR/MyNeta', '#/about')}`;

    const wire = (root) => {
      const load = async () => {
        const qs = new URLSearchParams(Object.entries(mpState).filter(([, x]) => x !== ''));
        $('#mpBody', root).innerHTML = Array.from({ length: 6 }, () => '<tr><td colspan="9"><div class="skeleton" style="height:28px"></div></td></tr>').join('');
        const r = await api(`/api/mps?${qs}`);
        $('#mpBody', root).innerHTML = r.rows.length ? r.rows.map((m, i) => `<tr data-id="${m.id}" style="animation-delay:${i * 18}ms">
          <td><div class="who">${avatar(m.name, m.color, 'avatar', m.photo && `/photo/${m.id}`)}<div><div class="n">${esc(m.name)}</div><div class="c">${m.house === 'RS' ? `Rajya Sabha${m.nominated ? ' · nominated' : ''}` : `${mpState.house === 'all' ? 'Lok Sabha · ' : ''}${esc(m.constituency)}`}</div></div></div></td>
          <td>${chip(m.party, m.color)}</td><td>${esc(m.state)}</td>
          <td class="num">${m.attendance_pct == null ? NA(NO_ACTIVITY) : bar(m.attendance_pct, scoreColor(m.attendance_pct), fmt.pct(m.attendance_pct, 0))}</td>
          <td class="num">${v(m.questions, fmt.n, NO_ACTIVITY)}</td><td class="num">${v(m.debates, fmt.n, NO_ACTIVITY)}</td>
          <td class="num">${v(m.assets_cr, fmt.cr, 'Affidavit not available in this dataset')}</td>
          <td class="num">${m.criminal_cases == null ? NA('Affidavit not available in this dataset') : m.criminal_cases ? `<span class="down">${m.criminal_cases}</span>` : '<span class="muted">0</span>'}</td>
          <td class="num">${m.activity_score == null ? NA(NO_ACTIVITY) : `<span style="display:inline-flex;gap:10px;align-items:center"><b>${m.activity_score}</b>${gradeBadge(m.grade)}</span>`}</td></tr>`).join('')
          : '<tr><td colspan="9" style="text-align:center;padding:40px" class="muted">No MPs match these filters.</td></tr>';
        JD.animate($('#mpBody', root));
        $$('#mpBody .fill', root).forEach((x) => { x.style.width = `${x.dataset.w}%`; });
        const pages = Math.max(1, Math.ceil(r.total / r.limit));
        const nums = [...new Set([1, mpState.page - 1, mpState.page, mpState.page + 1, pages])].filter((p) => p >= 1 && p <= pages).sort((a, b) => a - b);
        $('#pager', root).innerHTML = `<span>Showing <b>${r.total ? (r.page - 1) * r.limit + 1 : 0}–${Math.min(r.page * r.limit, r.total)}</b> of <b>${r.total}</b> MPs</span>
          <div class="btns"><button data-p="${mpState.page - 1}" ${mpState.page <= 1 ? 'disabled' : ''}>←</button>${nums.map((p) => `<button data-p="${p}" class="${p === mpState.page ? 'on' : ''}">${p}</button>`).join('')}<button data-p="${mpState.page + 1}" ${mpState.page >= pages ? 'disabled' : ''}>→</button></div>`;
      };
      const set = (k, x) => { mpState[k] = x; mpState.page = 1; load(); };
      let deb; $('#fSearch', root).addEventListener('input', (e) => { clearTimeout(deb); deb = setTimeout(() => set('search', e.target.value.trim()), 250); });
      [['fState', 'state'], ['fParty', 'party'], ['fAlliance', 'alliance'], ['fGrade', 'grade'], ['fGender', 'gender'], ['fCases', 'cases'], ['fTax', 'taxdues']].forEach(([id, k]) => $(`#${id}`, root).addEventListener('change', (e) => set(k, e.target.value)));
      $('thead', root).addEventListener('click', (e) => {
        const th = e.target.closest('th'); if (!th) return;
        const k = th.dataset.k;
        mpState.order = mpState.sort === k && mpState.order === 'desc' ? 'asc' : 'desc'; mpState.sort = k; mpState.page = 1;
        $$('th', root).forEach((h) => { const on = h.dataset.k === k; h.classList.toggle('sorted', on); h.innerHTML = h.innerHTML.replace(/ [↑↓]$/, '').trim() + (on ? (mpState.order === 'asc' ? ' ↑' : ' ↓') : ''); });
        load();
      });
      $('#pager', root).addEventListener('click', (e) => { const b = e.target.closest('button[data-p]'); if (!b || b.disabled) return; mpState.page = Number(b.dataset.p); load(); root.scrollIntoView({ behavior: 'smooth' }); });
      $('#mpBody', root).addEventListener('click', (e) => { const tr = e.target.closest('tr[data-id]'); if (tr) location.hash = `#/mp/${tr.dataset.id}`; });
      load();
    };
    return { html, wire };
  }

  // MPLADS card for one MP: allotted → recommended → sanctioned → paid out, plus what the money is for
  const MPLADS_DASH = 'https://mplads.mospi.gov.in/digigov/dashboard.html';
  function mpladsCard(m, rank, ranked) {
    const RS = m.house === 'RS';
    const where = RS ? (m.nominated ? 'any state of their choice' : `any district of ${esc(m.state)}`) : esc(m.constituency);
    const head = `<div class="card-h"><div><h3>💰 ${RS ? 'Development fund' : 'Constituency fund'} (MPLADS)</h3><p>₹5 crore a year for works the MP recommends in ${where}</p></div>${rank ? `<span class="chip">#${rank} of ${ranked} in the ${HOUSE[m.house]} by share sanctioned</span>` : ''}</div>`;
    const links = `<div class="links"><a href="#/how">How MPLADS works →</a><a href="${MPLADS_DASH}" target="_blank" rel="noopener">See each work on the official dashboard ↗</a></div>`;
    if (!(m.mplads_allocated > 0)) return `<div class="card reveal">${head}<p class="muted">${esc(m.name)} is not listed on the official MPLADS dashboard${RS ? ' as a sitting Rajya Sabha member (new members appear once their first allotment is made)' : ' for the 18th Lok Sabha'}.</p>${links}</div>`;
    const A = m.mplads_allocated;
    const pc = (x) => `${fmt.n((x / A) * 100, 0)}%`;
    const steps = [
      ['Money allotted so far', A, null, '#257de0'],
      ['Recommended for works', m.mplads_recommended, m.mplads_recommended_n, '#6a4ce2'],
      ['Sanctioned by the district', m.mplads_sanctioned, m.mplads_sanctioned_n, '#f47230'],
      ['Paid out to contractors', m.mplads_spent, null, '#00b894'],
      ['Works completed (value)', m.mplads_completed, m.mplads_completed_n, '#008a17'],
    ];
    const acts = JSON.parse(m.mplads_activities || '[]');
    const top = acts.slice(0, 6); const maxA = top[0]?.[1] || 1;
    return `<div class="card reveal">${head}
      <div class="grid g-2" style="gap:24px">
        <div>${steps.map(([l, v, n, c]) => `<div class="pay-part"><span>${l}${n != null ? ` <span class="muted small">· ${fmt.n(n)} works</span>` : ''}</span><b>${v == null ? '—' : rs(v)} <span class="muted small">${v == null ? '' : pc(v)}</span></b><div class="track"><div class="fill" data-w="${v == null ? 0 : Math.min(100, (v / A) * 100)}" style="background:${c}"></div></div></div>`).join('')}</div>
        <div><b class="small">What the money is going to <span class="muted">(works sanctioned)</span></b>${top.length ? `<div class="acts">${top.map(([a, v]) => `<div><span>${esc(a)}</span><b>${rs(v)}</b><div class="track"><div class="fill" data-w="${(v / maxA) * 100}" style="background:#6a4ce2"></div></div></div>`).join('')}</div>${acts.length > 6 ? `<p class="small muted" style="margin-top:8px">+ ${acts.length - 6} more kinds of work</p>` : ''}` : `<p class="muted small" style="margin-top:8px">${m.mplads_sanctioned == null ? 'Works data not loaded yet — see the official dashboard.' : 'No works sanctioned yet.'}</p>`}</div>
      </div>
      <p class="small muted" style="margin-top:12px">Money allotted covers the years since ${RS ? 'their current term began' : 'this Lok Sabha began'} (plus anything left by the previous MP). The MP recommends works; the district sanctions them and pays contractors as work progresses.</p>
      ${src('MPLADS-eSAKSHI public dashboard (MoSPI)', MPLADS_DASH)}${links}</div>`;
  }

  // ───────────────────────── MP profile ─────────────────────────
  async function mp({ id }) {
    const { mp: m, rank, ranked, history, sessions, debates, pay, itr, mpladsRank, mpladsRanked } = await api(`/api/mps/${id}`);
    const hasAct = m.attendance_pct != null;
    const stat = (label, val, natAvg, stAvg, color, unit = '') => {
      const max = Math.max(val || 0, (natAvg || 0) * 2, unit === '%' ? 100 : 1);
      return `<div class="stat-row"><div class="top"><span>${label}</span><b>${val == null ? '—' : fmt.n(val, unit === '%' ? 0 : 0) + unit}</b></div>
      <div class="track"><div class="fill" data-w="${val == null ? 0 : Math.min(100, (val / max) * 100)}" style="background:${color}"></div>${natAvg != null ? `<div class="mark" style="left:${Math.min(100, (natAvg / max) * 100)}%" title="National average"></div>` : ''}</div>
      <div class="note">National average ${natAvg == null ? '—' : fmt.n(natAvg, 1) + unit} · State average ${stAvg == null ? '—' : fmt.n(stAvg, 1) + unit}</div></div>`;
    };
    const prevHolders = history ? [...(history.previous || [])] : [];
    const RS = m.house === 'RS';
    const affYear = RS ? 'latest Rajya Sabha election' : '2024';
    const where = RS ? `Rajya Sabha MP${m.nominated ? ', nominated by the President' : ` from <a href="#/state/${m.state_code}" style="color:var(--saffron)">${esc(m.state)}</a>`} · term ${fyDate(m.service_start)} – ${fyDate(m.term_end)}`
      : `${m.status === 'Sitting' ? 'MP' : `Former MP (${esc(m.status)})`} from <b style="color:var(--text)">${esc(m.constituency)}</b>${m.seat_type && m.seat_type !== 'GEN' ? ` (${m.seat_type})` : ''}, <a href="#/state/${m.state_code}" style="color:var(--saffron)">${esc(m.state)}</a>`;
    // PRS counts a re-elected Rajya Sabha member's questions across terms; pay below covers this term only
    const perQOk = !RS || m.terms === 1;
    const html = `
      <div class="crumbs reveal"><a href="#/">Dashboard</a> / <a href="#/mps?house=${m.house}">${HOUSE[m.house]} MPs</a> / ${esc(m.name)}</div>
      <div class="card reveal mb" style="padding:30px">
        <div class="profile-hero">
          ${avatar(m.name, m.color, 'big-avatar', m.photo && `/photo/${m.id}`)}
          <div>
            <h1>${esc(m.name)}</h1>
            <div class="muted" style="margin-top:4px">${where}</div>
            <div class="meta">${chip(`${m.party} · ${m.party_name}`, m.color)}${m.party === 'NOM' ? '' : chip(`${m.alliance}${RS ? '' : ' (2024)'}`, ALLIANCE_COLOR[m.alliance] || '#9e9e9e')}${m.minister ? '<span class="chip">🏛️ Union minister</span>' : ''}
              ${m.age ? `<span class="chip">🎂 ${m.age} yrs</span>` : ''}${m.education ? `<span class="chip">🎓 ${esc(m.education)}</span>` : ''}${m.profession ? `<span class="chip">💼 ${esc(m.profession)}</span>` : ''}${m.terms ? `<span class="chip">🔁 ${m.terms} term${m.terms > 1 ? 's' : ''}</span>` : ''}</div>
            <div class="links"><a href="${esc(m.sansad_url)}" target="_blank" rel="noopener">${RS ? 'Rajya Sabha members list' : 'Lok Sabha profile'} ↗</a>${m.prs_url ? `<a href="${esc(m.prs_url)}" target="_blank" rel="noopener">PRS MP Track ↗</a>` : ''}${m.myneta_url ? `<a href="${esc(m.myneta_url)}" target="_blank" rel="noopener">Affidavit on MyNeta ↗</a>` : `<a href="${MYNETA(m.house)}" target="_blank" rel="noopener">Search affidavit on MyNeta ↗</a>`}${m.photo ? '<span class="muted small">Photo: sansad.in</span>' : ''}</div>
          </div>
          <div style="text-align:center">${hasAct ? `${JD.ring(m.activity_score, scoreColor(m.activity_score), 'activity')}<div style="margin-top:8px">${gradeBadge(m.grade)} <span class="muted small">Rank #${rank} of ${ranked} in the ${HOUSE[m.house]}</span></div>`
    : `<div class="card" style="max-width:220px;padding:16px"><b>No activity score</b><p class="small muted" style="margin-top:6px">${NO_ACTIVITY}.</p></div>`}</div>
        </div>
      </div>

      <div class="grid kpis">
        ${kpi('🗳️', 'Attendance', count(m.attendance_pct, 0, '', '%'), m.attendance_nat != null ? `National avg ${m.attendance_nat}% · state ${m.attendance_state ?? '—'}%` : 'Not recorded', 'rgba(0,184,148,.15)')}
        ${kpi('❓', 'Questions asked', count(m.questions), m.questions_nat != null ? `National avg ${m.questions_nat}` : 'Not recorded', 'rgba(79,140,255,.15)')}
        ${kpi('🎤', 'Debates joined', count(m.debates), m.debates_nat != null ? `National avg ${m.debates_nat}` : 'Not recorded', 'rgba(255,153,51,.15)')}
        ${kpi('📜', 'Private member bills', count(m.private_bills), m.private_bills_nat != null ? `National avg ${m.private_bills_nat}` : 'Not recorded', 'rgba(106,76,226,.16)')}
      </div>

      <div class="grid g-2 mb">
        <div class="card reveal"><div class="card-h"><div><h3>📋 Parliament report card</h3><p>Bar = this MP · white marker = national average</p></div></div>
          ${hasAct ? `<div class="stat-list">
            ${stat('Attendance', m.attendance_pct, m.attendance_nat, m.attendance_state, scoreColor(m.attendance_pct), '%')}
            ${stat('Questions asked', m.questions, m.questions_nat, m.questions_state, '#257de0')}
            ${stat('Debates participated', m.debates, m.debates_nat, m.debates_state, '#f47230')}
          </div>` : `<p class="muted">${NO_ACTIVITY}.</p>`}
          ${m.prs_period ? src(`PRS MP Track, ${m.prs_period}`, m.prs_url) : ''}</div>
        <div class="card reveal"><div class="card-h"><div><h3>📅 Attendance by session</h3><p>% of sitting days signed in</p></div></div>
          ${sessions.length ? '<div class="chart-box sm"><canvas id="cSess"></canvas></div>' : '<p class="muted">No session-wise attendance published.</p>'}
          ${sessions.length ? src('PRS MP Track', m.prs_url) : ''}</div>
      </div>

      <div class="grid g-12 mb">
        <div class="card reveal"><div class="card-h"><div><h3>🧾 Sworn affidavit (${affYear})</h3><p>Declared to the Election Commission</p></div></div>
          ${m.assets_cr != null ? `<div class="mini-stats">
            <div class="mini"><div class="l">Total assets</div><div class="v">${fmt.cr(m.assets_cr)}</div></div>
            <div class="mini"><div class="l">Liabilities</div><div class="v">${fmt.cr(m.liabilities_cr)}</div></div>
            <div class="mini"><div class="l">Net worth</div><div class="v">${fmt.cr(m.assets_cr - m.liabilities_cr)}</div></div>
            <div class="mini"><div class="l">Criminal cases declared</div><div class="v" style="color:${m.criminal_cases ? 'var(--bad)' : 'var(--good)'}">${m.criminal_cases}</div></div>
          </div><p class="small muted" style="margin-top:12px">Declared cases are pending cases, not convictions.</p>${src('ADR / MyNeta', m.myneta_url)}`
    : `<p class="muted">This MP's affidavit summary isn't in our dataset (${RS ? 'MyNeta has not analysed it, or the member is newly elected or nominated' : 'by-election winners and some MyNeta rows aren\'t machine-readable'}). <a style="color:var(--saffron)" href="${MYNETA(m.house)}" target="_blank" rel="noopener">Look it up on MyNeta ↗</a></p>`}
          ${prevHolders.length ? `<div style="margin-top:18px"><b class="small">Seat history</b>${prevHolders.map((p) => `<p class="small muted" style="margin-top:6px">${esc(p.name)} (${esc(p.party || '')})${p.note ? ` — ${esc(p.note)}` : ''}</p>`).join('')}</div>` : ''}</div>
        <div class="card reveal"><div class="card-h"><div><h3>🎤 Recent debates in Parliament</h3><p>What ${esc(m.name.split(' ')[0])} spoke on</p></div></div>
          ${debates.length ? `<ul class="debates">${debates.map((x) => `<li><span class="d">${esc(x.date)}</span><div>${esc(x.title)}<div class="t">${esc(x.type)}</div></div></li>`).join('')}</ul>${src('PRS MP Track', m.prs_url)}` : '<p class="muted">No debates recorded.</p>'}</div>
      </div>
      <div class="grid g-2 mb">
        <div class="card reveal"><div class="card-h"><div><h3>💸 Pay &amp; allowances</h3><p>What ${esc(m.name.split(' ')[0])} receives from public money, at official rates</p></div><a class="btn" href="#/pay" style="padding:8px 12px">All perks</a></div>
          <div class="mini-stats">
            <div class="mini"><div class="l">Every month</div><div class="v">${rs(pay.monthlyFixed)}</div></div>
            <div class="mini"><div class="l">Every year</div><div class="v">${rs(pay.monthlyFixed * 12)}</div></div>
            <div class="mini"><div class="l">Since ${m.service_start ? fyDate(m.service_start) : 'joining'}${RS ? ' (this term)' : ''} (≈)</div><div class="v">${v(pay.paid, rs, 'Start date not published')}</div></div>
            <div class="mini"><div class="l">Pay per question asked (≈)</div><div class="v">${!hasAct ? NA(NO_ACTIVITY) : !perQOk ? NA('PRS counts this member\'s questions across all their terms; the pay figure covers this term only') : pay.paid && m.questions ? rs(Math.round(pay.paid / m.questions)) : m.questions === 0 ? '<span class="down">No questions</span>' : NA()}</div></div>
          </div>
          <p class="small muted" style="margin-top:12px">₹1,24,000 salary + ₹87,000 constituency allowance + ₹75,000 office allowance. Daily allowance (₹2,500 per sitting day), free travel, housing, electricity, phone and medical care come on top. ${pay.paid && hasAct && perQOk ? `In that time: <b>${m.attendance_pct}%</b> attendance, <b>${m.questions ?? '—'}</b> questions, <b>${m.debates ?? '—'}</b> debates.` : !hasAct ? 'Ministers are paid as ministers too; their work in Parliament is answering questions, not asking them, so PRS keeps no record for them.' : ''}</p>
          ${src('Gazette of India, March 2025 notifications', 'https://egazette.gov.in/WriteReadData/2025/261888.pdf')}</div>
        <div class="card reveal"><div class="card-h"><div><h3>🧾 Income tax &amp; dues</h3><p>From the sworn affidavit (${affYear})</p></div></div>
          ${m.dues != null ? `<div class="mini-stats">
            <div class="mini"><div class="l">Income in tax return ${esc(m.itr_fy || '')} (self)</div><div class="v">${v(m.itr_income_inr, rs, 'No return declared')}</div></div>
            <div class="mini"><div class="l">Income-tax dues pending${m.it_dues_contested ? ' · contested' : ''}</div><div class="v" style="color:${m.income_tax_dues_inr ? 'var(--bad)' : 'var(--good)'}">${m.income_tax_dues_inr ? rs(m.income_tax_dues_inr) : 'Nil'}</div></div>
            <div class="mini"><div class="l">All government dues</div><div class="v" style="color:${m.govt_dues_inr ? 'var(--bad)' : 'var(--good)'}">${m.govt_dues_inr ? rs(m.govt_dues_inr) : 'Nil'}</div></div>
            <div class="mini"><div class="l">Liabilities under dispute</div><div class="v">${m.disputed_inr ? rs(m.disputed_inr) : 'Nil'}</div></div>
          </div>
          ${itr.length > 1 ? `<div class="itr">${itr.slice().reverse().map((x) => `<div><span>${esc(x.fy)}</span><div class="track"><div class="fill" data-w="${(x.income_inr / Math.max(...itr.map((y) => y.income_inr), 1)) * 100}" style="background:#257de0"></div></div><b>${rs(x.income_inr)}</b></div>`).join('')}</div>` : ''}
          ${Object.values(JSON.parse(m.dues_notes || '{}')).map((n) => `<div class="dnote">MP's note: “${esc(n)}”</div>`).join('')}
          <p class="small muted" style="margin-top:12px">${duesNote(m.house)}</p>${src('Affidavit via ADR / MyNeta', m.myneta_url)}`
    : `<p class="muted">The detailed affidavit (tax returns and dues) isn't in our dataset for this MP. <a style="color:var(--saffron)" href="${esc(m.myneta_url || MYNETA(m.house))}" target="_blank" rel="noopener">Check MyNeta ↗</a></p>`}</div>
      </div>
      ${mpladsCard(m, mpladsRank, mpladsRanked)}`;
    const wire = (root) => {
      JD.wireRings(root);
      if (sessions.length) {
        const order = (s) => { const y = (s.match(/\d{4}/) || ['2024'])[0]; const k = /First Session/.test(s) ? 0 : /Budget/.test(s) ? 1 : /Monsoon/.test(s) ? 2 : 3; return Number(y) * 10 + k; };
        const ss = [...sessions].sort((a, b) => order(a.session) - order(b.session));
        chart('cSess', { type: 'bar', data: { labels: ss.map((s) => s.session.replace(' of 18th LS', '').replace('First Session', '1st Session 2024')), datasets: [{ data: ss.map((s) => s.pct), backgroundColor: ss.map((s) => scoreColor(s.pct ?? 0)), borderRadius: 4, barThickness: 18 }] },
          options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${c.raw ?? 'NA'}% attendance` } } }, scales: { x: { ...noGrid, ticks: { font: { size: 10 } } }, y: { ...axis((x) => `${x}%`), max: 100, min: 0 } } } });
      }
    };
    return { html, wire };
  }

  // ───────────────────────── States list ─────────────────────────
  async function states() {
    const list = await api('/api/states');
    const regions = ['All', ...new Set(list.map((s) => s.region))];
    const card = (s, i) => `<a href="#/state/${s.code}" class="card hover state-card reveal" style="transition-delay:${(i % 8) * 40}ms">
      <div class="sc-top"><div class="state-code">${s.code}</div><span class="chip">${s.type} · ${s.region}</span></div>
      <h4>${esc(s.name)}</h4><div class="sub">Capital: ${esc(s.capital)}</div>
      <div class="sc-stats"><div>GSDP<b>${v(s.gsdp_lakh_cr, fmt.lakhCr)}</b></div><div>Growth<b class="up">${v(s.nominal_growth_pct, (x) => `${x}%`)}</b></div><div>MPs<b>${s.seats}</b></div>
        <div>Per capita<b>${v(s.per_capita_inr, (x) => `₹${fmt.n(x / 1000, 0)}K`)}</b></div><div>Literacy<b>${v(s.literacy_2011, (x) => `${x}%`)}</b></div><div>Attendance<b>${v(s.avg_attendance, (x) => `${x}%`)}</b></div></div></a>`;
    const html = `
      <div class="page-head reveal"><div class="crumbs"><a href="#/">Dashboard</a> / States</div>
        <h1>🗺️ States & Union Territories</h1><p>India's 28 states and 8 union territories compared on economy and representation. GSDP and growth are for 2022-23 (latest MoSPI series), per-capita income is the latest year published, and literacy and population are from Census 2011.</p></div>
      <div class="card reveal mb"><div class="card-h"><div><h3>India tile map</h3><p>Each tile is a state or UT, placed roughly where it sits on the map.</p></div>
        <div class="seg" id="tileSeg">${Object.entries(JD.METRICS).map(([k, m], i) => `<button data-m="${k}" class="${i === 0 ? 'on' : ''}">${m.label}</button>`).join('')}</div></div>
        <div style="max-width:620px;margin:0 auto"><div class="tilemap" id="tilemap"></div><div class="scale-bar"></div><div class="scale-labels"><span id="tLo"></span><span id="tHi"></span></div></div></div>
      <div class="filters reveal"><div class="seg" id="regSeg">${regions.map((r, i) => `<button data-r="${r}" class="${i === 0 ? 'on' : ''}">${r}</button>`).join('')}</div>
        <select id="sSort"><option value="gsdp_lakh_cr">Sort: GSDP</option><option value="nominal_growth_pct">Sort: Growth</option><option value="seats">Sort: MPs</option><option value="per_capita_inr">Sort: Per capita</option><option value="literacy_2011">Sort: Literacy</option><option value="avg_attendance">Sort: MP attendance</option></select></div>
      <div class="grid state-grid" id="stateGrid">${list.map(card).join('')}</div>`;
    const wire = (root) => {
      const drawTiles = (m) => { const r = JD.tilemap(list, m); $('#tilemap', root).innerHTML = r.html; $('#tLo', root).textContent = r.lo; $('#tHi', root).textContent = r.hi; JD.wireTiles(root, list); };
      drawTiles('gsdp_lakh_cr');
      $('#tileSeg', root).addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; $$('#tileSeg button', root).forEach((x) => x.classList.toggle('on', x === b)); drawTiles(b.dataset.m); });
      let region = 'All'; let sort = 'gsdp_lakh_cr';
      const render = () => {
        const rows = list.filter((s) => region === 'All' || s.region === region).sort((a, b) => (b[sort] ?? -Infinity) - (a[sort] ?? -Infinity));
        $('#stateGrid', root).innerHTML = rows.map(card).join(''); JD.animate($('#stateGrid', root));
      };
      $('#regSeg', root).addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; $$('#regSeg button', root).forEach((x) => x.classList.toggle('on', x === b)); region = b.dataset.r; render(); });
      $('#sSort', root).addEventListener('change', (e) => { sort = e.target.value; render(); });
    };
    return { html, wire };
  }

  // ───────────────────────── State detail ─────────────────────────
  async function state({ code }) {
    const d = await api(`/api/states/${code}`);
    const s = d.state;
    const h = d.history;
    const cagr = h.length > 1 ? (Math.pow(last(h).gsdp_lakh_cr / h[0].gsdp_lakh_cr, 1 / (h.length - 1)) - 1) * 100 : null;
    const html = `
      <div class="crumbs reveal"><a href="#/">Dashboard</a> / <a href="#/states">States</a> / ${esc(s.name)}</div>
      <section class="hero reveal" style="padding:32px 36px">
        <div class="eyebrow">${s.type} · ${s.region} India · Capital ${esc(s.capital)}</div>
        <h2>${esc(s.name)}</h2>
        <p>${d.rank ? `Ranked <b>#${d.rank}</b> by economic output in ${s.gsdp_year}, with <b>${d.nationalShare}%</b> of combined state GDP. ` : 'MoSPI does not publish a GSDP series for this UT. '}${s.name} sends <b>${s.seats}</b> MP${s.seats > 1 ? 's' : ''} to the Lok Sabha${d.vacant.length ? ` (${d.vacant.length} seat vacant)` : ''}${d.rsMps.length ? ` and has <b>${d.rsMps.length}</b> sitting member${d.rsMps.length > 1 ? 's' : ''} in the Rajya Sabha` : ''}.</p>
      </section>
      <div class="grid kpis">
        ${kpi('📈', `GSDP ${s.gsdp_year || ''}`, s.gsdp_lakh_cr == null ? '—' : `${count(s.gsdp_lakh_cr, 2, '₹')}<small>L Cr</small>`, s.nominal_growth_pct != null ? `${trend(s.nominal_growth_pct)} nominal growth` : 'Not published', 'rgba(61,214,140,.14)')}
        ${kpi('👤', `Per-capita income ${s.per_capita_year || ''}`, count(s.per_capita_inr, 0, '₹'), 'Net state domestic product per person', 'rgba(79,140,255,.15)')}
        ${kpi('👥', 'Population (Census 2011)', s.population_2011 == null ? '—' : `${count(s.population_2011 / 1e6, 2)}<small>M</small>`, s.literacy_2011 != null ? `Literacy ${s.literacy_2011}%` : 'Literacy n/a (state formed after 2011)', 'rgba(255,153,51,.15)')}
        ${kpi('🗳️', 'Avg. MP attendance', count(d.attendance, 1, '', '%'), 'Among MPs tracked by PRS', 'rgba(0,184,148,.15)')}
      </div>
      <div class="grid g-21 mb">
        <div class="card reveal"><div class="card-h"><div><h3>GSDP over the years</h3><p>₹ lakh crore, current prices${cagr != null ? ` · ${fmt.n(cagr, 1)}% a year on average` : ''}</p></div></div>
          ${h.length ? '<div class="chart-box"><canvas id="cHist"></canvas></div>' : '<p class="muted">No GSDP series published.</p>'}${src('MoSPI via RBI Handbook', 'https://en.wikipedia.org/wiki/List_of_Indian_states_and_union_territories_by_GDP')}</div>
        <div class="card reveal"><div class="card-h"><div><h3>Who represents ${esc(s.name)}</h3><p>Sitting MPs by party</p></div></div>
          <div class="chart-box sm"><canvas id="cParty"></canvas></div>
          <div class="legend" style="margin-top:12px;justify-content:center">${d.parties.map((p) => `<span><i style="background:${p.color}"></i>${esc(p.party)} <b>${p.seats}</b></span>`).join('')}</div></div>
      </div>
      ${stateFiscal(s, d.fiscal)}
      ${d.perCapita.length ? `<div class="card reveal mb"><div class="card-h"><div><h3>Per-capita income over time</h3><p>₹ per person per year, current prices</p></div></div><div class="chart-box sm"><canvas id="cPc"></canvas></div>${src('MoSPI per-capita NSDP', 'https://en.wikipedia.org/wiki/List_of_Indian_states_and_union_territories_by_GDP_per_capita')}</div>` : ''}
      <div class="section-title reveal"><div><h2>Lok Sabha MPs from ${esc(s.name)}</h2><p>Sorted by activity score · click for report card</p></div><a class="btn" href="#/mps?state=${s.code}">Open in MP table</a></div>
      <div class="table-wrap reveal"><table><thead><tr><th>Member</th><th>Party</th><th class="num">Attendance</th><th class="num">Questions</th><th class="num">Declared assets</th><th class="num" title="Pending criminal cases the MP declared in their own affidavit (not convictions)">Declared cases</th><th class="num">Score</th></tr></thead>
        <tbody>${d.mps.map((m, i) => `<tr onclick="location.hash='#/mp/${m.id}'" style="animation-delay:${i * 15}ms"><td><div class="who">${avatar(m.name, m.color, 'avatar', m.photo && `/photo/${m.id}`)}<div><div class="n">${esc(m.name)}</div><div class="c">${esc(m.constituency)}</div></div></div></td>
          <td>${chip(m.party, m.color)}</td><td class="num">${m.attendance_pct == null ? NA(NO_ACTIVITY) : bar(m.attendance_pct, scoreColor(m.attendance_pct), fmt.pct(m.attendance_pct, 0))}</td>
          <td class="num">${v(m.questions, fmt.n, NO_ACTIVITY)}</td><td class="num">${v(m.assets_cr, fmt.cr)}</td><td class="num">${v(m.criminal_cases, (x) => (x ? `<span class="down">${x}</span>` : '0'))}</td>
          <td class="num">${m.activity_score == null ? NA(NO_ACTIVITY) : `<span style="display:inline-flex;gap:10px;align-items:center"><b>${m.activity_score}</b>${gradeBadge(m.grade)}</span>`}</td></tr>`).join('')}
          ${d.vacant.map((x) => `<tr><td colspan="7" class="muted">🪑 <b>${esc(x.constituency)}</b> — vacant${x.history?.previous?.length ? ` (last held by ${esc(last(x.history.previous).name)}${last(x.history.previous).note ? `, ${esc(last(x.history.previous).note)}` : ''})` : ''}</td></tr>`).join('')}</tbody></table></div>
      ${d.rsMps.length ? `<div class="section-title reveal" style="margin-top:28px"><div><h2>Rajya Sabha members from ${esc(s.name)}</h2><p>Elected by the state assembly for six years</p></div><a class="btn" href="#/mps?house=RS&state=${s.code}">Open in MP table</a></div>
      <div class="table-wrap reveal"><table><thead><tr><th>Member</th><th>Party</th><th class="num">Attendance</th><th class="num">Questions</th><th class="num">Declared assets</th><th class="num" title="Pending criminal cases the MP declared in their own affidavit (not convictions)">Declared cases</th><th class="num">Score</th></tr></thead>
        <tbody>${d.rsMps.map((m, i) => `<tr onclick="location.hash='#/mp/${m.id}'" style="animation-delay:${i * 15}ms"><td><div class="who">${avatar(m.name, m.color, 'avatar', m.photo && `/photo/${m.id}`)}<div><div class="n">${esc(m.name)}</div><div class="c">Term to ${fyDate(m.term_end)}</div></div></div></td>
          <td>${chip(m.party, m.color)}</td><td class="num">${m.attendance_pct == null ? NA(NO_ACTIVITY) : bar(m.attendance_pct, scoreColor(m.attendance_pct), fmt.pct(m.attendance_pct, 0))}</td>
          <td class="num">${v(m.questions, fmt.n, NO_ACTIVITY)}</td><td class="num">${v(m.assets_cr, fmt.cr)}</td><td class="num">${v(m.criminal_cases, (x) => (x ? `<span class="down">${x}</span>` : '0'))}</td>
          <td class="num">${m.activity_score == null ? NA(NO_ACTIVITY) : `<span style="display:inline-flex;gap:10px;align-items:center"><b>${m.activity_score}</b>${gradeBadge(m.grade)}</span>`}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
    const wire = () => {
      if (h.length) chart('cHist', { type: 'line', data: { labels: h.map((x) => x.year), datasets: [{ label: 'GSDP', data: h.map((x) => x.gsdp_lakh_cr), borderColor: SERIES[2], backgroundColor: (c) => grad(c, SERIES[2]), fill: true, tension: 0.35, borderWidth: 2, pointRadius: 0, pointHoverRadius: 6 }] },
        options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ₹${c.raw} lakh crore` } } }, scales: { x: noGrid, y: axis((x) => `₹${x}`) } } });
      if (d.perCapita.length) chart('cPc', { type: 'bar', data: { labels: d.perCapita.map((x) => x.year), datasets: [{ data: d.perCapita.map((x) => x.inr), backgroundColor: SERIES[0], borderRadius: 4, barThickness: 18 }] },
        options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ₹${fmt.n(c.raw)}` } } }, scales: { x: noGrid, y: axis((x) => `₹${fmt.n(x / 1000)}K`) } } });
      wireStateFiscal(d.fiscal);
      chart('cParty', { type: 'doughnut', data: { labels: d.parties.map((p) => p.party), datasets: [{ data: d.parties.map((p) => p.seats), backgroundColor: d.parties.map((p) => p.color), borderColor: JD.css('--surface-solid'), borderWidth: 2 }] },
        options: { maintainAspectRatio: false, cutout: '64%', rotation: -90, circumference: 180, plugins: { legend: { display: false }, tooltip: { mode: 'nearest' } } } });
    };
    return { html, wire };
  }

  // ───────────────────────── Centre ↔ States money ─────────────────────────
  // ₹ crore → "₹1.53 lakh crore" / "₹63,050 crore"
  const crore = (c) => (c == null ? '—' : c >= 1e5 ? `₹${fmt.n(c / 1e5, 2)} lakh crore` : `₹${fmt.n(Math.round(c))} crore`);
  const FISCAL_SRC = { budget: ['Union Budget, Receipt Budget Annex-4', 'https://www.indiabudget.gov.in/doc/rec/annex4.pdf'], gst: ['GSTN monthly GST revenue report (March)', 'https://www.gst.gov.in/newsandupdates'] };
  const RATIO_NOTE = 'Rough guide only. GST is one part of what people and firms in a state pay to the Centre: income tax and corporate tax are not published state-wise in a form we can collect. Tax devolution is one part of what the Centre sends: Finance Commission grants and money for central schemes are not included. IGST is counted where it is collected, which is not always where goods are used.';
  const NOT_HERE = `<div class="card reveal mb"><h3>What these figures do not include</h3><ul class="small muted" style="margin:10px 0 0 18px;line-height:1.7">
    <li><b>Income tax and corporate tax by state.</b> The Income Tax Department publishes these, but its website blocks automated downloads, so we do not show them.</li>
    <li><b>Grants and scheme money.</b> On top of its share of taxes, a state gets Finance Commission grants and money for central schemes (housing, roads, health and others). They are not published state-wise in one table.</li>
    <li><b>Union territories without a legislature</b> do not take part in tax devolution; the Centre funds them directly. Delhi, Puducherry and Jammu & Kashmir also get central grants rather than a share of taxes.</li>
    <li>Tax devolution figures are <b>budget estimates</b> (what the Centre planned to hand over). The actual amount can differ.</li></ul></div>`;

  async function fiscal() {
    const d = await api('/api/fiscal');
    if (!d.devoFy) return { html: `<div class="page-head"><h1>🤝 Centre & States</h1></div><div class="card"><p class="muted">No Centre ↔ States data has been loaded yet. Run <code>npm run fetch -- --only=fiscal</code> and rebuild.</p></div>` };
    const dy = last(d.devoYears); const dp = prev(d.devoYears);
    const gy = d.gstYears.find((y) => y.fy === d.gstFy) || last(d.gstYears);
    const states = d.states.filter((s) => s.amount_cr != null);
    const rows = d.states.map((s) => ({
      ...s,
      perHead: s.amount_cr != null && s.population_2011 ? (s.amount_cr * 1e7) / s.population_2011 : null,
      gstShare: s.gst_total_cr != null && gy.total ? (s.gst_total_cr / gy.total) * 100 : null,
      per100: s.cmp_amount_cr != null && s.gst_total_cr ? (s.cmp_amount_cr / s.gst_total_cr) * 100 : null,
      gain: s.sgst_post_cr != null && s.sgst_pre_cr != null ? s.sgst_post_cr - s.sgst_pre_cr : null,
    }));
    const byShare = rows.filter((s) => s.gstShare != null && s.cmp_share_pct != null).sort((a, b) => b.gstShare - a.gstShare);
    const byHead = rows.filter((s) => s.perHead != null).sort((a, b) => b.perHead - a.perHead);
    const top = states[0];
    const html = `
      <div class="page-head reveal"><div class="crumbs"><a href="#/">Dashboard</a> / Centre & States</div>
        <h1>🤝 Centre & States: who pays, who gets</h1>
        <p>Money flows both ways. People and businesses in every state pay taxes, and part of that goes to the Centre. The Centre then hands a fixed share of its tax income back to the states, divided by a formula set by the Finance Commission. Poorer and more populous states get a bigger share, so some states get back more than is collected in them, and others less.</p></div>
      <div class="grid kpis">
        ${kpi('🏛️', `Taxes handed to states ${dy.fy}`, `${count(dy.total / 1e5, 2, '₹')}<small>L Cr</small>`, dp ? `${trend(delta(dy.total, dp.total))} on ${dp.fy} · budget estimate` : 'Budget estimate', 'rgba(255,153,51,.15)')}
        ${kpi('🧾', `GST collected in states ${gy.fy}`, gy.total ? `${count(gy.total / 1e5, 2, '₹')}<small>L Cr</small>` : '—', 'CGST + SGST + IGST, all states & UTs (excludes imports and cess)', 'rgba(79,140,255,.15)')}
        ${kpi('🔁', `SGST kept by states ${gy.fy}`, `${count(gy.sgst_post / 1e5, 2, '₹')}<small>L Cr</small>`, `States collected ${crore(gy.sgst_pre)} themselves; the rest is their share of IGST`, 'rgba(61,214,140,.14)')}
        ${kpi('🥇', `Largest share ${dy.fy}`, `${count(top.share_pct, 2, '', '%')}`, `${esc(top.name)} · ${crore(top.amount_cr)}`, 'rgba(106,76,226,.16)')}
      </div>
      <div class="card reveal mb"><div class="card-h"><div><h3>Share of GST collected vs share of taxes received, ${esc(d.gstFy)}</h3>
        <p>Each state's % of India's GST collection next to its % of the taxes the Centre hands to states (same year). A taller blue bar than orange means the state gets back a smaller share than it contributes in GST.</p></div></div>
        <div class="legend" style="margin-bottom:10px"><span><i style="background:${SERIES[0]}"></i>% of India's GST collected in the state</span><span><i style="background:${SERIES[1]}"></i>% of tax devolution received</span></div>
        <div class="chart-box" style="height:${Math.max(360, byShare.length * 26)}px"><canvas id="cShare"></canvas></div>
        ${src(`${FISCAL_SRC.gst[0]}; ${FISCAL_SRC.budget[0]}`, FISCAL_SRC.budget[1])}</div>
      <div class="grid g-2 mb">
        <div class="card reveal"><div class="card-h"><div><h3>Taxes received per person, ${esc(d.devoFy)}</h3><p>₹ per person (Census 2011 population, the latest count)</p></div></div>
          <div class="chart-box" style="height:${Math.max(360, byHead.length * 22)}px"><canvas id="cHead"></canvas></div>${src(FISCAL_SRC.budget[0], FISCAL_SRC.budget[1])}</div>
        <div class="card reveal"><div class="card-h"><div><h3>Taxes handed to states over the years</h3><p>₹ lakh crore, budget estimates</p></div></div>
          <div class="chart-box sm"><canvas id="cYears"></canvas></div>
          <p class="small muted" style="margin-top:12px">The Centre hands over a fixed share of its <i>divisible pool</i>: most central taxes, but not cesses and surcharges. Each state's share is set by the Finance Commission for five years at a time; shares changed in ${esc(dy.fy)}, the first year of the Sixteenth Finance Commission's period.</p>
          ${src(FISCAL_SRC.budget[0], FISCAL_SRC.budget[1])}</div>
      </div>
      ${NOT_HERE}
      <div class="section-title reveal"><div><h2>State-by-state</h2><p>₹ crore · click a row for the state page · "—" = not part of tax devolution, or not published</p></div></div>
      <div class="table-wrap reveal"><table><thead><tr><th>State / UT</th>
        <th class="num">Taxes received ${esc(d.devoFy)}</th><th class="num">Share</th><th class="num">Per person</th>
        <th class="num">GST collected ${esc(d.gstFy)}</th><th class="num">Share of India</th>
        <th class="num" title="SGST the state kept after the IGST settlement, minus the SGST it collected itself">SGST gain from IGST settlement</th>
        <th class="num" title="${esc(RATIO_NOTE)}">Taxes received per ₹100 of GST collected (${esc(d.gstFy)}) ⓘ</th></tr></thead><tbody>
        ${rows.map((s, i) => `<tr onclick="location.hash='#/state/${s.code}'" style="animation-delay:${i * 12}ms"><td><b>${esc(s.name)}</b>${s.type === 'UT' ? ' <span class="muted small">UT</span>' : ''}</td>
          <td class="num">${v(s.amount_cr, (x) => `₹${fmt.n(Math.round(x))}`, 'Not part of tax devolution')}</td><td class="num">${v(s.share_pct, (x) => `${fmt.n(x, 2)}%`, 'Not part of tax devolution')}</td>
          <td class="num">${v(s.perHead, (x) => `₹${fmt.n(Math.round(x))}`)}</td>
          <td class="num">${v(s.gst_total_cr, (x) => `₹${fmt.n(x)}`)}</td><td class="num">${v(s.gstShare, (x) => `${fmt.n(x, 2)}%`)}</td>
          <td class="num">${v(s.gain, (x) => `<span class="${x >= 0 ? 'up' : 'down'}">${x >= 0 ? '+' : '−'}₹${fmt.n(Math.abs(x))}</span>`)}</td>
          <td class="num">${v(s.per100, (x) => `₹${fmt.n(Math.round(x))}`, 'Not part of tax devolution')}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="small muted" style="margin-top:10px">${esc(RATIO_NOTE)}</p>
      ${src(`${FISCAL_SRC.budget[0]} (${d.devoYears.map((y) => y.fy).join(', ')}); ${FISCAL_SRC.gst[0]} ${d.gstFy}`, FISCAL_SRC.gst[1])}`;
    const wire = () => {
      chart('cShare', { type: 'bar', data: { labels: byShare.map((s) => s.name), datasets: [
        { label: '% of India\'s GST collected', data: byShare.map((s) => +s.gstShare.toFixed(2)), backgroundColor: SERIES[0], borderRadius: 4, barThickness: 9 },
        { label: '% of tax devolution received', data: byShare.map((s) => s.cmp_share_pct), backgroundColor: SERIES[1], borderRadius: 4, barThickness: 9 }] },
      options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: {
        label: (c) => ` ${c.dataset.label}: ${fmt.n(c.raw, 2)}%`,
        afterBody: (it) => { const s = byShare[it[0].dataIndex]; return [`GST collected: ${crore(s.gst_total_cr)}`, `Taxes received: ${crore(s.cmp_amount_cr)}`]; } } } },
      scales: { x: axis((x) => `${x}%`), y: noGrid } } });
      chart('cHead', { type: 'bar', data: { labels: byHead.map((s) => s.name), datasets: [{ data: byHead.map((s) => Math.round(s.perHead)), backgroundColor: SERIES[2], borderRadius: 4, barThickness: 10 }] },
        options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ₹${fmt.n(c.raw)} per person · ${crore(byHead[c.dataIndex].amount_cr)} in all` } } }, scales: { x: axis((x) => `₹${fmt.n(x / 1000)}K`), y: noGrid } } });
      chart('cYears', { type: 'bar', data: { labels: d.devoYears.map((y) => y.fy), datasets: [{ data: d.devoYears.map((y) => +(y.total / 1e5).toFixed(2)), backgroundColor: SERIES[1], borderRadius: 4, barThickness: 34 }] },
        options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ₹${c.raw} lakh crore` } } }, scales: { x: noGrid, y: axis((x) => `₹${x}`) } } });
    };
    return { html, wire };
  }

  // State page card: what the Centre hands this state and what GST is collected here
  function stateFiscal(s, f) {
    if (!f || (!f.devolution.length && !f.gst.length)) return '';
    const dv = last(f.devolution); const g = f.gst.filter((x) => x.gst_total_cr != null).at(-1);
    const sg = last(f.gst);
    const same = g && f.devolution.find((x) => x.fy === g.fy);
    return `<div class="card reveal mb"><div class="card-h"><div><h3>🤝 Money between the Centre and ${esc(s.name)}</h3><p>₹ crore · <a href="#/fiscal">compare all states →</a></p></div></div>
      <div class="grid g-3" style="gap:14px">
        <div><div class="k-label">Taxes the Centre hands over ${dv ? esc(dv.fy) : ''}</div><div class="k-value" style="font-size:24px">${dv ? crore(dv.amount_cr) : '—'}</div>
          <div class="small muted">${dv ? `${fmt.n(dv.share_pct, 3)}% of all states' share (budget estimate)` : 'Union territories are not part of tax devolution; the Centre funds them through grants.'}</div></div>
        <div><div class="k-label">GST collected in ${esc(s.name)} ${g ? esc(g.fy) : ''}</div><div class="k-value" style="font-size:24px">${g ? crore(g.gst_total_cr) : '—'}</div>
          <div class="small muted">${g ? `${fmt.n((g.gst_total_cr / g.india_total) * 100, 2)}% of India · CGST ${crore(g.cgst_cr)}, SGST ${crore(g.sgst_cr)}, IGST ${crore(g.igst_cr)}` : 'Not published'}</div></div>
        <div><div class="k-label">SGST kept after IGST settlement ${sg ? esc(sg.fy) : ''}</div><div class="k-value" style="font-size:24px">${sg?.sgst_post_cr != null ? crore(sg.sgst_post_cr) : '—'}</div>
          <div class="small muted">${sg?.sgst_pre_cr != null ? `Collected ${crore(sg.sgst_pre_cr)} itself · ${sg.sgst_post_cr >= sg.sgst_pre_cr ? 'gained' : 'gave up'} ${crore(Math.abs(sg.sgst_post_cr - sg.sgst_pre_cr))} in the settlement` : ''}</div></div>
      </div>
      ${same ? `<p class="small" style="margin-top:14px">In ${esc(g.fy)}, ${esc(s.name)} received <b>₹${fmt.n(Math.round((same.amount_cr / g.gst_total_cr) * 100))}</b> in tax devolution for every <b>₹100</b> of GST collected in the state. <span class="muted" title="${esc(RATIO_NOTE)}">(rough guide ⓘ)</span></p>` : ''}
      ${f.devolution.length > 1 ? '<div class="chart-box sm" style="margin-top:12px"><canvas id="cDevo"></canvas></div>' : ''}
      ${src(`${FISCAL_SRC.budget[0]}; ${FISCAL_SRC.gst[0]}`, FISCAL_SRC.budget[1])}</div>`;
  }
  const wireStateFiscal = (f) => {
    if (!f || f.devolution.length < 2) return;
    chart('cDevo', { type: 'bar', data: { labels: f.devolution.map((x) => x.fy), datasets: [{ data: f.devolution.map((x) => Math.round(x.amount_cr)), backgroundColor: SERIES[1], borderRadius: 4, barThickness: 30 }] },
      options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${crore(c.raw)} · ${fmt.n(f.devolution[c.dataIndex].share_pct, 3)}% share` } } }, scales: { x: noGrid, y: axis((x) => `₹${fmt.n(x / 1000)}K Cr`) } } });
  };

  // ───────────────────────── Economy ─────────────────────────
  async function economy() {
    const d = await api('/api/economy');
    const g = last(d.gdp); const first = d.gdp[0];
    const withG = d.states.filter((s) => s.gsdp_lakh_cr != null);
    const tot = withG.reduce((a, s) => a + s.gsdp_lakh_cr, 0); const max = withG[0].gsdp_lakh_cr;
    const html = `
      <div class="page-head reveal"><div class="crumbs"><a href="#/">Dashboard</a> / Economy</div>
        <h1>📈 GDP & Growth</h1><p>GDP is the total value of everything India produces in a year. When it grows, jobs and incomes usually grow too. National figures are from the IMF World Economic Outlook and state figures from MoSPI.</p></div>
      <div class="grid kpis">
        ${kpi('🇮🇳', `GDP ${g.year}`, `${count(g.gdp_usd_bn / 1000, 2, '$')}<small>T</small>`, `${trend(delta(g.gdp_usd_bn, first.gdp_usd_bn))} since ${first.year}`, 'rgba(255,153,51,.15)')}
        ${kpi('🚀', `Real growth ${g.year}`, count(g.growth_pct, 1, '', '%'), 'Inflation-adjusted', 'rgba(61,214,140,.14)')}
        ${kpi('👤', `GDP per person ${g.year}`, count(g.per_capita_usd, 0, '$'), `${trend(delta(g.per_capita_usd, first.per_capita_usd))} since ${first.year}`, 'rgba(79,140,255,.15)')}
        ${kpi('🛒', `Inflation ${g.year}`, count(g.inflation_pct, 1, '', '%'), 'Consumer prices', 'rgba(242,166,0,.15)')}
      </div>
      <div class="grid g-2 mb">
        <div class="card reveal"><div class="card-h"><div><h3>Real GDP growth</h3><p>% per year · the 2020 dip is the COVID-19 lockdown</p></div></div><div class="chart-box"><canvas id="cGrowth"></canvas></div>${src(d.source.gdp, 'https://en.wikipedia.org/wiki/Economy_of_India')}</div>
        <div class="card reveal"><div class="card-h"><div><h3>Inflation</h3><p>Consumer price inflation, % per year</p></div></div><div class="chart-box"><canvas id="cInfl"></canvas></div>${src(d.source.gdp, 'https://en.wikipedia.org/wiki/Economy_of_India')}</div>
      </div>
      <div class="grid g-2 mb">
        <div class="card reveal"><div class="card-h"><div><h3>Economy by region</h3><p>Combined GSDP ${withG[0].gsdp_year}, ₹ lakh crore</p></div></div><div class="chart-box"><canvas id="cRegion"></canvas></div></div>
        <div class="card reveal"><div class="card-h"><div><h3>Fastest-growing large states</h3><p>Nominal GSDP growth ${withG[0].growth_year}, % (GSDP above ₹1 lakh crore)</p></div></div><div class="chart-box"><canvas id="cFast"></canvas></div></div>
      </div>
      <div class="section-title reveal"><div><h2>State-wise GDP table</h2><p>All 36 states and union territories · "—" = not published</p></div></div>
      <div class="table-wrap reveal"><table><thead><tr><th>#</th><th>State / UT</th><th>Region</th><th class="num">GSDP 2022-23 (₹ L Cr)</th><th class="num">Share</th><th class="num">Nominal growth</th><th class="num">Per capita (latest)</th><th class="num">Population 2011</th><th class="num">Literacy 2011</th></tr></thead><tbody>
        ${d.states.map((s, i) => `<tr onclick="location.hash='#/state/${s.code}'" style="animation-delay:${i * 12}ms"><td class="muted">${s.gsdp_lakh_cr != null ? i + 1 : ''}</td><td><b>${esc(s.name)}</b></td><td class="muted">${s.region}</td>
          <td class="num">${s.gsdp_lakh_cr == null ? NA() : bar((s.gsdp_lakh_cr / max) * 100, '#f47230', fmt.n(s.gsdp_lakh_cr, 2))}</td><td class="num">${v(s.gsdp_lakh_cr, (x) => fmt.pct((x / tot) * 100))}</td>
          <td class="num">${v(s.nominal_growth_pct, (x) => `<span class="${x >= 0 ? 'up' : 'down'}">${x}%</span>`)}</td><td class="num">${v(s.per_capita_inr, (x) => `${fmt.inr(x)} <span class="muted small">${s.per_capita_year}</span>`)}</td>
          <td class="num">${v(s.population_2011, (x) => fmt.compact(x))}</td><td class="num">${v(s.literacy_2011, (x) => `${x}%`)}</td></tr>`).join('')}
      </tbody></table></div>${src('MoSPI / RBI Handbook of Statistics on Indian States; Census 2011', 'https://en.wikipedia.org/wiki/List_of_Indian_states_and_union_territories_by_GDP')}`;
    const wire = () => {
      chart('cGrowth', { type: 'bar', data: { labels: d.gdp.map((x) => x.year), datasets: [{ data: d.gdp.map((x) => x.growth_pct), backgroundColor: d.gdp.map((x) => (x.growth_pct < 0 ? SERIES[7] : SERIES[2])), borderRadius: 4, barThickness: 18 }] },
        options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${c.raw}% real growth` } } }, scales: { x: noGrid, y: axis((x) => `${x}%`) } } });
      chart('cInfl', { type: 'line', data: { labels: d.gdp.map((x) => x.year), datasets: [{ data: d.gdp.map((x) => x.inflation_pct), borderColor: SERIES[3], backgroundColor: (c) => grad(c, SERIES[3]), fill: true, tension: 0.35, borderWidth: 2, pointRadius: 0, pointHoverRadius: 6 }] },
        options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${c.raw}% inflation` } } }, scales: { x: noGrid, y: axis((x) => `${x}%`) } } });
      chart('cRegion', { type: 'bar', data: { labels: d.regions.map((r) => r.region), datasets: [{ data: d.regions.map((r) => r.gsdp), backgroundColor: SERIES[0], borderRadius: 4, barThickness: 34 }] },
        options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ₹${c.raw} lakh crore · ${d.regions[c.dataIndex].seats} MPs` } } }, scales: { x: noGrid, y: axis((x) => `₹${x}`) } } });
      const fast = withG.filter((s) => s.gsdp_lakh_cr > 1 && s.nominal_growth_pct != null).sort((a, b) => b.nominal_growth_pct - a.nominal_growth_pct).slice(0, 10);
      chart('cFast', { type: 'bar', data: { labels: fast.map((s) => s.name), datasets: [{ data: fast.map((s) => s.nominal_growth_pct), backgroundColor: SERIES[5], borderRadius: 4, barThickness: 14 }] },
        options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${c.raw}% nominal growth` } } }, scales: { x: axis((x) => `${x}%`), y: noGrid } } });
    };
    return { html, wire };
  }

  // ───────────────────────── Trade ─────────────────────────
  async function trade() {
    const d = await api('/api/trade');
    const t = last(d.fy); const tp = prev(d.fy);
    const maxP = Math.max(...d.partners.map((p) => p.total_bn));
    const topExp = [...d.partners].sort((a, b) => b.exports_bn - a.exports_bn).slice(0, 10);
    const topImp = [...d.partners].sort((a, b) => b.imports_bn - a.imports_bn).slice(0, 10);
    const bal = t.total_exports - t.total_imports;
    const html = `
      <div class="page-head reveal"><div class="crumbs"><a href="#/">Dashboard</a> / Trade</div>
        <h1>🚢 Imports & Exports</h1><p>What India sells to the world, what it buys, and who it trades with. Exports bring in foreign income and jobs. Imports supply energy, electronics and raw materials that industry needs. Figures are from the Ministry of Commerce & Industry.</p></div>
      <div class="grid kpis">
        ${kpi('📤', `Goods exports FY ${t.year}`, `${count(t.merch_exports, 1, '$')}<small>B</small>`, `${trend(delta(t.merch_exports, tp.merch_exports))} vs ${tp.year}`, 'rgba(37,125,224,.15)')}
        ${kpi('📥', `Goods imports FY ${t.year}`, `${count(t.merch_imports, 1, '$')}<small>B</small>`, `${trend(delta(t.merch_imports, tp.merch_imports))} vs ${tp.year}`, 'rgba(244,114,48,.15)')}
        ${kpi('💻', `Services exports FY ${t.year}`, `${count(t.services_exports, 1, '$')}<small>B</small>`, `IT, consulting, travel · ${trend(delta(t.services_exports, tp.services_exports))}`, 'rgba(0,184,148,.15)')}
        ${kpi('⚖️', 'Overall trade balance', `${count(Math.abs(bal), 1, bal < 0 ? '−$' : '+$')}<small>B</small>`, `Services surplus $${fmt.n(t.services_exports - t.services_imports, 1)}B offsets part of the goods deficit`, 'rgba(242,166,0,.15)')}
      </div>
      <div class="grid g-2 mb">
        <div class="card reveal"><div class="card-h"><div><h3>Trade over time</h3><p>Goods + services, US$ billion, calendar year</p></div></div><div class="chart-box"><canvas id="cCal"></canvas></div>${src('Ministry of Commerce & Industry', 'https://en.wikipedia.org/wiki/Foreign_trade_of_India')}</div>
        <div class="card reveal"><div class="card-h"><div><h3>Goods vs services, last 3 financial years</h3><p>US$ billion</p></div></div><div class="chart-box"><canvas id="cFy"></canvas></div>${src(d.source.trade, 'https://en.wikipedia.org/wiki/List_of_largest_trading_partners_of_India')}</div>
      </div>
      <div class="grid g-2 mb">
        <div class="card reveal"><div class="card-h"><div><h3>Where India sells most</h3><p>Top 10 export destinations, FY 2025-26, US$ billion</p></div></div><div class="chart-box"><canvas id="cExp"></canvas></div></div>
        <div class="card reveal"><div class="card-h"><div><h3>Where India buys most</h3><p>Top 10 import sources, FY 2025-26, US$ billion</p></div></div><div class="chart-box"><canvas id="cImp"></canvas></div></div>
      </div>
      <div class="card reveal"><div class="card-h"><div><h3>🌍 Top 25 trading partners (goods)</h3><p>Bar shows exports (blue) vs imports (orange) · FY 2025-26, US$ billion</p></div>
        <div class="legend"><span><i style="background:${SERIES[0]}"></i>Exports</span><span><i style="background:${SERIES[1]}"></i>Imports</span></div></div>
        ${d.partners.map((p) => `<div class="partner-row"><span class="muted" style="font-weight:800">${p.rank}</span><div><b>${esc(p.country)}</b><div class="small muted">Total $${fmt.n(p.total_bn, 1)}B · ${p.balance_bn >= 0 ? '<span class="up">surplus</span>' : '<span class="down">deficit</span>'} $${fmt.n(Math.abs(p.balance_bn), 1)}B</div></div>
          <div class="diverge" style="width:${(p.total_bn / maxP) * 100}%"><div style="width:${(p.exports_bn / p.total_bn) * 100}%;background:${SERIES[0]}"></div><div style="flex:1;background:${SERIES[1]}"></div></div>
          <span class="small num" style="text-align:right">$${p.exports_bn} / $${p.imports_bn}</span></div>`).join('')}
        ${src(d.source.trade, 'https://en.wikipedia.org/wiki/List_of_largest_trading_partners_of_India')}</div>`;
    const ln = (label, data, i) => ({ label, data, borderColor: SERIES[i], backgroundColor: SERIES[i], tension: 0.35, borderWidth: 2, pointRadius: 0, pointHoverRadius: 6 });
    const hbar = (id, rows, key, color) => chart(id, { type: 'bar', data: { labels: rows.map((r) => r.country), datasets: [{ data: rows.map((r) => r[key]), backgroundColor: color, borderRadius: 4, barThickness: 14 }] },
      options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` $${c.raw} billion` } } }, scales: { x: axis((x) => `$${x}B`), y: noGrid } } });
    const wire = () => {
      const cal = d.calendar.filter((x) => x.year >= 2010);
      chart('cCal', { type: 'line', data: { labels: cal.map((y) => y.year), datasets: [ln('Exports', cal.map((y) => y.exports_bn), 0), ln('Imports', cal.map((y) => y.imports_bn), 1)] },
        options: { maintainAspectRatio: false, plugins: { legend: { position: 'top', align: 'end' }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: $${c.raw}B` } } }, scales: { x: noGrid, y: axis((x) => `$${x}B`) } } });
      chart('cFy', { type: 'bar', data: { labels: d.fy.map((y) => y.year), datasets: [
        { label: 'Goods exports', data: d.fy.map((y) => y.merch_exports), backgroundColor: SERIES[0], borderRadius: 4 },
        { label: 'Goods imports', data: d.fy.map((y) => y.merch_imports), backgroundColor: SERIES[1], borderRadius: 4 },
        { label: 'Services exports', data: d.fy.map((y) => y.services_exports), backgroundColor: SERIES[2], borderRadius: 4 },
        { label: 'Services imports', data: d.fy.map((y) => y.services_imports), backgroundColor: SERIES[3], borderRadius: 4 }] },
      options: { maintainAspectRatio: false, plugins: { legend: { position: 'top', align: 'end' }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: $${c.raw}B` } } }, scales: { x: noGrid, y: axis((x) => `$${x}B`) } } });
      hbar('cExp', topExp, 'exports_bn', SERIES[0]); hbar('cImp', topImp, 'imports_bn', SERIES[1]);
    };
    return { html, wire };
  }

  // ───────────────────────── Investments ─────────────────────────
  async function investments() {
    const d = await api('/api/investments');
    const cats = ['All', ...new Set(d.schemes.map((s) => s.category))];
    const total = d.ministries.reduce((a, m) => a + m.crore, 0);
    const top = d.ministries.slice(0, 15);
    const f = last(d.fdi);
    const scheme = (s) => `<a class="card hover scheme reveal" href="${esc(s.url)}" target="_blank" rel="noopener">
      <div class="s-top"><div class="s-ico">${s.icon}</div><div><h4>${esc(s.name)}</h4><div class="min">${esc(s.ministry)} · since ${s.launched}</div></div></div>
      <div><span class="tag">${esc(s.category)}</span></div>
      <p>${esc(s.description)}</p>
      <div class="metric"><span>Live figures on the official portal</span><b>Open ↗</b></div></a>`;
    const html = `
      <div class="page-head reveal"><div class="crumbs"><a href="#/">Dashboard</a> / Investments</div>
        <h1>🏗️ Government Spending, Investment & Schemes</h1><p>Where the Union Government plans to spend money in 2025-26, how much foreign investment stays in India, and the flagship programmes behind roads, homes, water and health. Every scheme links to its official dashboard for live progress figures.</p></div>
      <div class="grid kpis">
        ${kpi('🏛️', 'Union Budget 2025-26', `${count(total / 1e5, 1, '₹')}<small>L Cr</small>`, `Across ${d.ministries.length} ministries & departments (BE)`, 'rgba(255,153,51,.15)')}
        ${kpi('🛡️', `Largest: ${esc(d.ministries[0].ministry)}`, `${count(d.ministries[0].share_pct, 1, '', '%')}`, 'Includes interest payments & transfers to states', 'rgba(79,140,255,.15)')}
        ${kpi('💹', `Net FDI FY ${f.year}`, `${count(f.net_bn, 2, '$')}<small>B</small>`, 'Gross inflows minus repatriation & outward FDI', 'rgba(61,214,140,.14)')}
        ${kpi('📋', 'Flagship programmes', count(d.schemes.length), 'Linked to official dashboards', 'rgba(106,76,226,.16)')}
      </div>
      <div class="grid g-21 mb">
        <div class="card reveal"><div class="card-h"><div><h3>Where the Union Budget goes (2025-26)</h3><p>Top 15 ministries, ₹ thousand crore (budget estimates)</p></div></div><div class="chart-box lg"><canvas id="cMin"></canvas></div>${src(d.source.budget, 'https://www.indiabudget.gov.in')}</div>
        <div class="card reveal"><div class="card-h"><div><h3>Net foreign direct investment</h3><p>US$ billion, financial year (RBI)</p></div></div><div class="chart-box"><canvas id="cFdi"></canvas></div>
          <p class="small muted" style="margin-top:10px">Net FDI is what's left after foreign firms take money out (repatriation) and Indian firms invest abroad. Gross inflows are much larger.</p>${src(d.source.fdi, 'https://en.wikipedia.org/wiki/Foreign_direct_investment_in_India')}</div>
      </div>
      <div class="section-title reveal"><div><h2>Flagship programmes</h2><p>What each does · tap a card for live official figures</p></div>
        <div class="seg" id="catSeg">${cats.map((c, i) => `<button data-c="${c}" class="${i === 0 ? 'on' : ''}">${c}</button>`).join('')}</div></div>
      <div class="grid g-3" id="schemeGrid">${d.schemes.map(scheme).join('')}</div>`;
    const wire = (root) => {
      chart('cMin', { type: 'bar', data: { labels: top.map((m) => m.ministry), datasets: [{ data: top.map((m) => Math.round(m.crore / 1000)), backgroundColor: SERIES[1], borderRadius: 4, barThickness: 14 }] },
        options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ₹${fmt.n(top[c.dataIndex].crore)} crore · ${top[c.dataIndex].share_pct}% of total` } } }, scales: { x: axis((x) => `₹${fmt.n(x)}K Cr`), y: { ...noGrid, ticks: { font: { size: 11 } } } } } });
      chart('cFdi', { type: 'bar', data: { labels: d.fdi.map((x) => x.year), datasets: [{ data: d.fdi.map((x) => x.net_bn), backgroundColor: SERIES[2], borderRadius: 4, barThickness: 30 }] },
        options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` $${c.raw} billion net` } } }, scales: { x: noGrid, y: axis((x) => `$${x}B`) } } });
      $('#catSeg', root).addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        $$('#catSeg button', root).forEach((x) => x.classList.toggle('on', x === b));
        $('#schemeGrid', root).innerHTML = d.schemes.filter((s) => b.dataset.c === 'All' || s.category === b.dataset.c).map(scheme).join('');
        JD.animate($('#schemeGrid', root));
      });
    };
    return { html, wire };
  }

  // ───────────────────────── About ─────────────────────────
  async function about() {
    const [{ sources, fetchedAt }, sum] = await Promise.all([api('/api/sources'), api('/api/summary')]);
    const html = `
      <div class="page-head reveal"><div class="crumbs"><a href="#/">Dashboard</a> / Sources</div>
        <h1>📚 Sources & Method</h1><p>Every figure in NetaLekha comes from an official or cited public source, downloaded on <b>${fyDate(fetchedAt)}</b> and stored in a free, open SQLite database you can download below. Nothing is estimated or generated. Where a source publishes nothing, the page shows "—".</p></div>
      <div class="grid g-2 mb">
        <div class="card reveal"><div class="card-h"><div><h3>📊 Coverage</h3><p>How much of each dataset is available</p></div></div>
          <div class="stat-list">
            <div class="stat-row"><div class="top"><span>Sitting MPs (sansad.in)</span><b>${sum.mp.total} / ${sum.totalSeats}</b></div><div class="track"><div class="fill" data-w="${(sum.mp.total / sum.totalSeats) * 100}" style="background:var(--good)"></div></div><div class="note">${sum.vacant.length} seats vacant: ${sum.vacant.map((x) => esc(x.constituency)).join(', ')}</div></div>
            <div class="stat-row"><div class="top"><span>Affidavits (ADR/MyNeta)</span><b>${sum.mp.with_affidavit} / ${sum.mp.total}</b></div><div class="track"><div class="fill" data-w="${(sum.mp.with_affidavit / sum.mp.total) * 100}" style="background:var(--saffron)"></div></div><div class="note">MyNeta deliberately obscures some rows from automated reading, and by-election winners aren't in its 2024 table. Each profile links to MyNeta.</div></div>
            <div class="stat-row"><div class="top"><span>Attendance & activity (PRS)</span><b>${sum.mp.with_attendance} / ${sum.mp.total}</b></div><div class="track"><div class="fill" data-w="${(sum.mp.with_attendance / sum.mp.total) * 100}" style="background:var(--blue)"></div></div><div class="note">Ministers and the Speaker do not sign the attendance register, so PRS publishes no figure for them.</div></div>
          </div></div>
        <div class="card reveal"><div class="card-h"><div><h3>🧮 Activity score (0–100)</h3><p>Computed only from PRS figures</p></div></div>
          <div class="stat-list">
            ${[['Attendance %', 40], ['Debates (full marks at 2× national average)', 25], ['Questions (full marks at 2× national average)', 25], ['Private member bills (full marks at 2)', 10]].map(([l, w]) => `<div class="stat-row"><div class="top"><span>${l}</span><b>${w}%</b></div><div class="track"><div class="fill" data-w="${w * 2.5}" style="background:var(--saffron)"></div></div></div>`).join('')}
          </div>
          <p class="small muted" style="margin-top:16px">Grades: A+ ≥ 75 · A ≥ 60 · B ≥ 45 · C ≥ 30 · D &lt; 30. The score measures visible parliamentary activity, not constituency work or the merit of an MP's politics.</p></div>
      </div>
      <div class="card reveal mb"><div class="card-h"><div><h3>🤝 Credits, licence & corrections</h3><p>NetaLekha is an independent citizen project</p></div></div>
        <ul class="credits">
          <li><b>Not official.</b> NetaLekha is not affiliated with the Parliament of India, the Government of India, PRS Legislative Research or ADR. Each figure belongs to the publisher named next to it.</li>
          <li><b>Attendance, questions and debates:</b> PRS Legislative Research (MP Track). <b>Affidavits:</b> ADR / MyNeta, from the affidavits filed with the Election Commission of India. <b>Members and photographs:</b> sansad.in. <b>MPLADS:</b> MoSPI (MPLADS-eSAKSHI).</li>
          <li><b>Economy tables:</b> Wikipedia (citing MoSPI, RBI, IMF and the Union Budget), reused under <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>. Data from data.gov.in is used under the Government Open Data License – India.</li>
          <li><b>Our own calculations:</b> the activity score, grades and rankings are NetaLekha's, computed only from PRS figures. Declared criminal cases are pending cases the MP listed in their own affidavit, not convictions.</li>
          <li><b>Code:</b> open source under the MIT licence. <b>Spotted a mistake?</b> <a href="https://github.com/shridharbennisur/netalekha/issues" target="_blank" rel="noopener">Report an error</a> and it will be checked against the source.</li>
        </ul></div>
      <div class="card reveal mb"><div class="card-h"><div><h3>⬇️ Download the data</h3><p>Everything on this site, free to reuse with credit to the original sources</p></div></div>
        <div class="dl-row"><a class="btn" href="/download/netalekha.db" download>SQLite database</a><a class="btn" href="/download/dataset.json" download>Dataset (JSON)</a></div>
        <p class="small muted" style="margin-top:12px">Open the database with DB Browser for SQLite, Datasette or <code>sqlite3</code>. The code that builds it is open source.</p></div>
      <div class="section-title reveal"><div><h2>Sources</h2></div></div>
      <div class="grid g-3">${sources.map((s) => `<a class="card hover reveal" href="${esc(s.url)}" target="_blank" rel="noopener"><h4 style="font-size:15px">${esc(s.publisher)}</h4><p class="small muted" style="margin-top:6px">${esc(s.dataset)}</p><p class="small" style="margin-top:10px;color:var(--saffron)">${esc(s.url.replace('https://', ''))} ↗</p></a>`).join('')}</div>`;
    return { html };
  }

  // ───────────────────────── MP pay, perks & tax ─────────────────────────
  async function pay(params) {
    const H = params?.house === 'RS' ? 'RS' : 'LS';
    const d = await api(`/api/pay?house=${H}`);
    const RS = H === 'RS'; const N = RS ? d.members : d.seats;
    const E = d.entitlements;
    const monthly = E.filter((e) => e.kind === 'monthly');
    const mplads = E.find((e) => e.kind === 'constituency');
    const pension = E.find((e) => e.kind === 'pension');
    const yearAll = d.monthlyFixed * 12 * N;
    const t = d.tax;
    const srcLink = (e) => `<a href="${esc(e.source_url)}" target="_blank" rel="noopener" title="${esc(e.source_title)}">${esc(e.source_title.split(' — ')[0].split(',')[0])} ↗</a>`;
    const row = (e) => `<tr><td><b>${esc(e.item)}</b>${e.text ? `<div class="small muted">${esc(e.text)}</div>` : ''}</td>
      <td class="num">${e.amount_inr != null ? `<b>${rs(e.amount_inr)}</b><div class="small muted">${esc(e.unit || '')}</div>` : '<span class="muted">in kind</span>'}</td>
      <td class="num">${e.was_inr != null ? rs(e.was_inr) : '<span class="muted">—</span>'}</td>
      <td class="small">${esc(e.tax || '')}</td><td class="small">${srcLink(e)}</td></tr>`;
    const group = (title, kinds) => `<tr class="grp"><td colspan="5">${title}</td></tr>${E.filter((e) => kinds.includes(e.kind)).map(row).join('')}`;
    // Output per rupee: questions + debates per ₹10 lakh of fixed pay since joining
    // Rajya Sabha: PRS counts questions across all terms, pay covers this term → first-term members only
    const val = d.value.filter((r) => !RS || r.terms === 1).map((r) => ({ ...r, perQ: r.questions ? r.paid / r.questions : null, out: ((r.questions || 0) + (r.debates || 0)) / (r.paid / 1e6) }));

    const html = `
      <div class="page-head reveal"><div class="crumbs"><a href="#/">Dashboard</a> / MP Pay, Perks & Tax</div>
        <h1>💸 MP Pay, Perks &amp; Tax</h1>
        <p class="lead">What every Member of Parliament is paid from public money, the free services they get, what they declared about their own income and tax dues, and how their work in Parliament compares with their pay.</p>
        <p>Every MP, in the Lok Sabha and the Rajya Sabha, gets the same pay and perks, set by the Salary, Allowances and Pension of Members of Parliament Act, 1954. The rates below are quoted from the Gazette of India and the Lok Sabha handbook. Tax returns and tax dues are what each MP swore in ${RS ? 'the affidavit for their latest Rajya Sabha election' : 'their 2024 election affidavit'}.</p>
        <div style="margin-top:14px">${houseSwitch('pay', H)}</div></div>

      <div class="grid kpis">
        ${kpi('💵', 'Fixed pay per MP, every month', `₹${count(d.monthlyFixed / 1e5, 2)}<small> lakh</small>`, 'Salary + constituency + office allowances', 'rgba(255,153,51,.15)')}
        ${kpi('📆', 'Per MP, every year', `₹${count((d.monthlyFixed * 12) / 1e5, 2)}<small> lakh</small>`, 'Before daily allowance, travel & housing', 'rgba(79,140,255,.15)')}
        ${kpi('🏛️', `All ${N} ${HOUSE[H]} MPs, a year`, `₹${count(yearAll / 1e7, 1)}<small> crore</small>`, `Fixed pay only (${HOUSE[RS ? 'LS' : 'RS']} not included)`, 'rgba(106,76,226,.16)')}
        ${kpi('🏗️', `MPLADS for each ${RS ? 'member' : 'constituency'}`, `₹${count(mplads.amount_inr / 1e7, 0)}<small> crore / yr</small>`, `₹${fmt.n((mplads.amount_inr * N) / 1e7)} crore a year across ${N} ${RS ? 'members' : 'seats'} — for works, not salary`, 'rgba(0,184,148,.15)')}
        ${kpi('🧾', 'MPs declaring income-tax dues', count(t.it_dues_n), `of ${t.with_detail} detailed affidavits · ${rs(t.it_dues_sum)} in all${t.it_contested_n ? ` · ${t.it_contested_n} under appeal` : ''}`, 'rgba(236,70,71,.14)')}
        ${kpi('📄', 'Median income in tax returns', d.itrMedian == null ? '—' : `₹${count(d.itrMedian / 1e5, 1)}<small> lakh</small>`, `Latest return (self), ${t.itr_n} MPs`, 'rgba(242,166,0,.15)')}
      </div>

      <div class="grid g-12 mb">
        <div class="card reveal"><div class="card-h"><div><h3>Where the ₹${fmt.n(d.monthlyFixed)} a month goes</h3><p>Fixed monthly payments, official rates from 1 April 2023</p></div></div>
          ${monthly.map((e, i) => `<div class="pay-part"><span>${esc(e.item)}</span><b>${rs(e.amount_inr)}</b><div class="track"><div class="fill" data-w="${(e.amount_inr / d.monthlyFixed) * 100}" style="background:${SERIES[i]}"></div></div></div>`).join('')}
          <p class="small muted">Only the salary is taxed as income. The daily allowance and constituency allowance are tax-free under section 10(17) of the Income-tax Act. The office allowance pays for staff and stationery.</p>
          <div class="facts" style="margin-top:16px">
            <div class="fact"><span class="fi">🪑</span>Daily allowance: <b>₹2,500</b> for each day on Parliament or committee duty. It is paid only if the MP signs the attendance register.</div>
            <div class="fact"><span class="fi">👴</span>After leaving office: a pension of <b>${rs(pension.amount_inr)} a month</b>, ${esc(pension.text)}.</div>
          </div>
          ${src('Gazette of India G.S.R. 188(E) & 204(E)–206(E), March 2025', 'https://egazette.gov.in/WriteReadData/2025/262026.pdf')}</div>
        <div class="card reveal"><div class="card-h"><div><h3>Income declared in tax returns</h3><p>Latest income-tax return of the MP (self), from their ${RS ? 'latest Rajya Sabha' : '2024'} affidavit</p></div></div>
          <div class="chart-box"><canvas id="cItr"></canvas></div>
          <p class="small muted">${t.itr_n} MPs declared a return. This is their total income from every source (business, rent, farming, earlier pay), not just their MP salary.</p>
          ${src('Affidavits via ADR / MyNeta', MYNETA(H))}</div>
      </div>

      <div class="card reveal mb" style="padding:0;overflow:hidden">
        <div class="card-h" style="padding:20px 22px 0"><div><h3>📜 Everything an MP is entitled to</h3><p>Cash, one-time grants and free services · “Before” = rate until 31 March 2023</p></div></div>
        <div class="table-wrap" style="border:0;border-radius:0"><table class="pay-table"><thead><tr><th>Entitlement</th><th class="num">Amount</th><th class="num">Before</th><th>Tax treatment</th><th>Source</th></tr></thead><tbody>
          ${group('💵 Paid every month', ['monthly'])}${group('🪑 Paid per day of duty', ['daily'])}${group('🛋️ One-time, per term', ['one_time'])}
          ${group('✈️ Free travel, housing & services', ['in_kind'])}${group('👴 After leaving office', ['pension'])}${group('🏗️ For the constituency (not personal income)', ['constituency'])}
        </tbody></table></div>
      </div>

      <div class="card reveal mb"><div class="card-h"><div><h3>🧾 MPs who declared unpaid government dues</h3><p>${t.govt_dues_n} MPs declared tax or other government dues, and ${t.disputed_n} declared liabilities under dispute</p></div>
          <a class="btn" href="#/mps?taxdues=1&house=${H}" style="padding:8px 12px">Filter MPs</a></div>
        ${d.dues.length ? `<div class="table-wrap"><table><thead><tr><th>Member</th><th class="num">Income-tax dues</th><th class="num">All govt dues</th><th>What is owed</th><th class="num">Under dispute</th></tr></thead><tbody>
          ${d.dues.map((m) => { const parts = Object.entries(JSON.parse(m.dues || '{}')).filter(([, x]) => x > 0).map(([k, x]) => `${k.replace(/_/g, ' ')} ${rs(x)}`); return `<tr data-id="${m.id}">
            <td><div class="who">${avatar(m.name, m.color, 'avatar', m.photo && `/photo/${m.id}`)}<div><div class="n">${esc(m.name)}</div><div class="c">${esc(m.party)} · ${esc(seatOf({ ...m, house: H }))}</div></div></div></td>
            <td class="num">${m.income_tax_dues_inr ? `<b class="down">${rs(m.income_tax_dues_inr)}</b>${m.it_dues_contested ? '<div class="small muted">contested by MP</div>' : ''}` : '<span class="muted">Nil</span>'}</td>
            <td class="num">${m.govt_dues_inr ? rs(m.govt_dues_inr) : '<span class="muted">Nil</span>'}</td>
            <td class="small muted" style="max-width:340px">${esc(parts.join(' · ')) || '—'}${Object.values(JSON.parse(m.dues_notes || '{}')).map((n) => `<div class="dnote">“${esc(n)}”</div>`).join('')}</td>
            <td class="num">${m.disputed_inr ? rs(m.disputed_inr) : '<span class="muted">Nil</span>'}</td></tr>`; }).join('')}
          </tbody></table></div>` : '<p class="muted">No MP declared government dues.</p>'}
        <p class="small muted" style="margin-top:12px">${duesNote(H)} Covers the ${t.with_detail} MPs whose full affidavit is in this dataset.</p>${src('Affidavits via ADR / MyNeta', MYNETA(H))}</div>

      <div class="card reveal mb"><div class="card-h"><div><h3>🔁 Pay compared with work in Parliament</h3><p>Fixed pay received so far, set against attendance, questions and debates. Every MP is paid the same, so this shows who has done more in Parliament for it.</p></div>
          <div class="seg" id="valSeg"><button data-s="best" class="on">Most active per rupee</button><button data-s="worst">Least active per rupee</button></div></div>
        <div class="table-wrap"><table><thead><tr><th>#</th><th>Member</th><th class="num">Paid since ${RS ? 'this term began' : 'joining'} (≈)</th><th class="num">Attendance</th><th class="num">Questions</th><th class="num">Debates</th><th class="num">Pay per question</th></tr></thead><tbody id="valBody"></tbody></table></div>
        <div style="text-align:center;margin-top:12px"><button class="btn" id="valMore">Show all ${val.length}</button></div>
        <p class="small muted" style="margin-top:12px">Ranked by questions + debates per ₹10 lakh of fixed pay, up to ${fyDate(d.asOf)}. ${RS ? 'Only first-term members are ranked, because PRS counts a re-elected member\'s questions across all their terms. ' : ''}Ministers and presiding officers are left out because they don't ask questions or sign the register. Parliament is only part of an MP's job: committee and constituency work isn't counted here.</p>
        ${src('PRS MP Track · pay from Gazette of India', RS ? 'https://prsindia.org/mptrack/rajya-sabha' : 'https://prsindia.org/mptrack/18th-lok-sabha')}</div>`;

    const wire = (root) => {
      chart('cItr', { type: 'bar', data: { labels: d.itrBands.map((b) => b.band), datasets: [{ data: d.itrBands.map((b) => b.n), backgroundColor: SERIES[0], borderRadius: 4, borderSkipped: 'start', barThickness: 28 }] },
        options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${c.raw} MPs` } } }, scales: { x: noGrid, y: axis((x) => `${x}`) } } });
      let mode = 'best'; let showAll = false;
      const draw = () => {
        const rows = [...val].sort((a, b) => (mode === 'best' ? b.out - a.out : a.out - b.out)).slice(0, showAll ? val.length : 15);
        $('#valBody', root).innerHTML = rows.map((m, i) => `<tr data-id="${m.id}"><td class="muted">${i + 1}</td>
          <td><div class="who">${avatar(m.name, m.color, 'avatar', m.photo && `/photo/${m.id}`)}<div><div class="n">${esc(m.name)}</div><div class="c">${esc(m.party)} · ${esc(seatOf({ ...m, house: H }))}</div></div></div></td>
          <td class="num">${rs(m.paid)}</td><td class="num">${bar(m.attendance_pct, scoreColor(m.attendance_pct), fmt.pct(m.attendance_pct, 0))}</td>
          <td class="num">${fmt.n(m.questions)}</td><td class="num">${fmt.n(m.debates)}</td><td class="num">${m.perQ ? rs(Math.round(m.perQ)) : '<span class="down">no questions</span>'}</td></tr>`).join('');
        JD.animate($('#valBody', root)); $$('#valBody .fill', root).forEach((x) => { x.style.width = `${x.dataset.w}%`; });
        $('#valMore', root).textContent = showAll ? 'Show top 15' : `Show all ${val.length}`;
      };
      $('#valSeg', root).addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; $$('#valSeg button', root).forEach((x) => x.classList.toggle('on', x === b)); mode = b.dataset.s; draw(); });
      $('#valMore', root).addEventListener('click', () => { showAll = !showAll; draw(); });
      root.addEventListener('click', (e) => { const tr = e.target.closest('tr[data-id]'); if (tr) location.hash = `#/mp/${tr.dataset.id}`; });
      draw();
    };
    return { html, wire };
  }

  // ───────────────────────── How your MP works ─────────────────────────
  async function how(params) {
    const H = params?.house === 'RS' ? 'RS' : 'LS';
    const d = await api(`/api/how?house=${H}`);
    const RS = H === 'RS'; const N = RS ? d.members : d.seats;
    d.mps = d.mps || [];
    const T = d.TOTALS;
    const pct = (x) => fmt.n((x / T.allocated_cr) * 100, 0);
    const avgFor = { debates: `Average MP so far: <b>${d.avg.debates}</b> debates`, questions: `Average MP so far: <b>${d.avg.questions}</b> questions`, attendance: `Average attendance so far: <b>${d.avg.attendance}%</b>` };
    const funnel = [
      ['Money allotted to MPs', T.allocated_cr, null, '#257de0'],
      ['Works recommended by MPs', T.recommended_cr, T.recommended_n, '#6a4ce2'],
      ['Works sanctioned by districts', T.sanctioned_cr, T.sanctioned_n, '#f47230'],
      ['Money actually paid out', T.spent_cr, null, '#00b894'],
      ['Works completed (value)', T.completed_cr, T.completed_n, '#008a17'],
    ];
    const html = `
      <div class="page-head reveal"><div class="crumbs"><a href="#/">Dashboard</a> / How your MP works</div>
        <h1>🧭 How your MP works for you</h1>
        <p>${RS ? 'A Rajya Sabha MP is elected by the state assembly (or nominated by the President) and speaks for the state as a whole. They do the same three jobs and get the same MPLADS fund, which they can spend anywhere in their state.' : 'Your Lok Sabha MP has three jobs, and one fund to spend on your area.'} Here is what they are, what the rules say, and how much of the money has reached the ground so far${RS ? ' for sitting Rajya Sabha members' : ' in the 18th Lok Sabha'}.</p>
        <div style="margin-top:14px">${houseSwitch('how', H)}</div></div>

      <div class="section-title reveal"><div><h2>An MP's three jobs</h2><p>Every one of the ${N} ${HOUSE[H]} MPs does these. Each MP's report card shows how they did.</p></div></div>
      <div class="grid jobs mb">${d.JOBS.map((j, i) => `<div class="card job reveal" style="transition-delay:${i * 60}ms"><div class="job-ico">${j.icon}</div><h3>${esc(j.title)}</h3><p>${esc(j.text)}</p><div class="job-m">${avgFor[j.metric]}</div></div>`).join('')}</div>
      <div class="card reveal mb note-card"><b>💡 Who to go to for what</b>
        <p>Most everyday services, such as police, state roads, hospitals, water supply and ration cards, are run by the state government and local bodies. For those, your <b>MLA</b>, <b>municipal councillor</b> or <b>gram panchayat</b> is usually the quickest door. Your MP's levers are Parliament, central government schemes and the MPLADS fund below.</p></div>

      <div class="section-title reveal"><div><h2>${RS ? 'Their development fund' : 'Your constituency\'s fund'}: MPLADS</h2><p>The Members of Parliament Local Area Development Scheme, run by the Ministry of Statistics & Programme Implementation since 1993.</p></div></div>
      <div class="grid kpis">
        ${kpi('🏗️', 'Fund for each MP', `₹${count(d.ANNUAL / 1e7, 0)}<small> crore / year</small>`, 'For works the MP recommends, not salary', 'rgba(0,184,148,.15)')}
        ${kpi('🗺️', RS ? `All ${N} Rajya Sabha MPs` : `All ${N} constituencies`, `₹${count((d.ANNUAL * N) / 1e7, 0)}<small> crore / year</small>`, `${HOUSE[H]} only`, 'rgba(79,140,255,.15)')}
        ${kpi('📝', `Works recommended (${RS ? 'sitting RS' : '18th LS'})`, count(T.recommended_n), `₹${fmt.n(T.recommended_cr, 0)} crore · ${pct(T.recommended_cr)}% of money allotted`, 'rgba(106,76,226,.16)')}
        ${kpi('✅', 'Works completed', count(T.completed_n), `${fmt.n((T.completed_n / T.recommended_n) * 100, 0)}% of works recommended`, 'rgba(61,214,140,.14)')}
      </div>

      <div class="grid g-12 mb">
        <div class="card reveal"><div class="card-h"><div><h3>From money allotted to works on the ground</h3><p>${RS ? 'All sitting Rajya Sabha MPs' : 'All 18th Lok Sabha MPs'}, ₹ crore · as on ${fyDate(T.as_of)}</p></div></div>
          ${funnel.map(([l, v, n, c]) => `<div class="pay-part"><span>${l}${n ? ` <span class="muted small">· ${fmt.n(n)} works</span>` : ''}</span><b>₹${fmt.n(v, 0)} Cr <span class="muted small">${pct(v)}%</span></b><div class="track"><div class="fill" data-w="${(v / T.allocated_cr) * 100}" style="background:${c}"></div></div></div>`).join('')}
          <p class="small muted">Out of every ₹100 allotted, MPs have earmarked about ₹${pct(T.recommended_cr)} for works and about ₹${pct(T.spent_cr)} has been paid out. Works take time: districts have 45 days to sanction, and a work usually has a year to finish after that.</p>
          ${src(d.SRC.dashboard[0], d.SRC.dashboard[1])}</div>
        <div class="card reveal"><div class="card-h"><div><h3>The life of one MPLADS work</h3><p>From your request to a finished asset</p></div></div>
          <ol class="steps">${d.STEPS.map((s) => `<li><span class="s-ico">${s.icon}</span><div><b>${esc(s.title)}</b><p>${esc(s.text)}</p></div></li>`).join('')}</ol>
          ${src(d.SRC.guidelines[0], d.SRC.guidelines[1])}</div>
      </div>

      <div class="card reveal mb"><div class="card-h"><div><h3>🏅 How much of their fund each MP has put to work</h3><p>Share of money allotted that is now sanctioned for works the MP recommended, and how much has been paid out</p></div>
          <div class="seg" id="mlSeg"><button data-s="best" class="on">Most used</button><button data-s="worst">Least used</button></div></div>
        ${d.mps.length ? '' : '<p class="muted">Per-MP figures will appear here once the latest data from the MPLADS dashboard is loaded. Until then, open your MP on the official dashboard.</p>'}
        <div class="table-wrap" ${d.mps.length ? '' : 'hidden'}><table><thead><tr><th>#</th><th>Member</th><th class="num">Allotted</th><th class="num">Sanctioned</th><th class="num">Works</th><th class="num">Completed</th><th class="num">Paid out</th></tr></thead><tbody id="mlBody"></tbody></table></div>
        <div style="text-align:center;margin-top:12px" ${d.mps.length ? '' : 'hidden'}><button class="btn" id="mlMore">Show all ${d.mps.length}</button></div>
        ${src(d.SRC.dashboard[0], d.SRC.dashboard[1])}</div>

      <div class="card reveal mb"><div class="card-h"><div><h3>📏 The rules, in plain words</h3><p>From the MPLADS Guidelines, 1 April 2023 · paragraph numbers in brackets</p></div></div>
        <div class="rules">${d.RULES.map(([i, t, p]) => `<div class="rule"><span>${i}</span><p>${esc(t)}${p ? ` <span class="muted small">(${esc(p)})</span>` : ''}</p></div>`).join('')}</div>
        ${src(d.SRC.guidelines[0], d.SRC.guidelines[1])}</div>

      <div class="card reveal cta-card"><div><h3>🔎 Check your own MP</h3><p class="muted">Open your MP's report card for attendance, questions, debates, pay and affidavit. The official MPLADS dashboard lists each MP's recommended and sanctioned works: choose your state and MP there.</p></div>
        <div class="links"><a href="#/mps">Find your MP →</a><a href="${d.SRC.dashboard[1]}" target="_blank" rel="noopener">MPLADS dashboard ↗</a></div></div>`;
    const wire = (root) => {
      const rows0 = d.mps.map((r) => ({ ...r, share: (r.sanctioned || 0) / r.allocated }));
      let mode = 'best'; let showAll = false;
      const draw = () => {
        const rows = [...rows0].sort((a, b) => (mode === 'best' ? b.share - a.share : a.share - b.share)).slice(0, showAll ? rows0.length : 15);
        $('#mlBody', root).innerHTML = rows.map((m, i) => `<tr data-id="${m.id}"><td class="muted">${i + 1}</td>
          <td><div class="who">${avatar(m.name, m.color, 'avatar', m.photo && `/photo/${m.id}`)}<div><div class="n">${esc(m.name)}</div><div class="c">${esc(m.party)} · ${esc(seatOf({ ...m, house: H }))}</div></div></div></td>
          <td class="num">${rs(m.allocated)}</td><td class="num">${bar(Math.min(100, m.share * 100), '#6a4ce2', `${fmt.n(m.share * 100, 0)}%`)}</td>
          <td class="num">${fmt.n(m.sanctioned_n)}</td><td class="num">${fmt.n(m.completed_n)}</td><td class="num">${rs(m.spent)} <span class="muted small">${fmt.n(((m.spent || 0) / m.allocated) * 100, 0)}%</span></td></tr>`).join('');
        JD.animate($('#mlBody', root)); $$('#mlBody .fill', root).forEach((x) => { x.style.width = `${x.dataset.w}%`; });
        $('#mlMore', root).textContent = showAll ? 'Show top 15' : `Show all ${rows0.length}`;
      };
      $('#mlSeg', root).addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; $$('#mlSeg button', root).forEach((x) => x.classList.toggle('on', x === b)); mode = b.dataset.s; draw(); });
      $('#mlMore', root).addEventListener('click', () => { showAll = !showAll; draw(); });
      $('#mlBody', root).addEventListener('click', (e) => { const tr = e.target.closest('tr[data-id]'); if (tr) location.hash = `#/mp/${tr.dataset.id}`; });
      draw();
    };
    return { html, wire };
  }

  // ───────────────────────── Admin: data sync ─────────────────────────
  const SYNC_ICON = { totals: '📊', mplads: '🏗️', activity: '🗳️', members: '👥', affidavits: '🧾', economy: '📈' };
  // Admin calls use the session cookie set at sign-in
  const syncCall = async (url, method = 'GET', data) => {
    const r = await fetch(url, { method, credentials: 'same-origin', headers: data ? { 'Content-Type': 'application/json' } : {}, body: data ? JSON.stringify(data) : undefined });
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  const ago = (iso) => {
    if (!iso) return 'Never';
    const s = (Date.now() - Date.parse(iso)) / 1000;
    const rel = s < 60 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} days ago`;
    return `${rel} · ${new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;
  };
  const dur = (sec) => (sec == null ? '' : sec < 60 ? `${sec}s` : `${Math.floor(sec / 60)}m ${sec % 60}s`);
  const statusChip = (s) => `<span class="sync-status s-${esc(s)}">${{ queued: '⏳ Queued', running: '🔄 Running', succeeded: '✅ Done', failed: '❌ Failed', cancelled: '⏹️ Cancelled' }[s] || esc(s)}</span>`;
  const groupNames = (j) => (j.groups.length ? j.groups.join(', ') : 'rebuild only');

  async function admin() {
    if (JD.STATIC) return { html: `
      <div class="page-head reveal"><div class="crumbs"><a href="#/">Dashboard</a> / Admin</div><h1>⚙️ Data sync</h1>
        <p>This copy of NetaLekha is a static site, so it has no server to run syncs. The data is updated by the <b>Sync data</b> workflow on GitHub Actions instead.</p></div>
      <div class="card reveal"><div class="card-h"><div><h3>🔄 Run a sync</h3><p>On GitHub: open the repository → <b>Actions</b> → <b>Sync data</b> → <b>Run workflow</b>, then choose what to sync.</p></div></div>
        <p class="small muted">Scheduled syncs run on their own (MPLADS totals daily, members weekly, Parliament activity weekly, MPLADS works weekly, economy monthly). Each one commits the new data, and the site redeploys in a minute or two. GitHub's own login protects it, so no password is needed here.</p></div>` };
    const html = `
      <div class="page-head reveal"><div class="crumbs"><a href="#/">Dashboard</a> / Admin</div>
        <h1>⚙️ Data sync</h1>
        <p>Update the site from its official sources. Each sync downloads one source, rebuilds the database and switches the site over. Visitors see no downtime, and if anything fails the site keeps its current data.</p></div>
      <div id="adminBody"><div class="skeleton" style="height:240px"></div></div>`;

    const wire = (root) => {
      const body = $('#adminBody', root);
      let timer = null; let openJob = null;
      const alive = () => document.body.contains(body);

      let me = null;
      const loginForm = (setup, msg = '') => `<div class="card login-card in">
        <div class="login-ico">🔐</div><h3>Admin sign in</h3>
        ${setup ? `<p class="muted small">Sign in to sync the site's data.</p>
        <form id="loginForm" class="login-form" autocomplete="on">
          <label>Email<input id="lgUser" name="email" type="email" autocomplete="username" required /></label>
          <label>Password<input id="lgPass" name="password" type="password" autocomplete="current-password" required /></label>
          <div class="login-err" id="lgErr" role="alert">${esc(msg)}</div>
          <button class="btn primary" type="submit" id="lgBtn">Sign in</button>
        </form>` : `<p class="muted" style="margin-top:8px">No admin account has been created yet. On the computer running NetaLekha, open a terminal in the project folder and run:</p>
        <pre class="sync-log" style="margin-top:12px">npm start</pre><p class="small muted" style="margin-top:10px">The first start creates the admin account and saves its sign-in details in ADMIN_CREDENTIALS.txt in the project folder. Then reload this page.</p>`}</div>`;
      // Remember the admin role in this browser so the menu shows the Data Sync link; cleared on sign out
      const setRole = (on) => { if (on) localStorage.setItem('jd-role', 'admin'); else localStorage.removeItem('jd-role'); dispatchEvent(new Event('jd-role')); };
      const showLogin = async (msg) => {
        clearTimeout(timer);
        const r = await syncCall('/api/admin/me');
        if (!alive()) return;
        body.innerHTML = loginForm(r.body.setup !== false, msg);
        $('#lgUser', body)?.focus();
      };

      const sourceCard = (s, busy) => `<div class="card sync-card reveal">
        <div class="sync-top"><span class="sync-ico">${SYNC_ICON[s.group] || '🔄'}</span><div><h3>${esc(s.label)}</h3><div class="small muted">${esc(s.sources.join(' · '))}</div></div></div>
        <dl class="sync-facts">
          <dt>Updates</dt><dd>${esc(s.feeds)}</dd>
          <dt>Source changes</dt><dd>${esc(s.changes)}</dd>
          <dt>Suggested</dt><dd>${esc(s.suggested)} · takes ${esc(s.typical.charAt(0).toLowerCase() + s.typical.slice(1))}</dd>
          <dt>Last synced</dt><dd><b>${esc(ago(s.last_synced))}</b></dd>
        </dl>
        <button class="btn ${s.group === 'totals' ? 'primary' : ''} sync-btn" data-g="${s.group}" ${busy ? 'disabled' : ''}>🔄 Sync now</button></div>`;

      const changesHtml = (c) => {
        if (!c) return '<p class="small muted">No change report.</p>';
        const rows = c.numbers.map((n) => `<tr><td>${esc(n.what)}</td><td class="num muted">${n.before == null ? '—' : esc(fmt.n(n.before, Number.isInteger(n.before) ? 0 : 2))}</td><td class="num"><b>${n.after == null ? '—' : esc(fmt.n(n.after, Number.isInteger(n.after) ? 0 : 2))}</b></td></tr>`).join('');
        return `<p><b>${esc(c.summary)}</b></p>
          ${rows ? `<table class="chg"><thead><tr><th>Figure</th><th class="num">Before</th><th class="num">After</th></tr></thead><tbody>${rows}</tbody></table>` : ''}
          ${c.joined.length ? `<p class="small" style="margin-top:8px">➕ Joined: ${c.joined.map(esc).join(', ')}</p>` : ''}
          ${c.left.length ? `<p class="small" style="margin-top:4px">➖ Left: ${c.left.map(esc).join(', ')}</p>` : ''}`;
      };

      const runningCard = (j) => `<div class="card reveal mb run-card"><div class="card-h"><div><h3>🔄 Syncing: ${esc(groupNames(j))}</h3>
          <p>${esc(j.step || 'Starting…')} · running for ${dur(Math.round((Date.now() - Date.parse(j.started_at || j.created_at)) / 1000))}</p></div>
          <button class="btn" id="cancelJob" data-id="${j.id}">⏹️ Cancel</button></div>
        <div class="run-steps">${['Downloading', 'Building dataset', 'Building database'].map((s, i) => { const cur = Number((j.step || '').split('/')[0]) - (j.groups.length ? 1 : -1); return `<span class="${i < cur ? 'done' : i === cur ? 'on' : ''}">${i + 1}. ${s}</span>`; }).join('')}</div>
        <pre class="sync-log" id="syncLog">${esc((j.log || []).slice(-200).join('\n')) || 'Waiting for output…'}</pre></div>`;

      const draw = (d) => {
        const busy = !!d.running;
        body.innerHTML = `
          <div class="admin-bar"><span class="muted small">Signed in as <b>${esc(me?.user || 'admin')}</b></span><button class="btn" id="logoutBtn">Sign out</button></div>
          ${busy ? runningCard(d.running) : ''}
          <div class="section-title reveal"><div><h2>Sources</h2><p>Sync one source, or everything at once</p></div>
            <div class="sync-actions"><button class="btn" id="rebuildBtn" ${busy ? 'disabled' : ''} title="Rebuild from files already downloaded, e.g. after editing data/*.js">🛠️ Rebuild only</button>
            <button class="btn primary" id="allBtn" ${busy ? 'disabled' : ''}>🔄 Sync everything</button></div></div>
          <div class="grid g-3 mb">${d.sources.map((s) => sourceCard(s, busy)).join('')}</div>
          <div class="card reveal mb"><div class="card-h"><div><h3>🕘 Recent syncs</h3><p>Click a row to see what changed</p></div></div>
            ${d.recent.length ? `<div class="table-wrap"><table><thead><tr><th>Started</th><th>Sources</th><th>Status</th><th class="num">Took</th><th>Result</th></tr></thead><tbody>
              ${d.recent.map((j) => `<tr class="job-row" data-id="${j.id}"><td class="small">${esc(ago(j.started_at || j.created_at))}</td><td>${esc(groupNames(j))}${j.force ? '' : ' <span class="muted small">(gaps only)</span>'}</td><td>${statusChip(j.status)}</td>
                <td class="num">${dur(j.duration_s)}</td><td class="small">${esc(j.error || j.changes?.summary || (j.status === 'running' ? j.step || '' : ''))}</td></tr>
                ${openJob === j.id ? `<tr class="job-detail"><td colspan="5">${changesHtml(j.changes)}</td></tr>` : ''}`).join('')}
            </tbody></table></div>` : '<p class="muted">No syncs yet.</p>'}</div>
          <div class="card reveal mb"><div class="card-h"><div><h3>✍️ Edited by hand, not synced</h3><p>These change only by law or official notification. Edit the file, then press “Rebuild only”.</p></div></div>
            <div class="table-wrap"><table><thead><tr><th>File</th><th>What</th><th>Changes when</th></tr></thead><tbody>${d.manual.map((m) => `<tr><td><code>${esc(m.file)}</code></td><td>${esc(m.what)}</td><td class="small muted">${esc(m.changes)}</td></tr>`).join('')}</tbody></table></div></div>`;
        $$('.reveal', body).forEach((x) => x.classList.add('in'));
        const log = $('#syncLog', body); if (log) log.scrollTop = log.scrollHeight;
      };

      const start = async (what, confirmMsg) => {
        if (confirmMsg && !confirm(confirmMsg)) return;
        const r = await syncCall(`/api/sync/${what}`, 'POST');
        if (r.status === 401) return showLogin('Your session has ended. Please sign in again.');
        if (r.status >= 400 && r.status !== 409) alert(r.body.error || `Error ${r.status}`);
        load();
      };

      let wasRunning = null;
      const load = async () => {
        if (!alive()) return clearTimeout(timer);
        clearTimeout(timer);
        if (!me) { const m = await syncCall('/api/admin/me'); if (!m.body.signedIn) return showLogin(); me = m.body; }
        const r = await syncCall('/api/sync');
        if (!alive()) return;
        if (r.status === 401) { me = null; return showLogin('Your session has ended. Please sign in again.'); }
        const d = r.body;
        // A job just finished: drop cached page data so other pages show the new numbers, and open its result
        if (wasRunning && !d.running) { JD.clearCache(); openJob = wasRunning; }
        const runId = d.running?.id || null;
        // Same job still running: update the progress card in place (no flicker, keeps scroll)
        const card = $('.run-card', body);
        if (runId && runId === wasRunning && card) {
          const tmp = document.createElement('div'); tmp.innerHTML = runningCard(d.running);
          const fresh = tmp.firstElementChild;
          $('.card-h p', card).textContent = $('.card-h p', fresh).textContent;
          $('.run-steps', card).innerHTML = $('.run-steps', fresh).innerHTML;
          const log = $('#syncLog', card); const atEnd = log.scrollTop + log.clientHeight >= log.scrollHeight - 8;
          log.textContent = $('#syncLog', fresh).textContent; if (atEnd) log.scrollTop = log.scrollHeight;
        } else draw(d);
        wasRunning = runId;
        timer = setTimeout(load, d.running ? 2500 : 20000);
      };

      body.addEventListener('submit', async (e) => {
        if (e.target.id !== 'loginForm') return;
        e.preventDefault();
        const btn = $('#lgBtn', body); btn.disabled = true; btn.textContent = 'Signing in…';
        const r = await syncCall('/api/admin/login', 'POST', { email: $('#lgUser', body).value, password: $('#lgPass', body).value });
        if (r.status === 200) { me = r.body; setRole(true); return load(); }
        $('#lgErr', body).textContent = r.body.error || 'Sign in failed.';
        $('#lgPass', body).value = ''; $('#lgPass', body).focus();
        btn.disabled = false; btn.textContent = 'Sign in';
      });
      body.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (b?.classList.contains('sync-btn')) return start(b.dataset.g, b.dataset.g === 'mplads' ? 'MPLADS works per MP is a large download (about 350 MB) and takes 30–60 minutes. Start it?' : null);
        if (b?.id === 'allBtn') return start('all', 'Sync every source? This downloads everything again and can take over an hour.');
        if (b?.id === 'rebuildBtn') return start('rebuild');
        if (b?.id === 'logoutBtn') { syncCall('/api/admin/logout', 'POST').then(() => { me = null; setRole(false); showLogin(); }); return; }
        if (b?.id === 'cancelJob') { if (confirm('Stop this sync? The site keeps its current data.')) syncCall(`/api/sync/jobs/${b.dataset.id}/cancel`, 'POST').then(load); return; }
        const tr = e.target.closest('tr.job-row');
        if (tr) { openJob = openJob === tr.dataset.id ? null : tr.dataset.id; load(); }
      });
      load();
    };
    return { html, wire };
  }

  return { home, mps, mp, states, state, fiscal, economy, trade, investments, about, pay, how, admin };
})();
