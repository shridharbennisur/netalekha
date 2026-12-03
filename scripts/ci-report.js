// Compare the database before and after a sync (used by the GitHub Actions workflow).
// Prints a Markdown report, writes a one-line summary for the commit message, and FAILS (exit 1)
// if the new database looks broken, so bad data is never committed or deployed.
//
// Usage: node scripts/ci-report.js <before.db> <after.db> [summary-file]
const fs = require('fs');
const { createApi } = require('../api');
const { diff } = require('../sync');

const [before, after, summaryFile] = process.argv.slice(2);
const b = createApi(after).snapshot();
const a = before && fs.existsSync(before) ? createApi(before).snapshot() : { numbers: {}, members: {} };
const d = diff(a, b);
const n = b.numbers;

// Sanity checks: a failed download must not wipe out the site
const problems = [];
if (n['Lok Sabha: sitting members'] < 450) problems.push(`only ${n['Lok Sabha: sitting members']} Lok Sabha members`);
if (n['Rajya Sabha: sitting members'] < 150) problems.push(`only ${n['Rajya Sabha: sitting members']} Rajya Sabha members`);
if (d.left.length > 40) problems.push(`${d.left.length} members would disappear at once`);
for (const k of ['Lok Sabha: affidavits', 'Lok Sabha: members with attendance', 'Rajya Sabha: affidavits']) {
  if (a.numbers[k] > 0 && n[k] < a.numbers[k] * 0.8) problems.push(`${k} fell from ${a.numbers[k]} to ${n[k]}`);
}

const out = [`### ${problems.length ? '✖ Sync rejected' : '✔ Sync result'}: ${d.summary}`, ''];
if (problems.length) out.push('**Not committed, the site keeps its current data.** Problems found:', ...problems.map((p) => `- ${p}`), '');
if (d.numbers.length) {
  out.push('| What | Before | After |', '|---|---:|---:|');
  for (const x of d.numbers) out.push(`| ${x.what} | ${x.before ?? '—'} | ${x.after ?? '—'} |`);
  out.push('');
}
if (d.joined.length) out.push(`**Joined (${d.joined.length}):** ${d.joined.join(', ')}`, '');
if (d.left.length) out.push(`**Left (${d.left.length}):** ${d.left.join(', ')}`, '');
console.log(out.join('\n'));
if (summaryFile) fs.writeFileSync(summaryFile, d.summary);
process.exit(problems.length ? 1 : 0);
