// Static reference data that is not a statistic: geography, party colours / 2024 pre-poll
// alliances, and descriptive scheme info. ALL numbers shown in NetaLekha come from
// data/real/dataset.json, built from official / cited sources by scripts/real-data/.

// [code, name, type, region, capital, tile col, tile row]
const STATES = [
  ['UP', 'Uttar Pradesh', 'State', 'North', 'Lucknow', 4, 3],
  ['MH', 'Maharashtra', 'State', 'West', 'Mumbai', 1, 5],
  ['WB', 'West Bengal', 'State', 'East', 'Kolkata', 5, 4],
  ['BR', 'Bihar', 'State', 'East', 'Patna', 5, 3],
  ['TN', 'Tamil Nadu', 'State', 'South', 'Chennai', 3, 7],
  ['MP', 'Madhya Pradesh', 'State', 'Central', 'Bhopal', 2, 4],
  ['KA', 'Karnataka', 'State', 'South', 'Bengaluru', 2, 6],
  ['GJ', 'Gujarat', 'State', 'West', 'Gandhinagar', 0, 4],
  ['AP', 'Andhra Pradesh', 'State', 'South', 'Amaravati', 3, 6],
  ['RJ', 'Rajasthan', 'State', 'North', 'Jaipur', 1, 3],
  ['OD', 'Odisha', 'State', 'East', 'Bhubaneswar', 4, 5],
  ['KL', 'Kerala', 'State', 'South', 'Thiruvananthapuram', 2, 7],
  ['TG', 'Telangana', 'State', 'South', 'Hyderabad', 2, 5],
  ['AS', 'Assam', 'State', 'North-East', 'Dispur', 7, 3],
  ['JH', 'Jharkhand', 'State', 'East', 'Ranchi', 4, 4],
  ['PB', 'Punjab', 'State', 'North', 'Chandigarh', 1, 1],
  ['CG', 'Chhattisgarh', 'State', 'Central', 'Raipur', 3, 4],
  ['HR', 'Haryana', 'State', 'North', 'Chandigarh', 2, 2],
  ['DL', 'Delhi', 'UT', 'North', 'New Delhi', 3, 2],
  ['JK', 'Jammu and Kashmir', 'UT', 'North', 'Srinagar', 2, 0],
  ['UK', 'Uttarakhand', 'State', 'North', 'Dehradun', 3, 1],
  ['HP', 'Himachal Pradesh', 'State', 'North', 'Shimla', 2, 1],
  ['AR', 'Arunachal Pradesh', 'State', 'North-East', 'Itanagar', 8, 2],
  ['GA', 'Goa', 'State', 'West', 'Panaji', 1, 6],
  ['MN', 'Manipur', 'State', 'North-East', 'Imphal', 7, 4],
  ['ME', 'Meghalaya', 'State', 'North-East', 'Shillong', 6, 3],
  ['TR', 'Tripura', 'State', 'North-East', 'Agartala', 6, 4],
  ['MZ', 'Mizoram', 'State', 'North-East', 'Aizawl', 7, 5],
  ['NL', 'Nagaland', 'State', 'North-East', 'Kohima', 8, 3],
  ['SK', 'Sikkim', 'State', 'North-East', 'Gangtok', 6, 2],
  ['AN', 'Andaman and Nicobar Islands', 'UT', 'South', 'Sri Vijaya Puram', 6, 7],
  ['CH', 'Chandigarh', 'UT', 'North', 'Chandigarh', 1, 2],
  ['DN', 'Dadra and Nagar Haveli and Daman and Diu', 'UT', 'West', 'Daman', 0, 5],
  ['LA', 'Ladakh', 'UT', 'North', 'Leh', 3, 0],
  ['LD', 'Lakshadweep', 'UT', 'South', 'Kavaratti', 1, 7],
  ['PY', 'Puducherry', 'UT', 'South', 'Puducherry', 4, 7],
];

