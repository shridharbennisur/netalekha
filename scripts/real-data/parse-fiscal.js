// Parsers for the Centre ↔ States money tables. Input is row text from pdf-rows.js (one table row per line).
//
// parseAnnex4(text)  Union Budget, Receipt Budget Annex-4 "State-wise distribution of net proceeds of Union taxes
//                    and duties": each state's share (%) of the taxes the Centre shares, and the ₹ crore amount (BE).
// parseGstMarch(text) GSTN monthly revenue report for March (the whole financial year):
//                    Table 2: SGST collected in the state (pre-settlement) and SGST the state finally keeps after the
//                    IGST settlement (post-settlement), for this and the previous year.
//                    Table 3: all GST (CGST + SGST + IGST) collected inside the state by central and state tax officers.

const num = (s) => { const v = Number(String(s).replace(/,/g, '')); return Number.isFinite(v) ? v : null; };
const lines = (text) => text.split(/\r?\n/).map((l) => l.replace(/\t/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
const fyOf = (y1, y2) => `${y1}-${String(y2).slice(-2)}`;

function parseAnnex4(text) {
  const m = text.match(/FOR\s+BE\s+(\d{4})\s*-\s*(\d{2,4})/i);
  if (!m) throw new Error('Annex-4: year not found');
  const fy = fyOf(m[1], m[2]);
  const rows = [];
  for (const l of lines(text)) {
    const r = l.match(/^(\d{1,2})\.?\s+([A-Za-z][A-Za-z &.]*?[a-z])\s+(\d{1,2}\.\d{2,3})\s+((?:\d+(?:\.\d+)?\s*)+)/); // a side label may follow the numbers
    if (!r) continue;
    const vals = r[4].trim().split(' ').map(num).filter((v) => v != null);
    if (vals.length < 4) continue;
    rows.push({ name: r[2], share_pct: num(r[3]), amount_cr: vals[vals.length - 1] });
  }
  const share = rows.reduce((s, r) => s + r.share_pct, 0);
  if (rows.length < 25 || Math.abs(share - 100) > 0.05) throw new Error(`Annex-4 ${fy}: ${rows.length} states, shares add to ${share.toFixed(3)}%`);
  return { fy, rows };
}

// Words that only ever end a wrapped state name ("Andaman and Nicobar" / "Islands")
const TAIL = /^(Islands|Pradesh|Kashmir|Diu|Haveli|Nadu|Bengal)$/;

function parseGstMarch(text) {
  const m = text.match(/till\s+March,?\s+(\d{4})/i);
  if (!m) throw new Error('GST report: not a March (full-year) report');
  const y = Number(m[1]);
  const fy = fyOf(y - 1, y); const prev = fyOf(y - 2, y - 1);
  const t2s = text.search(/Table\s*-?\s*2\b/i); const t3s = text.search(/Table\s*-?\s*3\b/i);
  if (t2s < 0 || t3s < 0) throw new Error('GST report: tables 2/3 not found');
  const sgst = [];
  for (const l of lines(text.slice(t2s, t3s))) {
    const r = l.match(/^([A-Za-z][A-Za-z &.]*?[a-z])\s+([\d,]+)\s+([\d,]+)\s+(-?\d+)%\s+([\d,]+)\s+([\d,]+)\s+(-?\d+)%/);
    if (r && !/total/i.test(r[1])) sgst.push({ name: r[1], [prev]: { pre: num(r[2]), post: num(r[5]) }, [fy]: { pre: num(r[3]), post: num(r[6]) } });
  }
  const collected = [];
  // A long state name can wrap: its first part may sit on the line above the row (PDFKit) or below it (pdftotext).
  let pending = null; let above = null;
  for (const l of lines(text.slice(t3s))) {
    const r = l.match(/^(\d{1,2})\s+([A-Za-z][A-Za-z &.]*?[a-z])\s+((?:[\d,]+\s+){13}[\d,]+)/);
    if (!r) {
      if (/^[A-Za-z ]+$/.test(l)) { if (above == null && pending) above = l; else above = null; }
      else { above = null; pending = null; }
      continue;
    }
    if (above && pending) {
      if (TAIL.test(r[2])) r[2] = `${above} ${r[2]}`; else pending.name += ` ${above}`;
    }
    above = null;
    const v = r[3].trim().split(' ').map(num);
    const [cgst, sgstC, igst, total] = v.slice(10, 14);
    if (Math.abs(cgst + sgstC + igst - total) > 3) throw new Error(`GST report: row for ${r[2]} does not add up`);
    pending = { name: r[2], cgst, sgst: sgstC, igst, total };
    collected.push(pending);
  }
  if (sgst.length < 30 || collected.length < 30) throw new Error(`GST report ${fy}: only ${sgst.length} SGST rows and ${collected.length} collection rows`);
  return { fy, prev, sgst, collected };
}

module.exports = { parseAnnex4, parseGstMarch };
