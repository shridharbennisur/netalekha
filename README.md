# NetaLekha — every leader's record 📒🇮🇳

An open, citizen-friendly dashboard of India's Parliament: the 18th Lok Sabha and the sitting Rajya Sabha. It covers every MP's report card and declared assets, state-wise GDP, imports and exports, and Union Government spending. **It contains only real data from official or cited public sources.** Where a source publishes nothing, the site shows "—" and never fills in an estimate.

- **Zero dependencies.** It needs Node.js ≥ 22.13 and uses the built-in `node:sqlite`, so there is no `npm install`.
- **Free, open, local database.** Everything lives in one SQLite file at `db/netalekha.db`. Open it with any SQLite tool.
- **Every number links back to its source.** The Sources & Method page lists each dataset and its coverage.

## Run it

```bash
npm start            # http://localhost:4321  (uses the database already built)
```

## Host it for free

The public site can be hosted as a **static site** on Vercel or Cloudflare Pages, with no server, from a CDN that handles any amount of traffic for free. `npm run export` writes every API answer to JSON files in `dist/`, and a scheduled **GitHub Actions** workflow keeps the data fresh by committing each sync, which redeploys the site. Step-by-step instructions: **[docs/DEPLOY.md](docs/DEPLOY.md)**.

The data is open: the site's Sources page links to the full SQLite database and the dataset JSON.

## Rebuild from the sources

```bash
npm run refresh      # fetch → build-data → seed
```

| Step | What it does |
|---|---|
| `npm run fetch` | Downloads raw pages into `data/raw/`, politely (1 request/sec, cached, retried). Add `-- --only=<group>` for one group and `--force` to re-download. The first full run takes over an hour (MPLADS tables are large). |
| `npm run build-data` | Parses and cross-matches the sources into `data/real/dataset.json`. Constituency and name spellings are matched fuzzily. |
| `npm run seed` | Builds `db/netalekha.db` from the dataset and computes the activity score and grade. |

## Keep the data up to date

**Hosted (static) site:** syncs run on GitHub Actions (**Actions → Sync data → Run workflow**), on a schedule, see [docs/DEPLOY.md](docs/DEPLOY.md).

**Local server:** open **`/#/admin`** (the **Data Sync** page) and sign in. Each source has a **Sync now** button that re-downloads it, rebuilds the database and switches the site over without a restart. The first `npm start` creates the admin account once (email `admin@netalekha.local`, random password) in `db/admin.db` and writes the sign-in details to `ADMIN_CREDENTIALS.txt`. After signing in, change the password, which also deletes that file:

```bash
npm run admin:password
```

The **Data Sync** menu link shows only in a browser that has signed in as admin. Public visitors never see it.

Only MPLADS changes daily. Parliament activity changes during sessions, and the rest changes rarely. Scripts and cron can call the same sync API with a `SYNC_TOKEN`. See **[docs/SYNC.md](docs/SYNC.md)** for every endpoint, the security details, suggested schedules and cron examples.

## Sources

| Data | Source |
|---|---|
| MPs, party, constituency, age, terms, education, photo | Lok Sabha Secretariat, `sansad.in` member API |
| Attendance, debates, questions, private member bills, session attendance | PRS Legislative Research, MP Track |
| Declared assets, liabilities, criminal cases (2024 affidavits) | ADR / MyNeta, from affidavits filed with the Election Commission |
| Income in tax returns, income-tax and other government dues, disputed liabilities | ADR / MyNeta full affidavit page for each winner |
| MP salary, allowances, pension, furniture | Gazette of India, G.S.R. 188(E) (21 Mar 2025) and G.S.R. 204(E)–206(E) (27 Mar 2025) |
| Travel, housing, electricity, water, phone and medical perks | Lok Sabha Members' Handbook, Chapter IV |
| MPLADS rules | MPLADS Guidelines, 1 April 2023 (MoSPI) |
| MPLADS totals and per-MP works for the 18th Lok Sabha | MPLADS-eSAKSHI public dashboard (read 3 Dec 2026) |
| Rajya Sabha members: party, state, term, age, terms served | Rajya Sabha Secretariat, `sansad.in` member API |
| Rajya Sabha attendance, debates, questions | PRS Legislative Research, MP Track (Rajya Sabha) |
| Rajya Sabha assets, liabilities, criminal cases, tax returns and dues | ADR / MyNeta, affidavit from each member's latest Rajya Sabha election |
| MPLADS per Rajya Sabha member | MPLADS-eSAKSHI public dashboard (sitting Rajya Sabha members) |
| Seat history (resignations, deaths, by-elections, vacancies) | Wikipedia, List of members of the 18th Lok Sabha |
| State GSDP, growth and per-capita income | MoSPI, via the RBI Handbook tables on Wikipedia |
| Population, area and literacy | Census 2011 |
| National GDP, growth and inflation | IMF World Economic Outlook |
| Exports, imports and trading partners | Ministry of Commerce & Industry |
| Net FDI | RBI |
| Ministry-wise allocations | Union Budget 2025–26 |
| Flagship schemes | Official scheme portals (each one is linked) |
| Each state's share of Union taxes (tax devolution) | Union Budget, Receipt Budget Annex-4 (budget estimates, last three budgets) |
| GST collected in each state; SGST before and after IGST settlement | GSTN monthly GST revenue report for March (the full financial year) |

