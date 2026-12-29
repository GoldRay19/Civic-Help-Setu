export const FOOD_LABEL_REVIEWED_AT = '2026-12-28';

export const FOOD_MARKETS = Object.freeze([
  { id: 'us', label: 'United States', authority: 'U.S. Food and Drug Administration (FDA)' },
  { id: 'canada', label: 'Canada', authority: 'Canadian Food Inspection Agency (CFIA) / Health Canada' },
  { id: 'eu', label: 'European Union', authority: 'European Commission / Member State authorities' },
  { id: 'uk', label: 'United Kingdom', authority: 'Food Standards Agency / UK Government' },
  { id: 'australia-nz', label: 'Australia and New Zealand', authority: 'Food Standards Australia New Zealand (FSANZ) / DAFF' },
  { id: 'singapore', label: 'Singapore', authority: 'Singapore Food Agency (SFA)' },
]);

export const FOOD_TYPES = Object.freeze([
  { id: 'prepacked', label: 'Prepacked food' },
  { id: 'prepacked-direct-sale', label: 'Prepacked for direct sale' },
  { id: 'non-prepacked', label: 'Non-prepacked / food service' },
  { id: 'supplement', label: 'Supplement / special dietary food' },
  { id: 'beverage', label: 'Beverage' },
  { id: 'other', label: 'Other / not yet classified' },
]);

export const LABEL_ELEMENTS = Object.freeze([
  { id: 'product-name', label: 'Name / description of the food', question: 'Is the legal or prescribed name of the food correct for the destination market and product standard?' },
  { id: 'ingredients', label: 'Ingredient list and order', question: 'Are ingredients and components declared in the required order, format and language, including compound ingredients and additives?' },
  { id: 'allergens', label: 'Allergen declaration and emphasis', question: 'Are all destination-market priority allergens declared using the required names, location, format and emphasis?' },
  { id: 'nutrition', label: 'Nutrition information panel', question: 'Does this product category require a nutrition declaration, and does the panel use the destination market format and serving basis?' },
  { id: 'net-quantity', label: 'Net quantity / drained weight', question: 'Are quantity units, metric / customary declarations and drained-weight requirements correct for this market and product?' },
  { id: 'date-marking', label: 'Date marking and storage', question: 'Are use-by / best-before dates, storage conditions and shelf-life statements appropriate for the destination market?' },
  { id: 'operator', label: 'Responsible food business operator', question: 'Is the required manufacturer, importer, distributor or responsible operator name and address declared?' },
  { id: 'origin', label: 'Country of origin / provenance', question: 'Does this product category or claim trigger a mandatory origin or provenance declaration?' },
  { id: 'claims', label: 'Nutrition, health, organic and other claims', question: 'Are all claims authorised, substantiated and presented in the way required by the destination market?' },
  { id: 'language', label: 'Mandatory language and legibility', question: 'Is the mandatory information provided in the required official language(s), font size, contrast and placement?' },
  { id: 'lot-code', label: 'Lot / batch identification', question: 'Is the lot, batch or traceability code present and linked to the export documentation?' },
  { id: 'warnings', label: 'Warnings and special product statements', question: 'Are any category-specific warnings, instructions or special declarations required?' },
]);

