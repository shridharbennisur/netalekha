// MPLADS-eSAKSHI public dashboard tables (18th Lok Sabha) → one record per MP.
// Files (raw/mplads/): allocated.json, expenditure.json, recommended.json, sanctioned.json, completed.json
// Each file is { "<title>": "<JSON string of rows>" }; the last row of each table is a total.
const fs = require('fs');
const path = require('path');

const rowsOf = (file) => {
  if (!fs.existsSync(file)) return null;
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  const rows = JSON.parse(Object.values(j)[0]);
  return rows.filter((r) => r.MP_NAME);
};
const key = (r) => [r.STATE_NAME, r.CONSTITUENCY, r.MP_NAME].map((x) => String(x).trim().replace(/\s+/g, ' ')).join('|').toLowerCase();
const amountField = (r) => Object.keys(r).find((k) => /AMT|AMOUNT|COST|EXPEND/i.test(k) && typeof r[k] === 'number');

function parseMplads(dir) {
  const alloc = rowsOf(path.join(dir, 'allocated.json'));
  if (!alloc) return [];
  const byKey = new Map(alloc.map((r) => [key(r), {
    state: r.STATE_NAME, constituency: r.CONSTITUENCY, name: r.MP_NAME,
    allocated: r.ALLOCATED_AMT, tenure_start: r.TENURE_START_DATE,
    recommended_n: null, recommended: null, activities: {}, sanctioned_n: null, sanctioned: null, completed_n: null, completed: null, spent: null,
  }]));
  // Work-level tables: one row per work → count works and add up amounts per MP
  for (const [file, nField, amtField] of [['recommended.json', 'recommended_n', 'recommended'], ['sanctioned.json', 'sanctioned_n', 'sanctioned'],
    ['completed.json', 'completed_n', 'completed'], ['expenditure.json', null, 'spent']]) {
    const rows = rowsOf(path.join(dir, file));
    if (!rows) continue;
    for (const rec of byKey.values()) { if (nField) rec[nField] = 0; rec[amtField] = 0; }
    for (const r of rows) {
      const rec = byKey.get(key(r)); if (!rec) continue;
      const f = amountField(r);
      const amt = f ? r[f] : 0;
      if (nField) rec[nField] += 1;
      rec[amtField] += amt;
      // What the money is for, from sanctioned works: "WS/MP620/2024-2025/133166-1.3 Construction of …" → "Construction of …"
      if (amtField === 'sanctioned' && r.ACTIVITY_NAME) {
        const a = String(r.ACTIVITY_NAME).replace(/^.*?-(?=\d+(\.\d+)*\s)/, '').replace(/^[\d.]+\s*/, '').trim();
        rec.activities[a] = (rec.activities[a] || 0) + amt;
      }
    }
  }
  return [...byKey.values()];
}

module.exports = { parseMplads, rowsOf };