## Known gaps (shown honestly in the UI)

- **Centre ↔ States money is partial.** It shows GST collected in each state and the tax share the Centre hands back. Income tax and corporate tax by state are not included (the Income Tax Department's site blocks automated downloads), and neither are Finance Commission grants or central scheme money.
- **Affidavits: 477 of 539 sitting MPs.** MyNeta hides some rows behind a script, and this project deliberately does not get around that. By-election winners have no 2024 general-election affidavit. Both cases link to MyNeta.
- **Rajya Sabha affidavits are from different years.** Each member filed one at their own election (2020 to 2026), so assets and tax figures are not from the same date as the Lok Sabha's 2024 affidavits. Nominated members file no election affidavit.
- **Rajya Sabha activity covers all terms.** PRS counts a re-elected member's questions and debates across their terms, so "pay per question" and the value ranking only use first-term Rajya Sabha members. Pay estimates use the start of the current term.
- **Attendance: 479 Lok Sabha MPs.** PRS publishes no attendance for ministers or the Speaker, because they do not sign the register. They get no activity score; they are not given a zero.
- **MPLADS per MP** comes from the work-level tables on the MPLADS-eSAKSHI dashboard: money allotted, works sanctioned, payments made, works completed and kinds of work. 537 of 539 sitting MPs are listed there. MPs are ranked by the share of their allotment sanctioned (money the district has approved). The "works recommended" table is over 100 MB and slow to download; if it is missing, that row shows "—". Each table can take 5–15 minutes during `npm run fetch`.
- **State GSDP** is current to 2022–23, the latest year in the MoSPI series. Dadra & Nagar Haveli and Daman & Diu, Ladakh and Lakshadweep have no published GSDP.
- **Pay since joining** is an estimate: the fixed monthly pay (₹2,86,000) times the months served. The daily allowance and free services aren't included, because per-MP claims aren't published.
- **Tax dues** are what the MP declared at nomination in 2024 (MP + spouse + dependents), including amounts they say are under appeal. They may have been paid since.
- The **activity score** (0–100) only summarises parliamentary activity, weighted 40% attendance, 25% debates, 25% questions and 10% private member bills. It does not measure constituency work.

## Privacy

`sansad.in` also publishes MPs' phone numbers, emails and home addresses. NetaLekha deliberately does not store or show them. Profile pages link to the official Lok Sabha profile instead.

## Structure

```
server.js                     HTTP server: JSON API, photo proxy (sansad.in only), data downloads
api.js                        every read API as plain functions over the database (used by server.js and the export)
scripts/export-static.js      static build for Vercel / Cloudflare Pages → dist/
scripts/ci-report.js          before/after report and safety checks for the GitHub Actions sync
.github/workflows/sync.yml    scheduled data sync on GitHub Actions
vercel.json                   Vercel build settings and caching headers
sync.js                       sync API: re-download a source group, rebuild, hot-swap the database
auth.js                       admin login (hashed password, session cookie, lockout)
db/schema.sql, db/seed.js     SQLite schema and loader
data/reference.js             state list, party colours/alliances, scheme links, source list
scripts/real-data/            fetch-sources.js, build-dataset.js, parsers
public/                       single-page app (vanilla JS + Chart.js)
```

MIT licensed. Data remains the property of its publishers. Check the source before you quote a figure.
