// Parsers for MyNeta (ADR) winner tables and PRS MP Track pages.
const fs = require('fs');
const path = require('path');
const { text } = require('./html');

const rupees = (s) => { const m = String(s).match(/Rs\s*([\d,]+)/); return m ? Number(m[1].replace(/,/g, '')) : null; };

function parseMyneta(dir) {
  const out = [];
  for (const f of fs.readdirSync(dir).filter((x) => /^p\d+\.html$/.test(x))) {
    const html = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const m of html.matchAll(/<tr>\s*<td>\d+\s*<\/td>\s*<td><a href=candidate\.php\?candidate_id=(\d+)>([\s\S]*?)<\/a>[\s\S]*?<\/tr>/g)) {
      const cells = [...m[0].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => c[1]);
      if (cells.length < 8) continue;
      out.push({
        myneta_id: Number(m[1]), name: text(m[2]), constituency: text(cells[2]), party: text(cells[3]),
        criminal_cases: Number(text(cells[4])) || 0, education: text(cells[5]),
        assets_inr: rupees(cells[6].replace(/&nbsp;/g, ' ')), liabilities_inr: rupees(cells[7].replace(/&nbsp;/g, ' ')),
      });
    }
  }
  const seen = new Set();
  return out.filter((r) => (seen.has(r.myneta_id) ? false : seen.add(r.myneta_id)));
}

const num = (s) => (s == null || /^N\.?A/i.test(s) ? null : Number(String(s).replace(/[,%]/g, '')));

