/* NetaLekha — shared UI helpers */
const JD = (() => {
  const cache = new Map();
  // Static hosting (Vercel, Cloudflare Pages…): scripts/export-static.js saved every API answer as a JSON file
  const STATIC = !!window.JD_STATIC;
  const getJson = async (url) => {
    if (cache.has(url)) return cache.get(url);
    const p = fetch(url).then((r) => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.json(); });
    cache.set(url, p); p.catch(() => cache.delete(url));
    return p;
  };
  const SORTABLE = new Set(['name', 'party', 'state_code', 'constituency', 'assets_cr', 'attendance_pct', 'debates', 'questions', 'criminal_cases', 'age', 'activity_score', 'terms']);
  // Same filters and ordering as the server's /api/mps, done in the browser over all sitting members
  const mpsQuery = (all, q) => {
    const h = q.get('house');
    let r = all.filter((m) => h === 'all' || m.house === (h === 'RS' ? 'RS' : 'LS'));
    const t = (q.get('search') || '').toLowerCase();
    if (t) r = r.filter((m) => [m.name, m.constituency, m.state].some((v) => String(v ?? '').toLowerCase().includes(t)));
    for (const [k, col] of [['state', 'state_code'], ['party', 'party'], ['alliance', 'alliance'], ['grade', 'grade'], ['gender', 'gender']]) {
      if (q.get(k)) r = r.filter((m) => String(m[col] ?? '') === q.get(k));
    }
    if (q.get('cases') === '1') r = r.filter((m) => m.criminal_cases > 0);
    if (q.get('taxdues') === '1') r = r.filter((m) => m.income_tax_dues_inr > 0);
    const sort = SORTABLE.has(q.get('sort')) ? q.get('sort') : 'activity_score';
    const dir = q.get('order') === 'asc' ? 1 : -1;
    const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
    r = [...r].sort((a, b) => {
      const x = a[sort]; const y = b[sort];
      if ((x == null) !== (y == null)) return x == null ? 1 : -1; // empty values always last
      return (x == null ? 0 : cmp(x, y) * dir) || cmp(a.name, b.name);
    });
    const limit = Math.min(Number(q.get('limit')) || 25, 600);
    const page = Math.max(Number(q.get('page')) || 1, 1);
    return { total: r.length, page, limit, rows: r.slice((page - 1) * limit, page * limit) };
  };
  const staticApi = async (url) => {
    const u = new URL(url, location.origin); const p = u.pathname; const q = u.searchParams;
    const house = q.get('house') === 'RS' ? 'RS' : 'LS';
    let m;
    if (p === '/api/mps') return mpsQuery(await getJson('/data/mps.json'), q);
    if ((m = p.match(/^\/api\/mps\/(\d+)$/))) return getJson(`/data/mps/${m[1]}.json`);
    if ((m = p.match(/^\/api\/states\/([A-Z]{2})$/))) return getJson(`/data/states/${m[1]}.json`);
    if (p === '/api/pay' || p === '/api/how') return getJson(`/data${p.slice(4)}-${house}.json`);
    if (p === '/api/parties') return getJson(`/data/parties-${q.get('house') === 'all' ? 'all' : house}.json`);
    return getJson(`/data${p.slice(4)}.json`);
  };
  const api = async (url) => {
    if (STATIC) return staticApi(url);
    return getJson(url);
  };

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const inr = new Intl.NumberFormat('en-IN');
  const fmt = {
    n: (v, d = 0) => (v == null ? '—' : Number(v).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d })),
    cr: (v) => `₹${fmt.n(v, v < 10 ? 2 : 1)} Cr`,
    lakhCr: (v) => `₹${fmt.n(v, 1)} L Cr`,
    usd: (v) => `$${fmt.n(v, 1)} B`,
    pct: (v, d = 1) => `${fmt.n(v, d)}%`,
    inr: (v) => `₹${inr.format(v)}`,
    compact: (v) => (v >= 1e7 ? `${fmt.n(v / 1e7, 2)} Cr` : v >= 1e5 ? `${fmt.n(v / 1e5, 1)} L` : fmt.n(v)),
  };

  const initials = (name) => name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const avatar = (name, color, cls = 'avatar', photo = null) => `<div class="${cls}" style="background:linear-gradient(135deg, ${color}, ${shade(color, -30)})">${esc(initials(name))}${
    photo ? `<img src="${esc(STATIC && /^\/photo\/\d+$/.test(photo) ? `${photo}.jpg` : photo)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</div>`;
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const c = (x) => Math.max(0, Math.min(255, x + amt));
    return `#${((c(n >> 16) << 16) | (c((n >> 8) & 255) << 8) | c(n & 255)).toString(16).padStart(6, '0')}`;
  }
  const gradeCls = (g) => (g === 'A+' ? 'g-Ap' : `g-${g}`);
  const gradeBadge = (g) => `<span class="grade ${gradeCls(g)}">${g}</span>`;
  const chip = (txt, color) => `<span class="chip"><i style="background:${color}"></i>${esc(txt)}</span>`;
  const scoreColor = (v) => (v >= 80 ? '#22c55e' : v >= 65 ? '#3dd68c' : v >= 50 ? '#f2a600' : '#ef4444');
  const bar = (pct, color, label) => `<div class="bar"><div class="track"><div class="fill" data-w="${Math.min(100, pct)}" style="background:${color}"></div></div><span>${label}</span></div>`;

  // Animate number counters
  function countUp(root = document) {
    $$('[data-count]', root).forEach((el) => {
      const target = parseFloat(el.dataset.count);
      const dec = Number(el.dataset.dec || 0);
      const pre = el.dataset.pre || ''; const suf = el.dataset.suf || '';
      const t0 = performance.now(); const dur = 1400;
      const step = (t) => {
        const p = Math.min(1, (t - t0) / dur);
        const e = 1 - Math.pow(1 - p, 4);
        el.innerHTML = `${pre}${fmt.n(target * e, dec)}${suf}`;
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  // Grow bars + reveal on scroll
  const io = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (!en.isIntersecting) return;
    en.target.classList.add('in');
    $$('.fill[data-w]', en.target).forEach((f) => { f.style.width = `${f.dataset.w}%`; });
    io.unobserve(en.target);
  }), { threshold: 0.05 });
  function animate(root = document) {
    countUp(root);
    $$('.reveal:not(.in)', root).forEach((el) => io.observe(el));
    setTimeout(() => $$('.fill[data-w]', root).forEach((f) => {
      const r = f.getBoundingClientRect(); if (r.top < innerHeight) f.style.width = `${f.dataset.w}%`;
    }), 80);
  }

  // Tooltip
  const tipEl = () => $('#tip');
  function tip(html, e) {
    const t = tipEl(); t.innerHTML = html; t.classList.add('show');
    const x = Math.min(e.clientX + 14, innerWidth - t.offsetWidth - 10);
    const y = Math.min(e.clientY + 14, innerHeight - t.offsetHeight - 10);
    t.style.left = `${x}px`; t.style.top = `${y}px`;
  }
  const hideTip = () => tipEl().classList.remove('show');
  const tipRows = (title, rows) => `<b>${esc(title)}</b>${rows.map(([k, v]) => `<div class="row"><span>${esc(k)}</span><span>${v}</span></div>`).join('')}`;

  // Theme-aware Chart.js
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const charts = [];
  function chartDefaults() {
    if (!window.Chart) return;
    Chart.defaults.font.family = css('--font');
    Chart.defaults.color = css('--text-2');
    Chart.defaults.borderColor = css('--grid');
    Chart.defaults.plugins.legend.labels.usePointStyle = true;
    Chart.defaults.plugins.legend.labels.boxWidth = 8;
    Chart.defaults.plugins.tooltip.backgroundColor = css('--surface-solid');
    Chart.defaults.plugins.tooltip.titleColor = css('--text');
    Chart.defaults.plugins.tooltip.bodyColor = css('--text-2');
    Chart.defaults.plugins.tooltip.borderColor = css('--border');
    Chart.defaults.plugins.tooltip.borderWidth = 1;
    Chart.defaults.plugins.tooltip.padding = 12;
    Chart.defaults.plugins.tooltip.cornerRadius = 10;
    Chart.defaults.interaction = { mode: 'index', intersect: false };
    Chart.defaults.animation.duration = 1100;
    Chart.defaults.animation.easing = 'easeOutQuart';
  }
  function chart(canvasId, config) {
    const el = document.getElementById(canvasId);
    if (!el || !window.Chart) { if (el) el.parentElement.innerHTML = '<p class="muted small">Charts need an internet connection to load Chart.js.</p>'; return null; }
    const c = new Chart(el, config);
    charts.push(c);
    return c;
  }
  function destroyCharts() { while (charts.length) charts.pop().destroy(); }
  const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
  const grad = (ctx, color) => {
    const { chart: c } = ctx; const { ctx: g, chartArea: a } = c;
    if (!a) return color + '33';
    const gr = g.createLinearGradient(0, a.top, 0, a.bottom);
    gr.addColorStop(0, color + '55'); gr.addColorStop(1, color + '00');
    return gr;
  };
  const axis = (cb) => ({ grid: { color: css('--grid'), drawTicks: false }, border: { display: false }, ticks: { padding: 8, callback: cb } });
  const noGrid = { grid: { display: false }, border: { display: false } };

  // Sequential blue ramp for magnitude
  const RAMP = ['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#2370cd', '#1757ac', '#0e3d7e'];
  const rampColor = (t) => RAMP[Math.max(0, Math.min(RAMP.length - 1, Math.floor(t * RAMP.length)))];

  // Parliament hemicycle (SVG)
  function hemicycle(parties, total, majority) {
    const W = 520; const H = 290; const cx = W / 2; const cy = H - 14;
    const rows = 13; const rIn = 92; const rOut = 248;
    const rowR = Array.from({ length: rows }, (_, i) => rIn + ((rOut - rIn) * i) / (rows - 1));
    const sumR = rowR.reduce((a, b) => a + b, 0);
    let counts = rowR.map((r) => Math.round((total * r) / sumR));
    counts[rows - 1] += total - counts.reduce((a, b) => a + b, 0);
    const pts = [];
    rowR.forEach((r, i) => {
      const n = counts[i];
      for (let k = 0; k < n; k++) {
        const a = Math.PI - (Math.PI * (k + 0.5)) / n;
        pts.push({ x: cx + r * Math.cos(a), y: cy - r * Math.sin(a), a });
      }
    });
    pts.sort((p, q) => q.a - p.a);
    const seq = parties.flatMap((p) => Array(p.seats).fill(p));
    const dotR = 6.4;
    const circles = pts.map((p, i) => {
      const party = seq[i];
      return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="0" data-r="${dotR}" fill="${party.color}" data-party="${esc(party.abbr)}" style="transition-delay:${(i * 1.6).toFixed(0)}ms"></circle>`;
    }).join('');
    return `<svg class="hemicycle" viewBox="0 0 ${W} ${H}" role="img" aria-label="Lok Sabha seat distribution">
      ${circles}
      <text x="${cx}" y="${cy - 26}" text-anchor="middle" class="hemi-center">${total}</text>
      <text x="${cx}" y="${cy - 4}" text-anchor="middle" fill="currentColor" style="font-size:12px;opacity:.6">seats · majority ${majority}</text>
    </svg>`;
  }
  function wireHemicycle(root, partyMap) {
    const svg = $('.hemicycle', root); if (!svg) return;
    requestAnimationFrame(() => $$('circle', svg).forEach((c) => c.setAttribute('r', c.dataset.r)));
    const highlight = (abbr) => {
      svg.classList.toggle('dim', !!abbr);
      $$('circle', svg).forEach((c) => c.classList.toggle('hl', c.dataset.party === abbr));
    };
    svg.addEventListener('mousemove', (e) => {
      const c = e.target.closest('circle');
      if (!c) { hideTip(); highlight(null); return; }
      const p = partyMap[c.dataset.party];
      highlight(p.abbr);
      tip(tipRows(p.name, p.abbr === 'VACANT' ? [['Seats', p.seats]] : [['Seats', p.seats], ['2024 alliance', p.alliance]]), e);
    });
    svg.addEventListener('mouseleave', () => { hideTip(); highlight(null); });
    $$('.party-row', root).forEach((r) => {
      r.addEventListener('mouseenter', () => highlight(r.dataset.party));
      r.addEventListener('mouseleave', () => highlight(null));
    });
  }

  // Tile-grid cartogram of India
  const METRICS = {
    gsdp_lakh_cr: { label: 'GSDP', f: (v) => fmt.lakhCr(v), s: (v) => `₹${fmt.n(v, v < 1 ? 2 : 1)}L` },
    seats: { label: 'Lok Sabha seats', f: (v) => v, s: (v) => v },
    per_capita_inr: { label: 'Per-capita income', f: (v) => fmt.inr(v), s: (v) => `₹${Math.round(v / 1000)}K` },
    literacy_2011: { label: 'Literacy', f: (v) => fmt.pct(v), s: (v) => `${Math.round(v)}%` },
  };
  function tilemap(states, metric) {
    const cols = 9; const rows = 8;
    const vals = states.map((s) => s[metric]).filter((v) => v != null && v > 0);
    const lo = Math.min(...vals); const hi = Math.max(...vals);
    const useLog = metric === 'gsdp_lakh_cr' || metric === 'seats';
    const norm = (v) => (useLog ? (Math.log(v) - Math.log(lo)) / (Math.log(hi) - Math.log(lo) || 1) : (v - lo) / (hi - lo || 1));
    const at = {}; states.forEach((s) => { at[`${s.tile_col},${s.tile_row}`] = s; });
    let html = ''; let i = 0;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const s = at[`${c},${r}`];
      if (!s) { html += '<div class="tile empty"></div>'; continue; }
      if (s[metric] == null) { html += `<a href="#/state/${s.code}" class="tile" data-code="${s.code}" style="background:var(--grid);color:var(--text-2);text-shadow:none;animation-delay:${i++ * 25}ms">${s.code}<small>n/a</small></a>`; continue; }
      const t = norm(s[metric]);
      html += `<a href="#/state/${s.code}" class="tile" data-code="${s.code}" style="background:${rampColor(t * 0.999)};color:${t > 0.4 ? '#fff' : '#0e3d7e'};text-shadow:none;animation-delay:${i++ * 25}ms">${s.code}<small>${METRICS[metric].s(s[metric])}</small></a>`;
    }
    return { html, lo: METRICS[metric].f(lo), hi: METRICS[metric].f(hi) };
  }
  function wireTiles(root, states) {
    const by = Object.fromEntries(states.map((s) => [s.code, s]));
    $$('.tile[data-code]', root).forEach((t) => {
      t.addEventListener('mousemove', (e) => {
        const s = by[t.dataset.code];
        const v = (x, f) => (x == null ? 'n/a' : f(x));
        tip(tipRows(s.name, [['GSDP 2022-23', v(s.gsdp_lakh_cr, fmt.lakhCr)], ['Nominal growth', v(s.nominal_growth_pct, fmt.pct)], ['Per capita', v(s.per_capita_inr, fmt.inr)], ['Literacy 2011', v(s.literacy_2011, fmt.pct)], ['LS seats', s.seats]]), e);
      });
      t.addEventListener('mouseleave', hideTip);
    });
  }

  // Score ring
  function ring(value, color, label = 'score') {
    const r = 64; const C = 2 * Math.PI * r;
    return `<div class="ring"><svg width="150" height="150"><circle cx="75" cy="75" r="${r}" stroke="var(--grid)" stroke-width="12" fill="none"/>
      <circle class="prog" cx="75" cy="75" r="${r}" stroke="${color}" stroke-width="12" fill="none" stroke-linecap="round"
        stroke-dasharray="${C}" stroke-dashoffset="${C}" data-off="${C * (1 - value / 100)}"/></svg>
      <div class="ring-val"><div><b data-count="${value}">0</b><small>${label} / 100</small></div></div></div>`;
  }
  const wireRings = (root) => requestAnimationFrame(() => setTimeout(() => $$('circle.prog', root).forEach((c) => { c.style.strokeDashoffset = c.dataset.off; }), 60));

  return { api, STATIC, clearCache: () => cache.clear(), $, $$, esc, fmt, avatar, gradeBadge, chip, bar, scoreColor, animate, tip, hideTip, tipRows, chart, destroyCharts,
    chartDefaults, SERIES, grad, axis, noGrid, hemicycle, wireHemicycle, tilemap, wireTiles, METRICS, ring, wireRings, css, shade };
})();