export const FOOD_MARKET_SOURCES = Object.freeze([
  {
    id: 'us-fda-label',
    market: 'us',
    title: 'FDA — Food Allergies and Food Labels',
    url: 'https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/food-allergies',
    authority: 'U.S. Food and Drug Administration',
    lastVerified: '2026-12-28',
    officialScope: 'FDA explains US major food allergen declarations and the ways the allergen source can appear on a food label.',
    marketNotes: [
      'The FDA page describes the US major food allergen declaration framework, including sesame.',
      'For a US food export, also review the applicable FDA food labelling, nutrition, identity standard, facility and importer requirements for the product category.',
    ],
    timeSensitive: true,
  },
  {
    id: 'us-fda-industry',
    market: 'us',
    title: 'FDA — Industry food labelling guidance',
    url: 'https://www.fda.gov/food/food-labeling-nutrition',
    authority: 'U.S. Food and Drug Administration',
    lastVerified: '2026-12-28',
    officialScope: 'FDA food labelling and nutrition portal for industry guidance, regulations and compliance resources.',
    marketNotes: [
      'Product-specific requirements may apply to standardised foods, dietary supplements, infant formula, acidified foods and other regulated categories.',
      'Do not assume the US label is interchangeable with an Indian, Canadian or EU label.',
    ],
    timeSensitive: true,
  },
  {
    id: 'canada-cfia',
    market: 'canada',
    title: 'CFIA — Industry Labelling Tool',
    url: 'https://inspection.canada.ca/en/food-labels/labelling/industry',
    authority: 'Canadian Food Inspection Agency',
    lastVerified: '2026-12-28',
    officialScope: 'CFIA industry labelling resources for food businesses, including ingredient lists, allergens, nutrition, claims and other label requirements.',
    marketNotes: [
      'CFIA guidance states that most prepackaged foods with more than one ingredient require an ingredient list unless an exemption applies.',
      'Food allergens, gluten and added sulphites have prescribed declaration rules and exceptions; verify the exact product facts and current regulation.',
    ],
    timeSensitive: true,
  },
  {
    id: 'canada-allergens',
    market: 'canada',
    title: 'Health Canada — Food allergen labelling',
    url: 'https://www.canada.ca/en/health-canada/services/food-nutrition/food-labelling/allergen-labelling.html',
    authority: 'Health Canada',
    lastVerified: '2026-12-28',
    officialScope: 'Health Canada explains Canadian allergen labelling and precautionary allergen statements.',
    marketNotes: [
      'The Canadian allergen list and declaration approach must be checked against current Canadian rules; do not copy another market’s allergen list.',
      'Precautionary statements should not be used as a substitute for an allergen risk assessment.',
    ],
    timeSensitive: true,
  },
  {
    id: 'eu-mandatory',
    market: 'eu',
    title: 'European Commission — Mandatory food information',
    url: 'https://food.ec.europa.eu/food-safety/labelling-and-nutrition/food-information-consumers-legislation/mandatory-food-information_en',
    authority: 'European Commission',
    lastVerified: '2026-12-28',
    officialScope: 'European Commission summary of Regulation (EU) No 1169/2011 and mandatory information for prepacked and non-prepacked foods.',
    marketNotes: [
      'The EU framework includes the food name, ingredients, allergen information, net quantity, date marking, storage / use instructions, responsible operator and nutrition declaration, subject to product-specific rules and exemptions.',
      'Member States may adopt certain additional national measures. Check the destination Member State and product category.',
    ],
    timeSensitive: true,
  },
  {
    id: 'eu-business',
    market: 'eu',
    title: 'EU Your Europe — Food labelling rules for businesses',
    url: 'https://europa.eu/youreurope/business/product-rules-compliance/food/labelling-rules/index_en.htm',
    authority: 'European Union',
    lastVerified: '2026-12-28',
    officialScope: 'EU business portal overview of food labelling rules, ingredient and allergen emphasis and legibility.',
    marketNotes: [
      'Allergens present must be emphasised in the ingredient list or declared using the required alternative where no ingredient list is required.',
      'Minimum type-size and packaging-surface rules may apply; verify the current technical requirements.',
    ],
    timeSensitive: true,
  },
  {
    id: 'uk-gov',
    market: 'uk',
    title: 'UK Government — Packaging and labelling of food',
    url: 'https://www.gov.uk/government/publications/packaging-and-labelling/packaging-and-labelling',
    authority: 'UK Government / Food Standards Agency guidance',
    lastVerified: '2026-12-28',
    officialScope: 'UK guidance for food businesses on packaged food information, ingredients, allergens, QUID and related labelling topics.',
    marketNotes: [
      'The guidance describes emphasis of the 14 regulated allergens in the ingredients list where present as ingredients.',
      'Rules can differ between Great Britain and Northern Ireland for some retained / applicable EU food information requirements. Confirm the exact market.',
    ],
    timeSensitive: true,
  },
  {
    id: 'australia-fsanz',
    market: 'australia-nz',
    title: 'FSANZ — Food Standards Code and labelling',
    url: 'https://www.foodstandards.gov.au/food-standards-code',
    authority: 'Food Standards Australia New Zealand',
    lastVerified: '2026-12-28',
    officialScope: 'FSANZ provides the Australia New Zealand Food Standards Code, including food labelling and allergen declarations.',
    marketNotes: [
      'The Food Standards Code applies to both Australia and New Zealand, but enforcement, imported food and border processes may involve separate national authorities.',
      'Check the current version of Standard 1.2.3, Schedule 9 and the product-specific standards.',
    ],
    timeSensitive: true,
  },
  {
    id: 'australia-daff',
    market: 'australia-nz',
    title: 'Australian Government — Mandatory allergen labelling notice for importers',
    url: 'https://www.agriculture.gov.au/biosecurity-trade/import/goods/food/notices/ifn10-25',
    authority: 'Department of Agriculture, Fisheries and Forestry',
    lastVerified: '2026-12-28',
    officialScope: 'Australian Government notice for food importers about mandatory allergen declarations and the Food Standards Code.',
    marketNotes: [
      'The notice explains the plain-English allergen declaration format and transition period for the Australian requirements.',
      'Confirm whether any transitional stock provisions remain relevant to the product and import date.',
    ],
    timeSensitive: true,
  },
  {
    id: 'singapore-sfa',
    market: 'singapore',
    title: 'Singapore Food Agency — Food allergy and labelling',
    url: 'https://www.sfa.gov.sg/food-safety-tips/food-risk-concerns/food-allergy-intolerance',
    authority: 'Singapore Food Agency',
    lastVerified: '2026-12-28',
    officialScope: 'SFA explains allergen declarations in prepacked foods under Singapore Food Regulations and consumer-facing allergen information.',
    marketNotes: [
      'Singapore requires relevant ingredients and additives in prepacked foods to be declared in descending order by weight, with specified hypersensitivity ingredients identified.',
      'Precautionary allergen labelling should be supported by an actual cross-contact risk assessment and truthful substantiation.',
    ],
    timeSensitive: true,
  },
]);

