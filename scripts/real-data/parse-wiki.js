// Parse Wikipedia "List of members of the 18th Lok Sabha" (rendered HTML) into
// one record per constituency with the sitting member and any earlier holders.
const fs = require('fs');
const { text, tableGrid } = require('./html');

function parseWiki(file) {
  const html = fs.readFileSync(file, 'utf8');
  // Split by h2 headings — each state/UT section holds one members table.
  const parts = html.split(/<h2[^>]*>/i).slice(1);
  const seats = [];
  for (const part of parts) {
    const state = text(part.slice(0, part.indexOf('</h2>')));
    if (/membership|see also|notes|references/i.test(state)) continue;
    const tm = part.match(/<table[^>]*wikitable[^>]*>[\s\S]*?<\/table>/i);
    if (!tm) continue;
    const grid = tableGrid(tm[0]);
    const head = grid[0].map((c) => c.text.toLowerCase());
    const iNo = head.findIndex((h) => h.startsWith('no'));
    const iCon = head.findIndex((h) => h.startsWith('constituency'));
    const iName = head.findIndex((h) => h.startsWith('name'));
    const iParty = head.findIndex((h) => h.startsWith('party'));
    const iAll = head.findIndex((h) => h.startsWith('alliance'));
    const byNo = new Map();
    for (const row of grid.slice(1)) {
      if (!row[iCon] || !row[iName]) continue;
      const no = Number(row[iNo]?.text);
      // party columns are colspan=2 (colour swatch + name): take the last non-empty one
      const partyCells = row.slice(iParty, iAll > iParty ? iAll : iParty + 2).map((c) => c?.text).filter(Boolean);
      const allianceCells = iAll >= 0 ? row.slice(iAll, iAll + 2).map((c) => c?.text).filter(Boolean) : [];
      const conRaw = row[iCon].text;
      const nameRaw = row[iName].text;
      const rec = {
        name: nameRaw.replace(/\(.*?\)/g, '').trim(),
        note: (nameRaw.match(/\((.*?)\)/) || [])[1] || null,
        party: partyCells[partyCells.length - 1] || null,
        alliance: allianceCells[allianceCells.length - 1] || null,
        wikiHref: (row[iName].html.match(/href="\.\/([^"#]+)"/) || [])[1] || null,
      };
      const key = `${no}|${conRaw}`;
      if (!byNo.has(key)) byNo.set(key, { state, no, constituency: conRaw.replace(/\s*\((SC|ST)\)\s*/, '').trim(), reserved: (conRaw.match(/\((SC|ST)\)/) || [])[1] || 'GEN', holders: [] });
      byNo.get(key).holders.push(rec);
    }
    seats.push(...byNo.values());
  }
  for (const s of seats) {
    const cur = s.holders[s.holders.length - 1];
    const vacated = cur.note && /(resign|died|death|disqualif|expel)/i.test(cur.note) && !/elected/i.test(cur.note);
    s.current = vacated ? null : cur;
    s.previous = s.holders.slice(0, -1).concat(vacated ? [cur] : []);
    delete s.holders;
  }
  return seats;
}

module.exports = { parseWiki };

if (require.main === module) {
  const seats = parseWiki(process.argv[2]);
  const byState = {};
  seats.forEach((s) => { byState[s.state] = (byState[s.state] || 0) + 1; });
  console.log('seats', seats.length, 'vacant', seats.filter((s) => !s.current).length);
  console.log(byState);
  console.log(JSON.stringify(seats.filter((s) => s.previous.length).slice(0, 4), null, 1));
  console.log(JSON.stringify(seats.slice(0, 2), null, 1));
}
