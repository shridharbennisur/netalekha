// What a Lok Sabha MP is entitled to, quoted from official notifications and the Lok Sabha handbook.
// Rates in force for the whole 18th Lok Sabha (revised with effect from 1 April 2023).
const SRC = {
  gsr188: ['Gazette of India, G.S.R. 188(E), 21 Mar 2025 — Ministry of Parliamentary Affairs', 'https://egazette.gov.in/WriteReadData/2025/261888.pdf'],
  gsr204: ['Gazette of India, G.S.R. 204(E)–206(E), 27 Mar 2025 — Joint Committee of Parliament', 'https://egazette.gov.in/WriteReadData/2025/262026.pdf'],
  handbook: ['Lok Sabha Members’ Handbook, Chapter IV “Amenities to Members”', 'https://sansad.in/uploads/Chapter4_a4bdf36c24_e1548c5b3a.pdf'],
  mplads: ['MPLADS Guidelines, Ministry of Statistics & Programme Implementation', 'https://mplads.mospi.gov.in/'],
  it: ['Income-tax Act, 1961, section 10(17)', 'https://incometaxindia.gov.in/'],
};

// kind: monthly | daily | one_time | yearly_in_kind | pension | constituency
// tax: how the Income-tax Act treats it
const ENTITLEMENTS = [
  { item: 'Salary', amount: 124000, unit: 'per month', kind: 'monthly', tax: 'Taxable (income from other sources)', was: 100000, src: 'gsr188' },
  { item: 'Constituency allowance', amount: 87000, unit: 'per month', kind: 'monthly', tax: 'Exempt — sec 10(17)', was: 70000, src: 'gsr204' },
  { item: 'Office expense — staff (computer-literate person)', amount: 50000, unit: 'per month', kind: 'monthly', tax: 'Office expense (paid for staff)', was: 40000, src: 'gsr204' },
  { item: 'Office expense — stationery & postage', amount: 25000, unit: 'per month', kind: 'monthly', tax: 'Office expense', was: 20000, src: 'gsr204' },
  { item: 'Daily allowance', text: 'For each day on duty while Parliament or a committee sits; paid only after signing the register', amount: 2500, unit: 'per day', kind: 'daily', tax: 'Exempt — sec 10(17)', was: 2000, src: 'gsr188' },
  { item: 'Furniture for Delhi residence — durable', amount: 100000, unit: 'once per term', kind: 'one_time', was: 80000, src: 'gsr204' },
  { item: 'Furniture for Delhi residence — non-durable', amount: 25000, unit: 'once per term', kind: 'one_time', was: 20000, src: 'gsr204' },
  { item: 'Air travel', text: '34 single air journeys a year anywhere in India (spouse/companion can use up to 8 of them); unused journeys carry over', kind: 'in_kind', src: 'handbook' },
  { item: 'Rail travel', text: 'Free non-transferable rail pass — AC first class / executive class on any train, with one companion in AC two-tier; spouse pass too', kind: 'in_kind', src: 'handbook' },
  { item: 'Road travel', text: '₹16 per km road mileage for duty journeys', kind: 'in_kind', src: 'handbook' },
  { item: 'Electricity & water', text: 'Up to 50,000 units of electricity and 4,000 kilolitres of water a year free at the Delhi residence', kind: 'in_kind', src: 'handbook' },
  { item: 'Phone & internet', text: '1,50,000 free local calls a year (incl. 50,000 for internet), two mobile connections, broadband up to ₹1,500 a month paid by Government', kind: 'in_kind', src: 'handbook' },
  { item: 'Housing', text: 'Government flat or hostel accommodation in New Delhi for the term (free transit room until it is allotted)', kind: 'in_kind', src: 'handbook' },
  { item: 'Medical care', text: 'Central Government Health Scheme (CGHS) for the member and dependent family', kind: 'in_kind', src: 'handbook' },
  { item: 'Vehicle advance', text: 'Loan of up to ₹4 lakh to buy a vehicle, recovered from salary', kind: 'in_kind', src: 'handbook' },
  { item: 'Pension after leaving office', amount: 31000, unit: 'per month', kind: 'pension', text: 'plus ₹2,500 a month for every year served beyond five', was: 25000, src: 'gsr188' },
  { item: 'MPLADS development fund', amount: 50000000, unit: 'per year', kind: 'constituency', text: '₹5 crore a year that the MP recommends works for; spent by the district administration', src: 'mplads' },
];

const MONTHLY_FIXED = ENTITLEMENTS.filter((e) => e.kind === 'monthly').reduce((s, e) => s + e.amount, 0); // ₹2,86,000
const TERM_START = '2024-06-24'; // first sitting of the 18th Lok Sabha

module.exports = { SRC, ENTITLEMENTS, MONTHLY_FIXED, TERM_START };