// [abbr as used by sansad.in (normalised), alliance at the 2024 general election, colour]
const PARTIES = [
  ['BJP', 'NDA', '#f47230'], ['INC', 'INDIA', '#257de0'], ['SP', 'INDIA', '#ec4647'], ['AITC', 'INDIA', '#00b894'],
  ['DMK', 'INDIA', '#8b1a1a'], ['TDP', 'NDA', '#f2a600'], ['JD(U)', 'NDA', '#008a17'], ['SS(UBT)', 'INDIA', '#e8702a'],
  ['NCP(SP)', 'INDIA', '#1f7a8c'], ['SHS', 'NDA', '#d35400'], ['LJP(RV)', 'NDA', '#6a4ce2'], ['YSRCP', 'Others', '#1565c0'],
  ['RJD', 'INDIA', '#2e7d32'], ['CPI(M)', 'INDIA', '#c62828'], ['IUML', 'INDIA', '#1b5e20'], ['AAP', 'INDIA', '#0277bd'],
  ['JMM', 'INDIA', '#388e3c'], ['JD(S)', 'NDA', '#43a047'], ['CPI(ML)L', 'INDIA', '#b71c1c'], ['RLD', 'NDA', '#7cb342'],
  ['JKNC', 'INDIA', '#d32f2f'], ['CPI', 'INDIA', '#e53935'], ['VCK', 'INDIA', '#5e35b1'], ['NCP', 'NDA', '#00838f'],
  ['JSP', 'NDA', '#c2185b'], ['HAM', 'NDA', '#6d4c41'], ['AD(S)', 'NDA', '#8e24aa'], ['AGP', 'NDA', '#00897b'],
  ['UPPL', 'NDA', '#5d4037'], ['AJSU', 'NDA', '#f57f17'], ['SKM', 'NDA', '#ad1457'], ['RSP', 'INDIA', '#e57373'],
  ['KC', 'INDIA', '#4fc3f7'], ['MDMK', 'INDIA', '#9e9d24'], ['RLP', 'INDIA', '#fbc02d'], ['BAP', 'INDIA', '#795548'],
  ['AIMIM', 'Others', '#2e7d32'], ['SAD', 'Others', '#1a237e'], ['VPP', 'Others', '#ff7043'], ['ZPM', 'Others', '#26a69a'],
  ['ASP(KR)', 'Others', '#3949ab'], ['IND', 'Others', '#9e9e9e'],
  // Parties with Rajya Sabha members only
  ['BJD', 'Others', '#2e7d32'], ['AIADMK', 'NDA', '#1b5e20'], ['BRS', 'Others', '#e91e63'], ['RPI(A)', 'NDA', '#1e88e5'],
  ['MNM', 'INDIA', '#b71c1c'], ['RLM', 'NDA', '#ef6c00'], ['KC(M)', 'INDIA', '#039be5'], ['PMK', 'Others', '#fdd835'],
  ['NPP', 'NDA', '#ffb300'], ['DMDK', 'Others', '#c0ca33'], ['NOM', 'Nominated', '#78909c'],
];

// Flagship programmes — descriptive only; follow the official link for current figures.
// [name, ministry, category, launched, icon, what it does, official site]
const SCHEMES = [
  ['PM Gati Shakti National Master Plan', 'Commerce & Industry', 'Infrastructure', 2021, '🛤️', 'A GIS platform that lets rail, road, port, airport, waterway and logistics projects be planned together across ministries, cutting delays and costs.', 'https://pmgatishakti.gov.in'],
  ['Bharatmala Pariyojana', 'Road Transport & Highways', 'Infrastructure', 2017, '🛣️', 'Economic corridors, expressways, border and coastal roads that shorten freight times and connect markets.', 'https://morth.nic.in'],
  ['Sagarmala Programme', 'Ports, Shipping & Waterways', 'Infrastructure', 2015, '⚓', 'Port modernisation, port connectivity and port-led industrial growth along India\'s coastline.', 'https://sagarmala.gov.in'],
  ['Jal Jeevan Mission', 'Jal Shakti', 'Social', 2019, '🚰', 'Aims to give every rural household a functional tap-water connection.', 'https://ejalshakti.gov.in/jjmreport/JJMIndia.aspx'],
  ['Pradhan Mantri Awas Yojana', 'Housing & Urban Affairs / Rural Development', 'Social', 2015, '🏠', 'Financial help to build pucca houses for eligible urban and rural families.', 'https://pmay-urban.gov.in'],
  ['Ayushman Bharat PM-JAY', 'Health & Family Welfare', 'Health', 2018, '🏥', 'Health cover of up to ₹5 lakh per family per year for hospital care at empanelled hospitals.', 'https://pmjay.gov.in'],
  ['Production Linked Incentive (PLI)', 'Multiple ministries', 'Manufacturing', 2020, '🏭', 'Incentives linked to additional sales in sectors like electronics, pharma, autos and solar modules to grow domestic manufacturing.', 'https://www.investindia.gov.in/production-linked-incentives-schemes-india'],
  ['Digital India & UPI', 'Electronics & IT', 'Digital', 2015, '📲', 'Digital public infrastructure — Aadhaar, UPI payments, DigiLocker, ONDC — that lets citizens get services and pay online.', 'https://www.npci.org.in/what-we-do/upi/product-statistics'],
  ['PM-KISAN', 'Agriculture & Farmers Welfare', 'Agriculture', 2019, '🌾', '₹6,000 a year paid directly into the bank accounts of eligible farmer families.', 'https://pmkisan.gov.in'],
  ['Smart Cities Mission', 'Housing & Urban Affairs', 'Urban', 2015, '🏙️', 'Core infrastructure and technology projects in 100 selected cities.', 'https://smartcities.gov.in'],
  ['Swachh Bharat Mission', 'Jal Shakti / Housing & Urban Affairs', 'Social', 2014, '🧹', 'Household toilets, open-defecation-free villages and solid-waste management.', 'https://swachhbharatmission.ddws.gov.in'],
  ['PM Surya Ghar & renewable energy', 'New & Renewable Energy', 'Energy', 2024, '☀️', 'Rooftop solar subsidies for households alongside solar parks and the Green Hydrogen Mission.', 'https://pmsuryaghar.gov.in'],
  ['UDAN Regional Connectivity', 'Civil Aviation', 'Infrastructure', 2016, '✈️', 'Affordable flights to unserved and under-served airports.', 'https://www.aai.aero/en/rcs-udan'],
  ['MPLADS', 'Statistics & Programme Implementation', 'Local development', 1993, '🧾', 'Each MP can recommend ₹5 crore of local works a year in their constituency. Per-MP spending is published on the official portal.', 'https://mplads.mospi.gov.in'],
];

