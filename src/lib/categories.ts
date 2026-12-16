/**
 * The standard expense categories. The first 16 are the list started in the
 * Oct-2025 sheet; Rent and Family support are added because they are large,
 * recurring and don't fit any of the 16.
 */
export const EXPENSE_CATEGORIES = [
  'Rent',
  'Groceries',
  'Dining out',
  'Transportation',
  'Refreshments',
  'Lunch at work',
  'Household supplies',
  'Subscription services',
  'Pet expenses',
  'Laundry',
  'Charity',
  'Health and wellness',
  'Miscellaneous',
  'Medicines',
  'Books',
  'Dress and garments',
  'Entertainment',
  'Family support',
] as const;

export const ASSET_CLASSES = ['Mutual funds', 'Stocks', 'Gold', 'Silver / ETF', 'Other'] as const;

type Rule = [RegExp, string];

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** Item-level rules, checked first. Order matters. */
const ITEM_RULES: Rule[] = [
  [/laundry|ironing/, 'Laundry'],
  [/hotstar|netflix|spotify|prime|hinge|bumble|youtube|subscription|recharge|wifi|canva|claude|linked?in/, 'Subscription services'],
  [/doctor|dental|dentist|medicine|hospital|nims|treatment|minox|ketocon|vitamin|probiotic|tablet|pharma/, 'Medicines'],
  [/gym|protein|protien|potein|grooming|skin|face ?wash|hair|massag|fragan|fragr|comb|nail/, 'Health and wellness'],
  [/\blunch\b/, 'Lunch at work'],
  [/dining|dinner|biriyani|biryani|biiyani|kfc|shawarma|restaurant|treat|\bbf\b|breakfast|mess/, 'Dining out'],
  [/fruit|juice|coffe|tea\b|chai|snack|drink|cocunut|coconut|unhealthy|starbucks|cake|toblerone|toblarone|ice ?cream/, 'Refreshments'],
  [/egg|chicken|fish|beef|mutton|veg|oats|peanut|dates|nuts|yoghurt|curd|milk|banan|grocer|zepto|blinkit/, 'Groceries'],
  [/petrol|diesel|fuel|bus|cab|taxi|auto|metro|train|flight|uber|ola\b|rapido|service|wash|toll|parking/, 'Transportation'],
  [/book|pen\b|pouch|course|exam/, 'Books'],
  [/cloth|shirt|dress|garment|shoe|purse|raincoat|rain coat|glove|glow|bel+t|towel|watch|casio/, 'Dress and garments'],
  [/charity|zakath|zakat|donation/, 'Charity'],
  [/electricity|gas\b|current|furlenco|chechi|cook|cleaner|hanger|cable|stand|mosquito|power ?bank|power ?bnk|thalayana|pillow|shoe polish|polish/, 'Household supplies'],
  [/movie|cricket|cicket|badminton|bowling|tour|trip|game/, 'Entertainment'],
];

/** Group-level (column A) rules, used when no item rule fits. */
const GROUP_RULES: Rule[] = [
  [/rent|deposit/, 'Rent'],
  [/travel|transport|petrol|vehicle/, 'Transportation'],
  [/entertain|trip|tour/, 'Entertainment'],
  [/food/, 'Dining out'],
  [/education|book/, 'Books'],
  [/room|house|household|maintain|maintaince/, 'Household supplies'],
  [/health|well ?being|grooming|gym/, 'Health and wellness'],
  [/hospital|medic|doctor/, 'Medicines'],
  [/homies|homeies|brother|family|father|umma|uppa|parents/, 'Family support'],
  [/charity|donation|zakat/, 'Charity'],
  [/dress|garment|cloth/, 'Dress and garments'],
  [/laundry/, 'Laundry'],
  [/recharge|subscription/, 'Subscription services'],
  [/pet/, 'Pet expenses'],
];

/**
 * Map a spreadsheet group label (column A) and item label (column B/C) onto a
 * standard category. Family support and Rent win at group level, since items
 * under them ("father", "umma") are people, not things.
 */
export function mapExpenseCategory(group: string, item: string): string {
  const g = norm(group);
  const i = norm(item);
  if (/rent/.test(g)) return 'Rent';
  if (/homies|homeies|brother|family/.test(g)) return 'Family support';
  if (/home visit/.test(g)) {
    // trips home: travel costs are transport, the rest is family spending
    if (/petrol|train|bus|cab|travel/.test(i)) return 'Transportation';
    return 'Family support';
  }
  if (i && i !== g) {
    for (const [re, cat] of ITEM_RULES) if (re.test(i)) return cat;
  }
  for (const [re, cat] of GROUP_RULES) if (re.test(g)) return cat;
  // a group with no sub-item ("movie", "dental") is itself the item
  for (const [re, cat] of ITEM_RULES) if (re.test(g)) return cat;
  return 'Miscellaneous';
}

export function mapAssetClass(label: string): string {
  const l = norm(label);
  if (/mutual|\bmf\b/.test(l)) return 'Mutual funds';
  if (/stock|share|equity|upstox|zerodha|groww/.test(l)) return 'Stocks';
  if (/gold/.test(l)) return 'Gold';
  if (/silver|etf/.test(l)) return 'Silver / ETF';
  return 'Other';
}
