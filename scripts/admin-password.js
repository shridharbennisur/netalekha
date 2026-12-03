// Change the admin email and password used to sign in to the Data Sync page.
// Usage: npm run admin:password            (asks for an email and a password, input hidden)
// Saves a salted scrypt hash in db/admin.db and deletes ADMIN_CREDENTIALS.txt. Takes effect at once.
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { setAdmin, getAdmin, DEFAULT_EMAIL, CRED_FILE } = require('../auth');

const ROOT = path.join(__dirname, '..');
const MIN = 10;

function ask(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) rl._writeToOutput = (s) => { if (s.includes(question)) rl.output.write(s); }; // don't echo the password
    rl.question(question, (a) => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(a); });
  });
}

(async () => {
  if (!process.stdin.isTTY) { console.error('Run this in a terminal: npm run admin:password'); process.exit(1); }
  const current = getAdmin(ROOT)?.email || null;
  console.log(current ? `Changing the admin account (currently ${current}).` : 'Creating the admin account for the Data Sync page.');
  const email = ((await ask(`Email [${current || DEFAULT_EMAIL}]: `)).trim() || current || DEFAULT_EMAIL).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) { console.error('✖ That does not look like an email address.'); process.exit(1); }
  const pw = await ask(`New password (at least ${MIN} characters): `, true);
  if (pw.length < MIN) { console.error(`✖ Too short. Use at least ${MIN} characters.`); process.exit(1); }
  if ((await ask('Repeat password: ', true)) !== pw) { console.error('✖ The passwords do not match.'); process.exit(1); }
  setAdmin(ROOT, email, pw);
  const cred = path.join(ROOT, CRED_FILE);
  if (fs.existsSync(cred)) { fs.unlinkSync(cred); console.log(`Deleted ${CRED_FILE}.`); }
  console.log(`✔ Saved. Sign in at /#/admin with ${email}. Existing sessions stay signed in until they expire or the server restarts.`);
})();
