// Tiny dependency-free HTML helpers for parsing downloaded source tables.
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', nabla: '∇' };

const decode = (s) => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);

const text = (html) => decode(html
  .replace(/<sup[\s\S]*?<\/sup>/gi, '')
  .replace(/<style[\s\S]*?<\/style>/gi, '')
  .replace(/<br\s*\/?>/gi, ' ')
  .replace(/<[^>]+>/g, ''))
  .replace(/\s+/g, ' ').trim();

// Expand an HTML table into a grid of {html, text} cells, honouring rowspan/colspan.
function tableGrid(tableHtml) {
  const rows = [...tableHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((m) => m[1]);
  const grid = []; const carry = []; // carry[col] = {cell, left}
  rows.forEach((rowHtml) => {
    const cells = [...rowHtml.matchAll(/<(td|th)([^>]*)>([\s\S]*?)<\/\1>/gi)].map((m) => ({
      tag: m[1].toLowerCase(),
      rowspan: Number((m[2].match(/rowspan\s*=\s*"?(\d+)/i) || [])[1] || 1),
      colspan: Number((m[2].match(/colspan\s*=\s*"?(\d+)/i) || [])[1] || 1),
      html: m[3], text: text(m[3]),
    }));
    const out = []; let col = 0; let ci = 0;
    while (ci < cells.length || (carry[col] && carry[col].left > 0)) {
      if (carry[col] && carry[col].left > 0) { out[col] = carry[col].cell; carry[col].left--; col++; continue; }
      if (ci >= cells.length) break;
      const c = cells[ci++];
      for (let k = 0; k < c.colspan; k++) {
        out[col] = c;
        if (c.rowspan > 1) carry[col] = { cell: c, left: c.rowspan - 1 };
        col++;
      }
    }
    grid.push(out);
  });
  return grid;
}

module.exports = { decode, text, tableGrid };
