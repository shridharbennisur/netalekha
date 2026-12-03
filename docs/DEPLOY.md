# Hosting JanDarpan for free (Vercel + GitHub Actions)

The public site is **static**: every page reads JSON files built from the database, so there is no server to run, scale or keep awake. A CDN serves it, which handles thousands of visitors at once at no cost. The data is kept fresh by a scheduled **GitHub Actions** workflow that commits the new database, and every commit redeploys the site.

```
GitHub Actions (on a schedule, or Run workflow)          Vercel (on every push)
  download one source → build dataset → build db            npm run export -- --no-photos
  → check it → fetch new photos → commit + push   ───────▶  → dist/ (HTML, JS, JSON, photos, downloads)
                                                            → served from the CDN
```

## What you need

- A **GitHub** account (free). Make the repository **public** if you want the code and data open source. Public repositories also get free Actions minutes.
- A **Vercel** account (free Hobby plan), signed in with GitHub. Cloudflare Pages works the same way; see below.
- Nothing to install on the host: JanDarpan has **no npm dependencies**. It needs Node 22.13 or later, which Vercel and GitHub Actions provide.

## 1. Put the project on GitHub

From the project folder:

```bash
git init -b main
git add .
git commit -m "JanDarpan"
```

Create an empty repository on github.com, then push to it:

```bash
git remote add origin https://github.com/<you>/jandarpan.git
git push -u origin main
```

Check that these are **committed**: `db/jandarpan.db`, `data/real/dataset.json` and `db/photos/`. The site is built from them.

Check that these are **not committed** (`.gitignore` already excludes them): `data/raw/` (600 MB of downloads), `dist/`, `db/admin.db`, `ADMIN_CREDENTIALS.txt` and `db/sync-jobs.json`.

## 2. Deploy on Vercel

1. vercel.com → **Add New… → Project** → import the GitHub repository.
2. Leave the settings alone. `vercel.json` already sets the build command (`npm run export -- --no-photos`), the output folder (`dist`) and the caching headers.
3. Click **Deploy**. The build takes about 10 seconds. Your site is live at `https://<project>.vercel.app`. Add your own domain under **Settings → Domains** if you have one.

## 3. Turn on the data sync

In the GitHub repository:

1. **Settings → Actions → General → Workflow permissions** → choose **Read and write permissions**, then save. The workflow needs this to commit new data.
2. **Actions** → **Sync data** → **Run workflow** → choose `all` with force **off** for the first run. That fills the download cache. It is slow the first time: MPLADS alone is about 350 MB.

After that, the schedule in `.github/workflows/sync.yml` runs on its own. Times are IST:

| When | What |
|---|---|
| Every day 06:00 | MPLADS headline totals |
| Monday 05:00 | Members (by-elections, ministers, Rajya Sabha terms) |
| Sunday 03:00 | Parliament activity (PRS attendance, questions, debates) |
| Saturday 01:00 | MPLADS works per MP |
| 2nd of each month 04:00 | Economy |

Each run writes a report of what changed on its Actions summary page. It commits **only if the new data passes the checks**: enough members in both Houses, and no sudden drop in affidavits or attendance. Otherwise the run fails, nothing is committed, and the site keeps its current data. GitHub emails you about failed runs.

To sync something now, use **Run workflow** and pick the group. GitHub's login protects this, so the static site needs no admin password. Its `/#/admin` page explains where to go.

## Good to know

- **If a source blocks GitHub's servers.** The runners are in the US. If an Indian government site refuses them, that group's run fails and the old data stays. In that case, run the sync on your own computer, either from the admin page or with `npm run refresh`, then run `npm run export` and commit `db/jandarpan.db`, `data/real/dataset.json` and `db/photos`.
- **Vercel's free Hobby plan is for non-commercial use.** For a commercial or organisation-run site, use Vercel Pro or Cloudflare Pages.
- **The local server still works.** `npm start` serves the same site with the live API, the admin login and the Data Sync page. Only the hosted copy is static.

## Cloudflare Pages instead of Vercel

Cloudflare Pages has unlimited bandwidth on its free plan, and is a good choice if traffic grows a lot.

Go to **Workers & Pages → Create → Pages → Connect to Git**, pick the repository, and set:

| Setting | Value |
|---|---|
| Build command | `npm run export -- --no-photos` |
| Output directory | `dist` |
| Environment variable | `NODE_VERSION` = `22` |

The GitHub Actions sync works the same way.

## Check the static build on your computer

```bash
npm run export
```

```bash
python3 -m http.server 4400 -d dist
```

Then open http://localhost:4400.