function parsePrsPage(file) {
  const t = text(fs.readFileSync(file, 'utf8'));
  const grab = (re) => (t.match(re) || [])[1]?.trim() ?? null;
  const metric = (label) => {
    const m = t.match(new RegExp(`${label} Selected MP ([\\d.]+|N\\.?A\\.?|NA)\\s*%? National Average ([\\d.]+|NA)\\s*%? State Average ([\\d.]+|NA)`, 'i'));
    return m ? { mp: num(m[1]), national: num(m[2]), state: num(m[3]) } : { mp: null, national: null, state: null };
  };
  const rec = {
    slug: path.basename(file).replace(/^mp_|\.html$/g, ''),
    period: grab(/period from ([\d-]+ to [\d-]+)/i),
    state: grab(/State : (.+?) \(/),
    constituency: grab(/Constituency : (.+?) Party :/),
    party: grab(/Party : (.+?) \(/) || grab(/Party : (.+?) Nature of membership/),
    start: grab(/Start of Term : ([\d-]+)/),
    end: grab(/End of Term : (.+?) No\. of Term/),
    terms: grab(/No\. of Term : (.+?) Personal Profile/),
    age: num(grab(/Age : (\d+)/)),
    gender: grab(/Gender : (\w+)/),
    education: grab(/Education : (.+?) Parliamentary Activity/),
    attendance: metric('Attendance'),
    debates: metric('No\\. of Debates'),
    questions: metric('No\\. of Questions'),
    privateBills: metric("Private Member's Bills"),
    note: grab(/(Minister[^.]{0,120}\.|Speaker[^.]{0,120}\.)/),
  };
  // Session-wise attendance
  const sess = t.match(/Session Attendance (.+?) Debates \(/);
  rec.sessions = sess ? [...sess[1].matchAll(/([A-Z][A-Za-z ]+?(?:Session|LS)(?: \d{4})?(?: of 18th LS)?) (\d+|NA)%?/g)].map((m) => ({ session: m[1].trim(), pct: num(m[2]) })) : [];
  // Recent debates
  const deb = t.match(/Debates \(Participated in \d+ Debates\) Date Debate title\/Bill name Debate Type (.+?)(?: Questions \(|$)/);
  rec.recentDebates = deb ? [...deb[1].matchAll(/(\d{2}\.\d{2}\.\d{4}) (.+?) (Government Bills|Private Member Bills|Special Mention|Matters Under Rule 377|Zero Hour|Budget|Motion of Thanks[^\d]*?|LS - [A-Za-z\- ()0-9]+?|Calling Attention[^\d]*?|Discussion[^\d]*?|Others?)(?= \d{2}\.\d{2}\.\d{4}|$)/g)]
    .map((m) => ({ date: m[1].split('.').reverse().join('-'), title: cleanTitle(m[2]), type: m[3].trim() }))
      .filter((d) => d.title).slice(0, 12) : [];
  return rec;
}

// PRS pages lose Hindi text and curly quotes to '?' / U+FFFD; tidy what we can, drop empty titles.
function cleanTitle(t) {
  t = t.replace(/\uFFFD/g, "'").replace(/(^|[^?])\?(?=\d)/g, '$1₹').replace(/\(\s*[?\s-]*\)/g, '').replace(/\?{2,}/g, '').replace(/^Text not available\s*\d*/i, '')
    .replace(/\s+/g, ' ').replace(/\s+([,.:)])/g, '$1').trim();
  return t.length > 3 ? t.slice(0, 220) : '';
}

function parsePrs(dir) {
  return fs.readdirSync(dir).filter((f) => f.startsWith('mp_')).map((f) => parsePrsPage(path.join(dir, f)));
}

// A winner's full affidavit page (myneta/c_<id>.html): tax & government dues, disputed liabilities, income in tax returns.
// Cells are [self, spouse, HUF, dependent1-3, total]; amounts are whole rupees, "Nil" → 0.
function parseMynetaCandidate(file) {
  const html = fs.readFileSync(file, 'utf8');
  const rupees = (cell) => {
    const v = cell.replace(/<span[^>]*font-size[^>]*>[\s\S]*?<\/span>/g, '').replace(/<[^>]+>|&nbsp;|Rs/g, ' ').trim();
    if (/^nil$/i.test(v) || v === '') return 0;
    const n = v.match(/[\d,]+/); return n ? Number(n[0].replace(/,/g, '')) : null;
  };
  const row = (label) => {
    const i = html.indexOf(label); if (i < 0) return null;
    const tr = html.slice(i, html.indexOf('</tr>', i));
    const raw = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
    const cells = raw.map(rupees);
    // Free text the candidate wrote next to an amount, e.g. "Disputed Appeal in Income Tax Department Jodhpur"
    const notes = [...new Set(raw.slice(0, -1).map((c) => c.replace(/<span[^>]*font-size[^>]*>[\s\S]*?<\/span>/g, '').replace(/<[^>]+>|&nbsp;|Rs/g, ' ').replace(/\b\d{1,3}(?:,\d{2,3})+\b|\s\d+\s*$/g, ' ')
      .replace(/\s+/g, ' ').trim()).filter((t) => t && !/^nil$/i.test(t)))];
    return cells.length >= 7 ? { self: cells[0], spouse: cells[1], total: cells[cells.length - 1], notes } : null;
  };
  const dues = {}; const notes = {};
  for (const [k, label] of [['income_tax', 'Income Tax Dues'], ['wealth_tax', 'Wealth Tax Dues'], ['service_tax', 'Service Tax Dues'],
    ['property_tax', 'Property Tax Dues'], ['sales_tax', 'Sales Tax Dues'], ['gst', 'GST Dues'], ['accommodation', 'government accommodation'],
    ['water', 'supply of water'], ['electricity', 'supply of electricity'], ['telephone', 'dealing with telephones'], ['transport', 'supply of transport'], ['other', 'Any Other Dues']]) {
    const r = row(label); if (r) { dues[k] = r.total; if (r.notes.length) notes[k] = r.notes.join('; '); }
  }
  const govt = row('Grand Total of all Govt Dues');
  const disputed = row('liabilities are in dispute');
  // Income tax returns: the self row lists up to 5 years, latest first
  let itr = [];
  const i = html.indexOf('Total Income Shown in ITR');
  if (i >= 0) {
    const self = html.slice(i).match(/<tr><td>self<\/td>([\s\S]*?)<\/tr>/);
    if (self) itr = [...self[1].matchAll(/(\d{4}) - (\d{4})\s*\*\*\s*<b>Rs&nbsp;([\d,]+)<\/b>/g)].map((m) => ({ fy: `${m[1]}-${m[2].slice(2)}`, income: Number(m[3].replace(/,/g, '')) }));
  }
  // The affidavit's own grand total is sometimes "Nil" even when line items list dues, so take the larger of the two
  const itemSum = Object.values(dues).reduce((a, b) => a + (b || 0), 0);
  return { myneta_id: Number(path.basename(file).match(/\d+/)[0]), dues, notes,
    govt_dues_total: govt ? Math.max(govt.total || 0, itemSum) : itemSum, govt_dues_affidavit_total: govt ? govt.total : null,
    disputed_total: disputed ? disputed.total : null, itr };
}

module.exports = { parseMyneta, parseMynetaCandidate, parsePrs, parsePrsPage };

if (require.main === module) {
  const [kind, p] = process.argv.slice(2);
  if (kind === 'myneta') { const r = parseMyneta(p); console.log(r.length, r.slice(0, 2)); }
  if (kind === 'prs') console.log(JSON.stringify(parsePrsPage(p), null, 1));
}
