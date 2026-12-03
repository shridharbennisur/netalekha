// Turn a PDF into plain text with one table row per line, so the fiscal parsers can read it.
// Uses `pdftotext -layout` (poppler) when installed (Linux, GitHub Actions), otherwise macOS's built-in PDFKit.
const { execFileSync } = require('child_process');
const path = require('path');

function hasPdftotext() {
  try { execFileSync('pdftotext', ['-v'], { stdio: 'ignore' }); return true; } catch { return false; }
}

function pdfRows(file) {
  const abs = path.resolve(file);
  if (hasPdftotext()) return execFileSync('pdftotext', ['-layout', abs, '-'], { encoding: 'utf8', maxBuffer: 64 << 20 });
  if (process.platform === 'darwin') {
    return execFileSync('osascript', ['-l', 'JavaScript', path.join(__dirname, 'pdf-rows.jxa'), abs], { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] });
  }
  throw new Error('No PDF text tool found. Install poppler (apt install poppler-utils / brew install poppler).');
}

module.exports = { pdfRows };