const SOURCES = [
  ['Lok Sabha Secretariat (sansad.in)', 'Members of the 18th Lok Sabha — name, party, constituency, status, age, terms, education', 'https://sansad.in/ls/members'],
  ['Rajya Sabha Secretariat (sansad.in)', 'Sitting Rajya Sabha members — name, party, state, term, age, terms served', 'https://sansad.in/rs/members'],
  ['PRS Legislative Research — MP Track', 'Attendance, debates, questions and private member bills per MP', 'https://prsindia.org/mptrack/18th-lok-sabha'],
  ['PRS Legislative Research — MP Track (Rajya Sabha)', 'Attendance, debates, questions and private member bills per Rajya Sabha member', 'https://prsindia.org/mptrack/rajya-sabha'],
  ['ADR / MyNeta — Rajya Sabha', 'Sitting Rajya Sabha members\' affidavits from their latest election — assets, liabilities, criminal cases, tax returns and dues', 'https://www.myneta.info/rajsab09aff/'],
  ['ADR / MyNeta', 'Lok Sabha 2024 winners\' affidavits — assets, liabilities, criminal cases', 'https://myneta.info/LokSabha2024/'],
  ['Wikipedia — List of members of the 18th Lok Sabha', 'Seat history: resignations, deaths and by-elections (ECI-cited)', 'https://en.wikipedia.org/wiki/List_of_members_of_the_18th_Lok_Sabha'],
  ['MoSPI / RBI (via Wikipedia)', 'State GSDP 2011-12 to 2022-23, nominal growth, per-capita NSDP', 'https://en.wikipedia.org/wiki/List_of_Indian_states_and_union_territories_by_GDP'],
  ['Census of India 2011 (via Wikipedia)', 'State population, area and literacy', 'https://en.wikipedia.org/wiki/States_and_union_territories_of_India'],
  ['IMF World Economic Outlook (via Wikipedia)', 'National GDP, per-capita GDP, growth, inflation', 'https://en.wikipedia.org/wiki/Economy_of_India'],
  ['Ministry of Commerce & Industry (via Wikipedia)', 'Trade FY 2023-24 to 2025-26 and top 25 partners', 'https://en.wikipedia.org/wiki/List_of_largest_trading_partners_of_India'],
  ['RBI (via Wikipedia)', 'Net foreign direct investment', 'https://en.wikipedia.org/wiki/Foreign_direct_investment_in_India'],
  ['Union Budget 2025-26 (via Wikipedia)', 'Ministry-wise budget estimates', 'https://en.wikipedia.org/wiki/2025_Union_budget_of_India'],
  ['MPLADS portal (MoSPI)', 'Per-MP fund release and expenditure', 'https://mplads.mospi.gov.in'],
  ['Gazette of India — G.S.R. 188(E), 21 Mar 2025', 'MP salary, daily allowance and pension (from 1 Apr 2023)', 'https://egazette.gov.in/WriteReadData/2025/261888.pdf'],
  ['Gazette of India — G.S.R. 204(E)–206(E), 27 Mar 2025', 'Constituency allowance, office expense allowance, furniture', 'https://egazette.gov.in/WriteReadData/2025/262026.pdf'],
  ['Lok Sabha Members\u2019 Handbook, Chapter IV', 'Travel, housing, electricity, water, phone and medical entitlements', 'https://sansad.in/uploads/Chapter4_a4bdf36c24_e1548c5b3a.pdf'],
  ['MPLADS Guidelines, 1 April 2023 (MoSPI)', 'Rules for the MP constituency fund', 'https://pbeso.punjab.gov.in/esostatic/Static/PDF/MPLADS/Guidelines/MPLADSGuidelines2023.pdf'],
  ['MPLADS-eSAKSHI public dashboard (MoSPI)', '18th Lok Sabha totals: allotted, recommended, sanctioned, completed, spent', 'https://mplads.mospi.gov.in/digigov/dashboard.html'],
  ['Union Budget — Receipt Budget, Annex-4 (Ministry of Finance)', 'Each state\u2019s share of Union taxes and duties handed over by the Centre (budget estimates)', 'https://www.indiabudget.gov.in/doc/rec/annex4.pdf'],
  ['GSTN — monthly GST revenue report for March', 'GST collected in each state over the financial year; SGST before and after IGST settlement', 'https://www.gst.gov.in/newsandupdates'],
  ['ADR / MyNeta — candidate affidavit pages', 'Income in tax returns, tax and government dues, disputed liabilities', 'https://myneta.info/LokSabha2024/'],
];

module.exports = { STATES, PARTIES, SCHEMES, SOURCES };