export function getFoodMarket(id) {
  return FOOD_MARKETS.find((item) => item.id === id) || null;
}

export function getFoodMarketSources(marketId) {
  return FOOD_MARKET_SOURCES.filter((item) => item.market === marketId);
}

export function getFoodSourceFreshness(source, today = FOOD_LABEL_REVIEWED_AT) {
  if (!source?.lastVerified) return { state: 'unverified', label: 'Verification date unavailable' };
  const age = Math.floor((Date.parse(today) - Date.parse(source.lastVerified)) / 86400000);
  if (!Number.isFinite(age) || age < 0) return { state: 'unknown', label: 'Verification date unclear' };
  if (age > 180) return { state: 'outdated', label: 'Re-check official guidance' };
  if (age > 90) return { state: 'review-soon', label: 'Review recommended' };
  return { state: 'recent', label: 'Recently reviewed' };
}

export function buildFoodLabelReview(input) {
  const errors = [];
  const market = getFoodMarket(input?.marketId);
  if (!market) errors.push('Choose a destination market.');
  if (!String(input?.productName || '').trim()) errors.push('Enter the food product name.');
  if (String(input?.productName || '').length > 120) errors.push('Keep the product name under 120 characters.');
  if (!FOOD_TYPES.some((item) => item.id === input?.foodType)) errors.push('Choose the food presentation type.');
  if (!String(input?.exportFormat || '').trim()) errors.push('Choose the intended label format.');
  if (errors.length) return { ok: false, errors };
  const questions = LABEL_ELEMENTS.map((item) => ({
    id: item.id,
    label: item.label,
    question: item.question,
    status: 'not-reviewed',
  }));
  const marketSources = getFoodMarketSources(input.marketId);
  return {
    ok: true,
    review: {
      productName: input.productName.trim(),
      market,
      foodType: input.foodType,
      exportFormat: input.exportFormat,
      questions,
      sources: marketSources,
      status: 'not-a-compliance-assessment',
      notice: 'This checklist does not determine compliance. Confirm each item against the current official rules and obtain qualified regulatory review before printing or exporting.',
      generatedAt: new Date().toISOString(),
    },
  };
}

export function getFoodExportChecklist() {
  return [
    'Confirm the destination country and, where applicable, the specific state, province or EU Member State.',
    'Classify the food product and whether it is prepacked, prepacked for direct sale, non-prepacked, a supplement or a special dietary food.',
    'Check the destination market definition, standard of identity and product-specific regulations.',
    'Review the ingredient list, compound ingredients, additives and processing aids against the destination rules.',
    'Complete a documented allergen risk assessment and verify each market’s priority allergen declaration and emphasis requirements.',
    'Check nutrition declaration format, serving basis, units, claims and exemptions for the product category.',
    'Verify net quantity, date marking, storage instructions, lot / batch coding and traceability information.',
    'Confirm responsible importer / operator details, origin / provenance declarations and language / legibility rules.',
    'Check any special warnings, fortification, novel food, organic, health or nutrition claim requirements.',
    'Have the final artwork and supporting technical file reviewed by a qualified regulatory professional for the destination market.',
  ];
}

export function getFoodPrivacyNotice() {
  return 'Do not enter supplier passwords, customer names, personal contact details, private buyer records or confidential formula information. Use generic product descriptions in this preparation workspace.';
}

export function getFoodScopeNotice() {
  return 'This is a source-linked preparation checklist, not an automated label-compliance verdict. Requirements vary by product category, packaging, destination sub-jurisdiction, import route and current law.';
}

export function validateFoodReviewNote(value) {
  const text = String(value || '');
  if (text.length > 500) return { ok: false, message: 'Keep the internal review note under 500 characters.' };
  if (/\b\d{10,17}\b|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(text)) {
    return { ok: false, message: 'Remove personal identity numbers and contact details from the note.' };
  }
  return { ok: true };
}
