/* NetaLekha — router, theme and global search */
(() => {
  const { $, $$, esc, api } = JD;
  const view = $('#view');

  // Ashoka-chakra spokes in the logo
  $('#spokes').innerHTML = Array.from({ length: 24 }, (_, i) => {
    const a = (i * Math.PI) / 12;
    return `<line x1="12" y1="12" x2="${12 + 10 * Math.cos(a)}" y2="${12 + 10 * Math.sin(a)}" stroke-width=".6"/>`;
  }).join('');

  const ROUTES = [
    [/^\/?$/, 'home', 'home'], [/^\/mps$/, 'mps', 'mps'], [/^\/mp\/(?<id>\d+)$/, 'mp', 'mps'],
    [/^\/states$/, 'states', 'states'], [/^\/state\/(?<code>[A-Z]{2})$/, 'state', 'states'],
    [/^\/fiscal$/, 'fiscal', 'fiscal'], [/^\/economy$/, 'economy', 'economy'], [/^\/trade$/, 'trade', 'trade'],
    [/^\/investments$/, 'investments', 'investments'], [/^\/about$/, 'about', 'about'], [/^\/pay$/, 'pay', 'pay'], [/^\/how$/, 'how', 'how'], [/^\/admin$/, 'admin', 'admin'],
  ];

  async function render() {
    const raw = location.hash.slice(1) || '/';
    const [p, qs] = raw.split('?');
    const params = Object.fromEntries(new URLSearchParams(qs || ''));
    let match = ROUTES.find(([re]) => re.test(p));
    if (!match) match = ROUTES[0];
    const [re, page, nav] = match;
    Object.assign(params, p.match(re)?.groups || {});
    $$('.nav a').forEach((a) => a.classList.toggle('active', a.dataset.nav === nav));
    $('#sidebar').classList.remove('open');
    JD.destroyCharts(); JD.hideTip();
    view.innerHTML = '<div class="page"><div class="skeleton" style="height:220px;margin-bottom:20px"></div><div class="grid kpis">' + '<div class="skeleton" style="height:140px"></div>'.repeat(4) + '</div></div>';
    try {
      const { html, wire } = await Pages[page](params);
      view.innerHTML = `<div class="page">${html}</div>`;
      JD.chartDefaults();
      wire?.(view);
      JD.animate(view);
      window.scrollTo({ top: 0, behavior: 'instant' });
    } catch (e) {
      console.error(e);
      view.innerHTML = `<div class="page"><div class="card"><h3>Something went wrong</h3><p class="muted" style="margin-top:8px">${esc(e.message)}</p><a class="btn" style="margin-top:16px" href="#/">Back to dashboard</a></div></div>`;
    }
  }
  addEventListener('hashchange', render);

  // Admin link: shown only when this browser has signed in as admin (localStorage jd-role = admin).
  // Public visitors never see it. It is only a menu hint: the page and the sync API still need a real login.
  const applyRole = () => { const on = localStorage.getItem('jd-role') === 'admin'; $$('.nav-admin').forEach((x) => { x.hidden = !on; }); };
  applyRole();
  addEventListener('jd-role', applyRole);
  addEventListener('storage', (e) => { if (e.key === 'jd-role') applyRole(); });

  // Theme
  const setThemeIcon = () => { $('#themeBtn').textContent = document.documentElement.dataset.theme === 'dark' ? '☀️' : '🌙'; };
  setThemeIcon();
  $('#themeBtn').addEventListener('click', () => {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t; localStorage.setItem('jd-theme', t); setThemeIcon(); render();
  });
  $('#menuBtn').addEventListener('click', () => $('#sidebar').classList.toggle('open'));

  // Global search (MPs + states)
  const input = $('#globalSearch'); const box = $('#searchResults');
  let deb; let sel = -1;
  const close = () => { box.classList.remove('open'); sel = -1; };
  input.addEventListener('input', () => {
    clearTimeout(deb);
    const q = input.value.trim();
    if (q.length < 2) return close();
    deb = setTimeout(async () => {
      const [m, states] = await Promise.all([api(`/api/mps?house=all&search=${encodeURIComponent(q)}&limit=6`), api('/api/states')]);
      const st = states.filter((s) => s.name.toLowerCase().includes(q.toLowerCase())).slice(0, 3);
      const items = [
        ...st.map((s) => `<a href="#/state/${s.code}"><div class="state-code" style="width:36px;height:36px;font-size:12px;border-radius:10px">${s.code}</div><div><b>${esc(s.name)}</b><div class="small muted">${s.type} · ${s.seats} MPs</div></div></a>`),
        ...m.rows.map((r) => `<a href="#/mp/${r.id}">${JD.avatar(r.name, r.color, 'avatar', r.photo && `/photo/${r.id}`)}<div><b>${esc(r.name)}</b><div class="small muted">${esc(r.party)} · ${r.house === 'RS' ? `Rajya Sabha · ${esc(r.state)}` : `${esc(r.constituency)}, ${esc(r.state)}`}</div></div></a>`),
      ];
      if (m.total > 6) items.push(`<a href="#/mps?house=all&q=${encodeURIComponent(q)}"><div class="small" style="color:var(--saffron);padding:4px">See all ${m.total} matching MPs →</div></a>`);
      box.innerHTML = items.join('') || '<div class="small muted" style="padding:14px">No matches</div>';
      box.classList.add('open'); sel = -1;
    }, 180);
  });
  input.addEventListener('keydown', (e) => {
    const links = $$('a', box);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
      links.forEach((l, i) => l.classList.toggle('sel', i === sel));
    } else if (e.key === 'Enter') {
      if (links[sel]) location.hash = links[sel].getAttribute('href');
      else if (input.value.trim()) location.hash = `#/mps?house=all&q=${encodeURIComponent(input.value.trim())}`;
      close(); input.blur();
    } else if (e.key === 'Escape') { close(); input.blur(); }
  });
  box.addEventListener('click', () => { close(); input.value = ''; });
  document.addEventListener('click', (e) => { if (!e.target.closest('.search')) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === '/' && document.activeElement.tagName !== 'INPUT') { e.preventDefault(); input.focus(); } });

  render();
})();
