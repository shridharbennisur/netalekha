-- NetaLekha SQLite schema (real data only; NULL = not published by the source)
PRAGMA foreign_keys = ON;

CREATE TABLE parties (abbr TEXT PRIMARY KEY, name TEXT NOT NULL, alliance TEXT NOT NULL, color TEXT NOT NULL);

CREATE TABLE states (
  code TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT NOT NULL, region TEXT NOT NULL, capital TEXT,
  seats INTEGER NOT NULL, gsdp_lakh_cr REAL, gsdp_year TEXT, nominal_growth_pct REAL, growth_year TEXT,
  per_capita_inr INTEGER, per_capita_year TEXT, population_2011 INTEGER, area_km2 INTEGER, literacy_2011 REAL,
  tile_col INTEGER, tile_row INTEGER
);
CREATE TABLE state_gdp_history (state_code TEXT REFERENCES states(code), year TEXT, gsdp_lakh_cr REAL, PRIMARY KEY (state_code, year));
CREATE TABLE state_per_capita_history (state_code TEXT REFERENCES states(code), year TEXT, inr INTEGER, PRIMARY KEY (state_code, year));

CREATE TABLE mps (
  id INTEGER PRIMARY KEY,               -- Lok Sabha member number (mpsno); Rajya Sabha = 100000 + RS member number
  house TEXT NOT NULL DEFAULT 'LS',     -- 'LS' Lok Sabha | 'RS' Rajya Sabha
  nominated INTEGER, minister INTEGER, term_end TEXT,  -- Rajya Sabha: nominated by the President, current minister, term ends
  name TEXT NOT NULL, title TEXT, gender TEXT, age INTEGER, dob TEXT, education TEXT, profession TEXT,
  party TEXT REFERENCES parties(abbr), state_code TEXT REFERENCES states(code), constituency TEXT NOT NULL,
  seat_type TEXT, terms INTEGER, status TEXT NOT NULL,
  photo TEXT, sansad_url TEXT, myneta_url TEXT, prs_url TEXT, prs_period TEXT,
  assets_cr REAL, liabilities_cr REAL, criminal_cases INTEGER, affidavit_education TEXT,
  attendance_pct REAL, attendance_nat REAL, attendance_state REAL,
  debates INTEGER, debates_nat REAL, debates_state REAL,
  questions INTEGER, questions_nat REAL, questions_state REAL,
  private_bills INTEGER, private_bills_nat REAL,
  activity_score INTEGER, grade TEXT,
  service_start TEXT,                   -- Lok Sabha: first day in this Lok Sabha (PRS period start); Rajya Sabha: start of current term
  itr_fy TEXT, itr_income_inr INTEGER,  -- latest self income-tax return declared in the 2024 affidavit
  income_tax_dues_inr INTEGER, govt_dues_inr INTEGER, disputed_inr INTEGER, dues TEXT,  -- family totals as declared at nomination
  dues_notes TEXT, it_dues_contested INTEGER,  -- candidate's own notes (e.g. "under appeal")
  -- MPLADS (₹, 18th Lok Sabha, from the MPLADS-eSAKSHI public dashboard); NULL = MP not listed there
  mplads_allocated REAL, mplads_recommended_n INTEGER, mplads_recommended REAL, mplads_sanctioned_n INTEGER, mplads_sanctioned REAL,
  mplads_completed_n INTEGER, mplads_completed REAL, mplads_spent REAL, mplads_activities TEXT
);
CREATE TABLE mp_itr (mp_id INTEGER REFERENCES mps(id), fy TEXT, income_inr INTEGER);
CREATE TABLE pay_entitlements (id INTEGER PRIMARY KEY AUTOINCREMENT, item TEXT, amount_inr INTEGER, was_inr INTEGER, unit TEXT, kind TEXT,
  text TEXT, tax TEXT, source_title TEXT, source_url TEXT);
CREATE INDEX idx_mps_state ON mps(state_code);
CREATE INDEX idx_mps_house ON mps(house);
CREATE INDEX idx_mps_party ON mps(party);

CREATE TABLE mp_sessions (mp_id INTEGER REFERENCES mps(id), session TEXT, pct REAL);
CREATE TABLE mp_debates (mp_id INTEGER REFERENCES mps(id), date TEXT, title TEXT, type TEXT);

CREATE TABLE seats (
  state_code TEXT REFERENCES states(code), no INTEGER, constituency TEXT, reserved TEXT,
  mp_id INTEGER REFERENCES mps(id), history TEXT
);

CREATE TABLE gdp_national (year INTEGER PRIMARY KEY, gdp_usd_bn REAL, per_capita_usd REAL, growth_pct REAL, inflation_pct REAL, debt_pct_gdp REAL);
CREATE TABLE trade_fy (year TEXT PRIMARY KEY, merch_exports REAL, merch_imports REAL, services_exports REAL, services_imports REAL, total_exports REAL, total_imports REAL);
CREATE TABLE trade_calendar (year INTEGER PRIMARY KEY, exports_bn REAL, imports_bn REAL);
CREATE TABLE trade_partners (rank INTEGER, country TEXT PRIMARY KEY, exports_bn REAL, imports_bn REAL, total_bn REAL, balance_bn REAL);
CREATE TABLE net_fdi (year TEXT PRIMARY KEY, net_bn REAL);
CREATE TABLE budget_ministries (ministry TEXT PRIMARY KEY, crore INTEGER, share_pct REAL);
-- Centre ↔ States money (₹ crore)
-- fiscal_devolution: the state's share of Union taxes the Centre hands over (Union Budget, Receipt Budget Annex-4, budget estimates)
CREATE TABLE fiscal_devolution (fy TEXT, state_code TEXT REFERENCES states(code), share_pct REAL, amount_cr REAL, PRIMARY KEY (fy, state_code));
-- fiscal_gst: GST collected inside the state (CGST + SGST + IGST) and the SGST the state keeps before / after IGST settlement (GSTN)
CREATE TABLE fiscal_gst (fy TEXT, state_code TEXT REFERENCES states(code), cgst_cr REAL, sgst_cr REAL, igst_cr REAL, gst_total_cr REAL,
  sgst_pre_cr REAL, sgst_post_cr REAL, PRIMARY KEY (fy, state_code));
CREATE TABLE schemes (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, ministry TEXT, category TEXT, launched INTEGER, icon TEXT, description TEXT, url TEXT);
CREATE TABLE sources (id INTEGER PRIMARY KEY AUTOINCREMENT, publisher TEXT, dataset TEXT, url TEXT);
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
