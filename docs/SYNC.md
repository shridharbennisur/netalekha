# Keeping NetaLekha's data up to date

NetaLekha serves everything from one local SQLite file (`db/netalekha.db`). The sync API re-downloads one group of sources, rebuilds that file and switches the running server over to it. The site stays up throughout, and you don't need to restart anything.

On the hosted static site, syncs run on GitHub Actions instead (see [DEPLOY.md](DEPLOY.md)). On the local server, the easiest way is the **Data Sync admin page** at `/#/admin`. Sign in to get a Sync button for each source, live progress and a log, a Cancel button, and a history of past syncs showing what changed.

## Admin login

The admin signs in with an **email and password**. The account lives in its own SQLite database, `db/admin.db` (table `admins`), and not in `db/netalekha.db`, because every sync rebuilds that file.

**Created once.** On the first `npm start`, if there is no admin yet, the server creates one with email `admin@netalekha.local` and a random 16-character password. It writes those details to `ADMIN_CREDENTIALS.txt` in the project folder, readable only by your user. Later starts leave the account alone. Only a salted scrypt hash of the password is stored.

Change the email or password, in a terminal in the project folder:

```bash
npm run admin:password
```

It asks for an email and a new password (at least 10 characters, typed twice, hidden), saves them in `db/admin.db` and deletes `ADMIN_CREDENTIALS.txt`. On a hosted server you can set `ADMIN_EMAIL` and `ADMIN_PASSWORD` environment variables instead. `db/admin.db` and `ADMIN_CREDENTIALS.txt` are excluded from git.

| Protection | How |
|---|---|
| Session | Random 256-bit token in an `HttpOnly`, `SameSite=Strict` cookie (also `Secure` behind HTTPS), valid 8 hours. Sessions live in memory, so restarting the server signs everyone out. |
| Guessing | 5 wrong passwords from one address lock it out for 15 minutes, and each wrong try is slowed down. |
| Cross-site requests | Sync actions made with the session cookie must come from the site itself. |
| Public visitors | The public pages and read APIs need no login. The **Data Sync** menu link shows only when the browser's `localStorage` has `jd-role = admin`. That is set when you sign in and removed when you sign out, so public visitors never see the link. It only hides the link: the page and the sync API always check the real login. |

| Method | Path | What it does |
|---|---|---|
| `GET` | `/api/admin/me` | `{ signedIn, user, role, setup }`. `setup: false` means no admin account exists yet. |
| `POST` | `/api/admin/login` | Body `{ "email", "password" }`. Sets the session cookie and returns `{ signedIn, user, role: "admin" }`. |
| `POST` | `/api/admin/logout` | Ends the session. |

## What changes, and how often

| Group | What it refreshes | Source | How often the source changes | Suggested sync | Typical run |
|---|---|---|---|---|---|
| `totals` | MPLADS headline totals for each House (How Your MP Works page) | MPLADS-eSAKSHI dashboard tiles | **Every day** | Daily | < 1 min |
| `mplads` | Each MP's fund: allotted, recommended, sanctioned, paid out, completed, kinds of work; MPLADS ranking (includes `totals`) | MPLADS-eSAKSHI dashboard tables | **Every day** | Weekly or nightly | 30–60 min, ~350 MB |
| `activity` | Attendance, questions, debates, private member bills, activity score and grade, session attendance, recent debates, pay-vs-work ranking | PRS MP Track (Lok Sabha + Rajya Sabha) | **During and just after each session** (Budget Feb–Apr, Monsoon Jul–Aug, Winter Nov–Dec); unchanged between sessions | Weekly in session, once after it ends | 15–20 min |
| `members` | Who sits where: party, vacant seats, ministers, Rajya Sabha terms, seat history | sansad.in (both Houses), Wikipedia seat history | Occasionally: by-elections, deaths, resignations, Rajya Sabha elections, cabinet changes | Weekly | < 1 min |
| `affidavits` | Assets, liabilities, criminal cases, tax returns, tax and government dues | ADR / MyNeta | Only when new members are elected. An affidavit never changes once it is filed. | After a by-election or Rajya Sabha election | Minutes (about 7 s per new member) |
| `economy` | GDP, state GSDP and per-capita income, trade, partners, FDI, ministry budgets | Wikipedia tables citing MoSPI, RBI, IMF, Commerce, Union Budget | A few times a year | Monthly | < 1 min |
| `fiscal` | Centre ↔ States: each state's share of Union taxes (tax devolution), GST collected in each state, SGST before/after IGST settlement | Union Budget Receipt Budget Annex-4 (PDF); GSTN March GST report (PDF) | Once a year (Budget 1 Feb; GST full-year report early April) | Monthly | < 1 min (needs `pdftotext` from poppler on Linux; macOS uses its built-in PDF reader) |

**Does the data change every time you sync?** No. Only `totals` and `mplads` change daily. `activity` changes while Parliament is sitting, and the rest changes rarely. Every job reports exactly what changed (see `changes` below), and a sync with nothing new says *"No change: the sources had nothing new"*.

### Not synced (edit by hand)

These change only when a law, notification or guideline changes, so they are kept in code with their source:

| File | What | Changes when |
|---|---|---|
| `data/mp-pay.js` | MP salary, allowances, pension, perks | Government notifies new rates in the Gazette (last: March 2025) |
| `data/mplads.js` | MPLADS rules and steps (the headline totals are synced; these are only a fallback) | MoSPI revises the MPLADS Guidelines (last: April 2023) |
| `data/reference.js` | States, party colours and alliances, flagship schemes, source list | Alliances change, or a state or UT is formed |

After editing one of these, run `POST /api/sync/rebuild` to rebuild without downloading anything.

## API

All sync endpoints sit under `/api/sync`. The public read APIs (`/api/mps`, `/api/summary`, …) are unaffected.

| Method | Path | What it does |
|---|---|---|
| `GET` | `/api/sync` | Lists every group with its source, how often it changes, the suggested schedule and **when it was last synced**. Also returns the running job and the 5 most recent jobs. |
| `POST` | `/api/sync/<group>` | Starts a job and returns `202` with the job id. Groups can be combined: `/api/sync/members,totals`. |
| `POST` | `/api/sync/all` | Every group except `totals` (`mplads` already includes it). Can take over an hour. |
| `POST` | `/api/sync/rebuild` | Rebuilds the database from files already downloaded. Use it after editing `data/*.js`. |
| `GET` | `/api/sync/jobs` | Recent jobs (last 30, kept in `db/sync-jobs.json`). |
| `GET` | `/api/sync/jobs/<id>` | One job: `status`, current `step`, `log` (last 400 lines), `changes`, `error`. |
| `POST` | `/api/sync/jobs/<id>/cancel` | Stops a running job. The site keeps the database it had. |

**Query option:** `?force=0` reuses pages already downloaded and only fetches what's missing. By default a sync re-downloads everything in the group that can change. Affidavit detail pages are never re-downloaded, because they're fixed once filed.

**One job at a time.** Starting a second job while one runs returns `409` along with the running job.

**Job status values:** `queued` → `running` → `succeeded` | `failed` | `cancelled`.

**Safety:**
- A download that fails keeps the previous copy of that file.
- An MPLADS response that is cut off is rejected.
- The database is built in a temporary file (`db/netalekha.db.building`) and only swapped in once it is complete.
- If any step fails, the site keeps serving the old data.

### Access

Every sync call needs one of these, or it gets `401`:

- **A signed-in admin**: the session cookie from the admin page. This is how the Data Sync page works.
- **`SYNC_TOKEN`**: for scripts and cron. Start the server with a token and send `Authorization: Bearer <token>` (or an `X-Sync-Token` header).

```bash
SYNC_TOKEN="$(openssl rand -hex 24)" npm start
```

Calls from `localhost` are not trusted automatically. Behind a reverse proxy, every visitor would appear to come from localhost.

## Examples

Start a sync and watch it (from a script, with the token):

```bash
curl -X POST -H "Authorization: Bearer $SYNC_TOKEN" http://localhost:4321/api/sync/activity
# → {"job":{"id":"d951e013","status":"queued",…},"status_url":"/api/sync/jobs/d951e013"}

curl -H "Authorization: Bearer $SYNC_TOKEN" http://localhost:4321/api/sync/jobs/d951e013
```

A finished job:

```json
{
  "id": "110238ca", "groups": ["totals"], "force": true, "status": "succeeded", "duration_s": 18,
  "changes": {
    "summary": "2 figure(s) changed",
    "numbers": [
      { "what": "MPLADS Lok Sabha total: recommended ₹ crore", "before": 6390.83, "after": 6400.54 },
      { "what": "MPLADS Lok Sabha total: paid out ₹ crore", "before": 3286.29, "after": 3288.18 }
    ],
    "joined": [], "left": []
  }
}
```

`changes.joined` and `changes.left` list members who joined or left between the two databases, for example after a by-election.

## Scheduling (cron)

Run `crontab -e` and add lines like these. They need the server to be running with a `SYNC_TOKEN`; put the same token in the crontab.

```cron
SYNC_TOKEN=paste-the-same-token-here
# MPLADS totals every morning at 06:00
0 6 * * *   curl -s -X POST -H "Authorization: Bearer $SYNC_TOKEN" http://localhost:4321/api/sync/totals
# Members every Monday at 05:00
0 5 * * 1   curl -s -X POST -H "Authorization: Bearer $SYNC_TOKEN" http://localhost:4321/api/sync/members
# Parliament activity every Sunday at 03:00
0 3 * * 0   curl -s -X POST -H "Authorization: Bearer $SYNC_TOKEN" http://localhost:4321/api/sync/activity
# MPLADS works per MP every Saturday at 01:00 (long-running)
0 1 * * 6   curl -s -X POST -H "Authorization: Bearer $SYNC_TOKEN" http://localhost:4321/api/sync/mplads
# Economy on the 1st of each month
0 4 1 * *   curl -s -X POST -H "Authorization: Bearer $SYNC_TOKEN" http://localhost:4321/api/sync/economy
```

Jobs don't overlap: if one is still running, a later call returns `409` and does nothing.

## Without the server

The same steps work from a terminal:

```bash
npm run fetch -- --only=activity --force   # download one group
npm run build-data                          # rebuild data/real/dataset.json
npm run seed                                # rebuild db/netalekha.db
```

Groups: `members`, `activity`, `affidavits`, `totals`, `mplads`, `economy`, `fiscal`. Without `--only`, `fetch` runs every group. Without `--force`, it only fills gaps. Raw downloads are kept in `data/raw` (or `$RAW_DIR`).
