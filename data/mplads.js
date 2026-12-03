// MPLADS — how an MP's constituency fund works. Rules quoted from the MPLADS Guidelines (1 April 2023, MoSPI);
// national totals are the headline figures shown on the public MPLADS-eSAKSHI dashboard.
const SRC = {
  guidelines: ['MPLADS Guidelines, 1 April 2023 (MoSPI)', 'https://pbeso.punjab.gov.in/esostatic/Static/PDF/MPLADS/Guidelines/MPLADSGuidelines2023.pdf'],
  dashboard: ['MPLADS-eSAKSHI public dashboard (MoSPI)', 'https://mplads.mospi.gov.in/digigov/dashboard.html'],
};

const ANNUAL = 50000000; // ₹5 crore a year per MP

// Headline totals for 18th Lok Sabha MPs (dashboard tiles, read on the date below)
const TOTALS = {
  as_of: '2026-12-03',
  allocated_cr: 8431.59,
  recommended_n: 120163, recommended_cr: 6390.83,
  sanctioned_n: 90657, sanctioned_cr: 4803.68,
  completed_n: 39821, completed_cr: 1973.27,
  spent_cr: 3286.29,
  calamity_n: 12, calamity_cr: 4.06,
};

// Same headline tiles for sitting Rajya Sabha members (house 1 on the dashboard)
const RS_TOTALS = {
  as_of: '2026-12-03',
  allocated_cr: 3171.22,
  recommended_n: 25175, recommended_cr: 2249.20,
  sanctioned_n: 19452, sanctioned_cr: 1717.93,
  completed_n: 9307, completed_cr: 767.13,
  spent_cr: 1233.69,
  calamity_n: 19, calamity_cr: 9.45,
};

// The life of one MPLADS work
const STEPS = [
  { icon: '🗣️', title: 'People ask', text: 'Residents, panchayats and local bodies tell the MP what the area needs: a classroom, a borewell, a road, a health-centre room.' },
  { icon: '✍️', title: 'MP recommends', text: 'The MP picks works and recommends them online on the eSAKSHI portal, earmarking money from their yearly ₹5 crore.' },
  { icon: '🏛️', title: 'District sanctions', text: 'The District Collector checks feasibility and must sanction or reject each recommendation within 45 days.' },
  { icon: '👷', title: 'Agency builds', text: 'An implementing agency (PWD, municipality, panchayat…) executes the work. Works are generally to be finished within a year of sanction.' },
  { icon: '💸', title: 'Payment & plaque', text: 'Vendors are paid on the portal stage by stage. Finished assets carry an MPLADS plaque, and works over ₹25 lakh get a third-party inspection.' },
];

// Rules worth knowing, with the guideline paragraph
const RULES = [
  ['💰', '₹5 crore every year for each MP, credited at the start of the financial year on the eSAKSHI portal. Unspent money carries forward to the next year.', '2.7, 10.4.4'],
  ['📍', 'Lok Sabha MPs recommend works inside their own constituency. Rajya Sabha MPs can recommend anywhere in their state.', '3.1.1'],
  ['🤝', 'At least 15% of each year’s money must go to areas where Scheduled Castes live and 7.5% to areas where Scheduled Tribes live.', ''],
  ['🧱', 'Only durable community assets: public buildings, schools, health, drinking water and sanitation, roads, farming, sports, parks, environment…', '2.2, 5.1.4'],
  ['🚫', 'Not allowed: running or maintenance costs, residential buildings, anything commercial or private, or naming the asset after a person.', '5.2'],
  ['🔧', 'Repairs and renovation are capped at ₹50 lakh a year in total.', '5.1.9'],
  ['🏢', 'Trusts and societies: at most ₹50 lakh a year in total, ₹1 crore per trust per term, and none where the MP or their family sits on the board.', '6.2.6.2–6.2.6.3'],
  ['🌊', 'Disasters: an MP can give up to ₹1 crore a year to areas hit by a calamity of severe nature anywhere in India.', '8.1'],
  ['🗓️', 'A new MP gets nothing for a year with under 3 months in office, half for 3–9 months, and the full ₹5 crore beyond 9 months. Money a predecessor left uncommitted passes to the new MP.', '10.4.3, 10.5.1'],
  ['🦠', 'MPLADS was suspended from April 2020 to November 2021 during COVID. No money was given for 2020-21.', '2.8'],
];

// What an MP does — the three jobs
const JOBS = [
  { icon: '📜', title: 'Makes laws', text: 'Debates and votes on bills, including the Union Budget. Can introduce a private member’s bill.', metric: 'debates' },
  { icon: '🔍', title: 'Holds the government to account', text: 'Asks ministers questions, raises urgent issues in Zero Hour, and scrutinises spending in parliamentary committees.', metric: 'questions' },
  { icon: '🏘️', title: 'Speaks for the constituency', text: 'Raises local problems in the House, follows up with ministries, steers MPLADS money to local works, and chairs the district DISHA committee that reviews central schemes.', metric: 'attendance' },
];

module.exports = { SRC, ANNUAL, TOTALS, RS_TOTALS, STEPS, RULES, JOBS };
