/**
 * @file seed-quality-complaint-engine.js
 * @description Pure domain logic for Issue #7816: guided complaint pathway for
 * suspected defective seeds, fertilizers, or pesticides, covering purchase proof,
 * missing invoices, multiple sellers, product batch ambiguity, safe evidence
 * capture, state-specific inspection authority routing, source-backed timelines,
 * official remedies, and privacy safeguards.
 *
 * Reuses verified .gov.in/.nic.in sources, state options, helplines, and privacy
 * redaction helpers from src/features/seedFertilizerDealerVerification/.
 * Runs entirely in-browser; zero live API calls or real personal data.
 */

import {
  CENTRAL_HELPLINES,
  OFFICIAL_SOURCES,
  STATE_OPTIONS,
} from '../../features/seedFertilizerDealerVerification/catalog.js';
import {
  csvCell,
  maskReferenceCode,
  redactSensitiveText,
  scanSensitiveInput,
} from '../../features/seedFertilizerDealerVerification/privacy.js';

export { CENTRAL_HELPLINES, STATE_OPTIONS };

export const INPUT_TYPES = Object.freeze([
  {
    id: 'seeds',
    label: 'Seeds',
    statute: 'Seeds Act, 1966 & Seeds (Control) Order, 1983',
    inspectorTitle: 'Authorised State Seed Inspector',
    licenceForm: 'Form B (Seed Dealer Licence)',
    receiptRequirement: 'Purchase bill / cash memo showing dealer details, crop, variety, lot/tag number, date, and quantity',
    samplingSummary:
      'Under Section 15 of the Seeds Act, 1966, an authorised Seed Inspector draws a representative sample split into three parts: one for the seller, one for the State Seed Laboratory, and one retained for court/re-testing.',
    sourceIds: ['sathi-seedtrace', 'indiacode-acts'],
  },
  {
    id: 'fertilizers',
    label: 'Fertilizers',
    statute: 'Fertiliser (Control) Order, 1985 (under Essential Commodities Act, 1955)',
    inspectorTitle: 'Authorised Fertiliser Inspector',
    licenceForm: 'Form A2 (Acknowledgement) & Form O (Certificate of Source)',
    receiptRequirement: 'Form M cash/credit memorandum (mandatory under FCO Cl. 5) plus e-POS slip for subsidized stock',
    samplingSummary:
      'Under Clause 28 of FCO, 1985, a Fertiliser Inspector records sampling details in Form J (in duplicate) and draws three wax-sealed samples; Form K accompanies the lab sample.',
    sourceIds: ['e-urvarak-ifms', 'da-gov-in', 'indiacode-acts'],
  },
  {
    id: 'pesticides',
    label: 'Pesticides / Insecticides',
    statute: 'Insecticides Act, 1968',
    inspectorTitle: 'Authorised Insecticide Inspector',
    licenceForm: 'State Insecticide Sale Licence',
    receiptRequirement: 'Purchase invoice listing brand/technical name, batch number, manufacturing/expiry date, and seller licence number',
    samplingSummary:
      'Under Section 22 of the Insecticides Act, 1968, an authorised Insecticide Inspector divides the sample into three portions (unless in small sealed containers), delivering one to the person from whom it was taken, one to the Insecticide Analyst, and retaining one for court production.',
    sourceIds: ['indiacode-acts', 'da-gov-in'],
  },
]);

export const INVOICE_STATUS_OPTIONS = Object.freeze([
  { id: 'available', label: 'Invoice / cash memo available' },
  { id: 'partial', label: 'Partial, faded, or missing key fields' },
  { id: 'missing', label: 'Invoice lost or missing' },
  { id: 'refused', label: 'Dealer refused to issue a receipt' },
]);

export const BATCH_STATUS_OPTIONS = Object.freeze([
  { id: 'clear', label: 'Clear and matches invoice' },
  { id: 'partially_legible', label: 'Partially legible or faded label' },
  { id: 'missing_tag', label: 'Missing seed tag or batch number' },
  { id: 'conflicting', label: 'Packet and invoice batch conflict' },
  { id: 'mixed_packets', label: 'Multiple packets / lots mixed in use' },
]);

export const SAFE_EVIDENCE_CHECKS = Object.freeze([
  {
    id: 'keep_original_pack',
    label: 'Original packet, bag, tag, and stitched seal kept intact (do not alter labels)',
    inputTypes: ['seeds', 'fertilizers', 'pesticides'],
    critical: true,
  },
  {
    id: 'separate_lots',
    label: 'Remaining unused input stored separately by seller and batch (never merged)',
    inputTypes: ['seeds', 'fertilizers', 'pesticides'],
    critical: true,
  },
  {
    id: 'ppe_safety',
    label: 'Protective gear used and damaged pesticide containers kept away from children/livestock',
    inputTypes: ['pesticides'],
    critical: true,
  },
  {
    id: 'no_trespass',
    label: 'Photos taken only from your own field/stock or public view (no godown trespass or confrontation)',
    inputTypes: ['seeds', 'fertilizers', 'pesticides'],
    critical: false,
  },
  {
    id: 'dated_symptoms',
    label: 'Field observations dated with sowing/application date, weather, and irrigation notes',
    inputTypes: ['seeds', 'fertilizers', 'pesticides'],
    critical: false,
  },
  {
    id: 'privacy_check',
    label: 'No Aadhaar, PAN, full bank/UPI details, mobile numbers, or identifiable bystanders included',
    inputTypes: ['seeds', 'fertilizers', 'pesticides'],
    critical: true,
  },
]);

/**
 * Only authoritative, source-backed statutory time limits are listed here.
 * Any state-specific inspection SLA or non-statutory turnaround is deliberately
 * omitted as a fixed number and flagged for official local verification.
 */
export const AUTHORITATIVE_TIMELINES = Object.freeze([
  {
    id: 'seeds-csl-report',
    inputTypes: ['seeds'],
    statute: 'Seeds Act, 1966',
    sectionOrClause: 'Section 16(2)',
    period: 'Within 1 month from receipt of sample',
    trigger: 'Applies when a court sends the retained sample to the Central Seed Laboratory after prosecution is instituted and a party disputes the State Seed Analyst report.',
    sourceId: 'indiacode-acts',
    confidence: 'statute_backed',
    caveat: 'Court-referred re-testing only; viability/shelf-life of seed lots matters because delayed requests can compromise re-testing.',
  },
  {
    id: 'seeds-state-analyst',
    inputTypes: ['seeds'],
    statute: 'Seeds Act, 1966',
    sectionOrClause: 'Section 16(1)',
    period: 'No fixed statutory day count ("as soon as may be")',
    trigger: 'Initial analysis by the State Seed Analyst after receiving a sample from a Seed Inspector.',
    sourceId: 'indiacode-acts',
    confidence: 'no_fixed_statutory_days',
    caveat: 'State Agriculture Department circulars may set administrative targets — confirm the current timeline with your district Seed Inspector.',
  },
  {
    id: 'fco-sample-dispatch',
    inputTypes: ['fertilizers'],
    statute: 'Fertiliser (Control) Order, 1985',
    sectionOrClause: 'Clause 30(1)',
    period: 'Within 7 days from drawal of sample',
    trigger: 'Authorised Fertiliser Inspector must dispatch the sealed sample along with Form K memorandum to a notified testing laboratory.',
    sourceId: 'da-gov-in',
    confidence: 'statute_backed',
    caveat: 'Laboratory analysis duration depends on fertilizer category (inorganic, organic, or bio-fertilizer). Verify latest notified FCO amendment PDF on da.gov.in before citing specific lab day counts.',
  },
  {
    id: 'insecticides-analyst-report',
    inputTypes: ['pesticides'],
    statute: 'Insecticides Act, 1968',
    sectionOrClause: 'Section 24(1)',
    period: 'Within 30 days of receiving the sample',
    trigger: 'Insecticide Analyst delivers a signed test/analysis report to the Insecticide Inspector.',
    sourceId: 'indiacode-acts',
    confidence: 'statute_backed',
    caveat: 'Confirm any later state rules or Central Gazette amendments on India Code.',
  },
  {
    id: 'insecticides-controversion-notice',
    inputTypes: ['pesticides'],
    statute: 'Insecticides Act, 1968',
    sectionOrClause: 'Section 24(3)',
    period: 'Within 28 days of receiving the analyst report',
    trigger: 'Person from whom the sample was taken notifies the Inspector or Court in writing if intending to adduce evidence controverting the report.',
    sourceId: 'indiacode-acts',
    confidence: 'statute_backed',
    caveat: 'Applies to statutory proceedings after the analyst report is served.',
  },
  {
    id: 'insecticides-cil-report',
    inputTypes: ['pesticides'],
    statute: 'Insecticides Act, 1968',
    sectionOrClause: 'Section 24(4)',
    period: 'Within 30 days under court reference',
    trigger: 'Central Insecticides Laboratory completes testing and sends its report to the court on re-testing reference.',
    sourceId: 'indiacode-acts',
    confidence: 'statute_backed',
    caveat: 'Preserves statutory re-testing before product expiry; report promptly while stock remains viable.',
  },
  {
    id: 'cpa-limitation',
    inputTypes: ['seeds', 'fertilizers', 'pesticides'],
    statute: 'Consumer Protection Act, 2019',
    sectionOrClause: 'Section 69(1) & 69(2)',
    period: 'Within 2 years from date cause of action arises',
    trigger: 'Filing a consumer complaint before the District, State, or National Consumer Commission for defective goods or deficiency in service.',
    sourceId: 'indiacode-acts',
    confidence: 'statute_backed',
    caveat: 'Commissions may condone delay under Section 69(2) only if sufficient cause is shown. This is separate from acting promptly to preserve physical samples.',
  },
]);

export const OFFICIAL_REMEDIES = Object.freeze([
  {
    id: 'statutory-inspection',
    title: 'Statutory Inspection & Quality-Control Enforcement',
    inputTypes: ['seeds', 'fertilizers', 'pesticides'],
    authority: 'State Seed / Fertiliser / Insecticide Inspector & Notified Testing Lab',
    canDo: 'Inspect stock, draw sealed statutory samples, refer to notified laboratories, issue stop-sale/seizure orders, take licensing action, and initiate prosecution for sub-standard or misbranded inputs.',
    cannotDo: 'Usually does not directly disburse personal crop-loss compensation to a buyer.',
    prerequisites: 'Report promptly while unused stock, batch labels, or field symptoms remain verifiable. Preserve original packet, tag, and invoice/payment proof notes.',
    sourceId: 'da-gov-in',
  },
  {
    id: 'nch-1915',
    title: 'National Consumer Helpline (1915 / INGRAM)',
    inputTypes: ['seeds', 'fertilizers', 'pesticides'],
    authority: 'Department of Consumer Affairs, Government of India',
    canDo: 'Register pre-litigation consumer grievances for defective goods, missing bills, or overcharging (MRP violations) and seek mediated dealer/company response.',
    cannotDo: 'Does not replace statutory sampling by an authorised agriculture inspector or issue binding court compensation decrees.',
    prerequisites: 'Seller name, approximate purchase date, product/brand details, and redacted complaint summary.',
    sourceId: 'consumer-helpline',
  },
  {
    id: 'consumer-commission',
    title: 'Consumer Disputes Redressal Commission (e-Jagriti)',
    inputTypes: ['seeds', 'fertilizers', 'pesticides'],
    authority: 'District / State / National Consumer Disputes Redressal Commissions',
    canDo: 'Adjudicate refund, replacement, and compensation claims for defective agricultural inputs or unfair trade practices within territorial/pecuniary jurisdiction.',
    cannotDo: 'Cannot substitute for timely physical sample preservation; limitation is 2 years from cause of action under CPA 2019 Section 69(1) unless sufficient cause is condoned.',
    prerequisites: 'Purchase proof (or secondary proof if missing), field loss/symptom records, inspection/lab reports if obtained, and prior written grievance trail.',
    sourceId: 'e-jagriti',
  },
  {
    id: 'cpgrams',
    title: 'CPGRAMS Public Grievance Escalation',
    inputTypes: ['seeds', 'fertilizers', 'pesticides'],
    authority: 'DARPG / Concerned Central or State Department',
    canDo: 'Escalate delayed acknowledgement or inaction after filing a complaint with the responsible agriculture quality-control office.',
    cannotDo: 'Does not conduct field sampling itself or bypass statutory consumer/court procedures.',
    prerequisites: 'Prior complaint date, office name, and acknowledgement reference (masked when sharing outside the portal).',
    sourceId: 'cpgrams-pgportal',
  },
  {
    id: 'commercial-replacement',
    title: 'Seller / Manufacturer Defect Escalation',
    inputTypes: ['seeds', 'fertilizers', 'pesticides'],
    authority: 'Dealer, Distributor, or Manufacturer Quality Cell',
    canDo: 'Offer voluntary replacement or refund upon lot verification.',
    cannotDo: 'Cannot restrict your statutory right to approach an Inspector or Consumer Commission.',
    prerequisites: 'Never surrender the only original packet, tag, invoice, or remaining sealed sample in exchange for a verbal promise.',
    sourceId: 'sathi-seedtrace',
  },
]);

const DISTRICT_OFFICER_BY_STATE = Object.freeze({
  BR: 'District Agriculture Officer (DAO) / Quality Control Wing',
  MH: 'District Superintendent Agriculture Officer (SAO) / Quality Control Inspector',
  UP: 'District Agriculture Officer (DAO) / UP Agriculture Directorate',
  KA: 'Joint Director of Agriculture (District) / Raita Mitra Quality Control',
  TN: 'Joint Director / Assistant Director of Agriculture (Quality Control)',
  GJ: 'District Agriculture Officer / Deputy Director of Agriculture',
  PB: 'Chief Agriculture Officer (CAO) / Quality Control Wing',
  RJ: 'Joint Director / Deputy Director of Agriculture (District)',
  HR: 'Deputy Director Agriculture (DDA) / Quality Control Inspector',
  TS: 'District Agriculture Officer (DAO) / OLMS Quality Control Cell',
  OD: 'Chief District Agriculture Officer (CDAO) / Agri-Input Cell',
  AS: 'District Agriculture Officer (DAO) / Assam Agriculture Services',
  KL: 'Principal Agricultural Officer (District) / Local Krishi Bhavan',
});

const SOURCE_BY_ID = Object.freeze(
  Object.fromEntries(OFFICIAL_SOURCES.map((item) => [item.id, item])),
);

export function isSafeHttpUrl(value) {
  if (!value || typeof value !== 'string') return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function toSafeSource(source) {
  if (!source || !isSafeHttpUrl(source.url)) return null;
  return {
    id: source.id,
    title: source.title,
    authority: source.authority,
    url: source.url,
    lastVerifiedDate: source.lastVerifiedDate,
    verificationNote: source.verificationNote,
  };
}

/**
 * Resolves verified state-specific authority routing for the selected state and input type.
 * Always falls back safely to the national State/UT portal directory when unlisted.
 */
export function resolveAuthorityRoute(stateCode = 'ALL', inputType = 'seeds') {
  const normalizedInput = INPUT_TYPES.find((item) => item.id === inputType) || INPUT_TYPES[0];
  const matchedState = STATE_OPTIONS.find((item) => item.code === stateCode);
  const effectiveState = matchedState || STATE_OPTIONS.find((item) => item.code === 'OTHER');
  const isFallback = !matchedState || effectiveState.code === 'ALL' || effectiveState.code === 'OTHER';

  const stateSources =
    effectiveState.code === 'ALL'
      ? []
      : OFFICIAL_SOURCES.filter(
          (source) =>
            source.stateCode === effectiveState.code &&
            source.layer === 'official_public' &&
            isSafeHttpUrl(source.url),
        )
          .map(toSafeSource)
          .filter(Boolean);

  const fallbackDirectory = toSafeSource(SOURCE_BY_ID['india-gov-states']);
  const primarySources =
    stateSources.length > 0 ? stateSources : fallbackDirectory ? [fallbackDirectory] : [];

  const centralSources = ['sathi-seedtrace', 'da-gov-in', 'indiacode-acts', 'cpgrams-pgportal', 'consumer-helpline', 'e-jagriti']
    .filter((id) => {
      if (id === 'sathi-seedtrace') return normalizedInput.id === 'seeds';
      return true;
    })
    .map((id) => toSafeSource(SOURCE_BY_ID[id]))
    .filter(Boolean);

  return {
    stateCode: effectiveState.code,
    stateName: effectiveState.name,
    department: effectiveState.department,
    inputType: normalizedInput.id,
    inputLabel: normalizedInput.label,
    statute: normalizedInput.statute,
    inspectorTitle: DISTRICT_OFFICER_BY_STATE[effectiveState.code]
      ? `${normalizedInput.inspectorTitle} (via ${DISTRICT_OFFICER_BY_STATE[effectiveState.code]})`
      : `${normalizedInput.inspectorTitle} (via District Agriculture Officer / State Quality Control Wing)`,
    licenceForm: normalizedInput.licenceForm,
    receiptRequirement: normalizedInput.receiptRequirement,
    samplingSummary: normalizedInput.samplingSummary,
    isFallback,
    fallbackNote: isFallback
      ? 'Select your specific State/UT or locate its Agriculture Department via the National Portal of India directory. Verify current district inspector contacts directly on official .gov.in/.nic.in portals.'
      : 'Confirm current district officer name, lab address, and office hours directly on the linked official State portal before travel or dispatch.',
    stateSources: primarySources,
    centralSources,
    helplines: CENTRAL_HELPLINES,
  };
}

export function getTimelinesForInput(inputType = 'seeds') {
  return AUTHORITATIVE_TIMELINES.filter((item) => item.inputTypes.includes(inputType)).map((item) => ({
    ...item,
    sourceUrl: SOURCE_BY_ID[item.sourceId]?.url || null,
  }));
}

export function getRemediesForInput(inputType = 'seeds') {
  return OFFICIAL_REMEDIES.filter((item) => item.inputTypes.includes(inputType)).map((item) => ({
    ...item,
    sourceUrl: isSafeHttpUrl(SOURCE_BY_ID[item.sourceId]?.url) ? SOURCE_BY_ID[item.sourceId].url : null,
  }));
}

export function getSafeEvidenceChecks(inputType = 'seeds') {
  return SAFE_EVIDENCE_CHECKS.filter((item) => item.inputTypes.includes(inputType));
}

function normalizeBatchToken(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

/**
 * Evaluates purchase proof, multi-seller attribution, batch/lot ambiguity,
 * and privacy risks for a user-prepared complaint draft.
 */
export function evaluateComplaintCase(input = {}) {
  const inputType = INPUT_TYPES.some((item) => item.id === input.inputType) ? input.inputType : 'seeds';
  const invoiceStatus = INVOICE_STATUS_OPTIONS.some((item) => item.id === input.invoiceStatus)
    ? input.invoiceStatus
    : 'available';
  const batchStatus = BATCH_STATUS_OPTIONS.some((item) => item.id === input.batchStatus)
    ? input.batchStatus
    : 'clear';

  const rawSellers = Array.isArray(input.sellers) && input.sellers.length > 0
    ? input.sellers
    : [
        {
          id: 'seller-1',
          role: 'Retailer',
          name: '',
          location: '',
          purchaseDate: '',
          invoiceStatus,
          invoiceRef: '',
          packetBatch: '',
          invoiceBatch: '',
          licenceRef: '',
          quantityNote: '',
        },
      ];

  const sellers = rawSellers.map((seller, index) => {
    const effectiveInvoiceStatus = INVOICE_STATUS_OPTIONS.some((item) => item.id === seller.invoiceStatus)
      ? seller.invoiceStatus
      : index === 0
        ? invoiceStatus
        : 'available';
    const packetNorm = normalizeBatchToken(seller.packetBatch);
    const invoiceNorm = normalizeBatchToken(seller.invoiceBatch);
    const hasPacketInvoiceMismatch = Boolean(packetNorm && invoiceNorm && packetNorm !== invoiceNorm);

    return {
      id: String(seller.id || `seller-${index + 1}`),
      role: redactSensitiveText(String(seller.role || 'Retailer').trim()).slice(0, 48),
      name: redactSensitiveText(String(seller.name || '').trim()).slice(0, 100),
      location: redactSensitiveText(String(seller.location || '').trim()).slice(0, 120),
      purchaseDate: String(seller.purchaseDate || '').trim().slice(0, 10),
      invoiceStatus: effectiveInvoiceStatus,
      invoiceRefMasked: maskReferenceCode(seller.invoiceRef, 4),
      packetBatchMasked: maskReferenceCode(seller.packetBatch, 4),
      invoiceBatchMasked: maskReferenceCode(seller.invoiceBatch, 4),
      licenceRefMasked: maskReferenceCode(seller.licenceRef, 4),
      quantityNote: redactSensitiveText(String(seller.quantityNote || '').trim()).slice(0, 80),
      hasPacketInvoiceMismatch,
      _packetNorm: packetNorm,
      _invoiceNorm: invoiceNorm,
    };
  });

  const allTextToScan = [
    input.district,
    input.cropOrProduct,
    input.issueSummary,
    input.paymentProofNote,
    input.acknowledgementRef,
    ...rawSellers.flatMap((seller) => [
      seller.name,
      seller.location,
      seller.invoiceRef,
      seller.packetBatch,
      seller.invoiceBatch,
      seller.licenceRef,
      seller.quantityNote,
    ]),
  ]
    .filter(Boolean)
    .join(' | ');

  const privacyScan = scanSensitiveInput(allTextToScan);

  const flags = [];
  const nextActions = [];

  // 1. Missing / partial / refused invoice handling
  const missingInvoiceSellers = sellers.filter((s) =>
    ['missing', 'partial', 'refused'].includes(s.invoiceStatus),
  );
  const hasRefusedReceipt =
    invoiceStatus === 'refused' || sellers.some((s) => s.invoiceStatus === 'refused');
  const hasMissingInvoice =
    ['missing', 'partial', 'refused'].includes(invoiceStatus) || missingInvoiceSellers.length > 0;

  if (hasMissingInvoice) {
    flags.push({
      id: hasRefusedReceipt ? 'receipt_refused' : 'missing_invoice_fallback',
      severity: hasRefusedReceipt ? 'high' : 'medium',
      title: hasRefusedReceipt
        ? 'Dealer refused to issue a purchase receipt'
        : 'Missing or incomplete purchase invoice',
      detail: hasRefusedReceipt
        ? inputType === 'fertilizers'
          ? 'Do not drop the complaint. Issuing Form M cash/credit memo is mandatory for fertilizer sales (FCO 1985 Cl. 5). Record refusal date, shop location, and any payment trace safely.'
          : 'Do not drop the complaint. Record refusal details, approximate purchase date, seller location, displayed licence (if any), and non-sensitive payment proof details for the inspector.'
        : 'You can still prepare an inspection request without a complete invoice. Use secondary records: purchase date window, seller shop location, witness notes, displayed licence, and masked payment evidence (never expose full bank/UPI/card numbers).',
    });
    nextActions.push(
      'Document secondary purchase proof (date window, shop name/landmark, witness note, and redacted payment trace) and tell the inspector why the bill is missing or incomplete.',
    );
  }

  // 2. Multiple sellers / supply chain attribution handling
  const hasMultipleSellers = sellers.length > 1;
  const distinctPacketBatches = [
    ...new Set(sellers.map((s) => s._packetNorm).filter(Boolean)),
  ];
  const hasCrossSellerBatchConflict = hasMultipleSellers && distinctPacketBatches.length > 1;

  if (hasMultipleSellers) {
    flags.push({
      id: 'multiple_sellers_attribution',
      severity: hasCrossSellerBatchConflict ? 'high' : 'medium',
      title: `Multiple sellers involved (${sellers.length} entries)`,
      detail: hasCrossSellerBatchConflict
        ? 'Entries across different sellers show distinct batch/lot numbers. Do not attribute crop failure to a single seller or combine unused packets. Keep each seller’s evidence bag, receipt/fallback note, and photos separated for supply-chain tracing.'
        : 'Keep separate evidence chains for each retailer, distributor, or cooperative society. Ask the inspector to trace the upstream supply chain (e.g., wholesaler invoice or Form O Certificate of Source for fertilizers) rather than treating sellers as interchangeable.',
    });
    nextActions.push(
      'Prepare one evidence bundle per seller (separate remaining packets, separate photos, separate purchase proofs) so laboratory results stay tied to the exact seller and lot.',
    );
  }

  // 3. Product batch / lot ambiguity handling
  const sellersWithPacketInvoiceMismatch = sellers.filter((s) => s.hasPacketInvoiceMismatch);
  const hasBatchAmbiguity =
    batchStatus !== 'clear' ||
    sellersWithPacketInvoiceMismatch.length > 0 ||
    hasCrossSellerBatchConflict;

  if (hasBatchAmbiguity) {
    const reasons = [];
    if (batchStatus === 'partially_legible') reasons.push('label/lot code is partially legible or faded');
    if (batchStatus === 'missing_tag') reasons.push('seed tag or batch number is missing');
    if (batchStatus === 'conflicting') reasons.push('packet and invoice batch details conflict');
    if (batchStatus === 'mixed_packets') reasons.push('multiple packets or lots were mixed in use');
    if (sellersWithPacketInvoiceMismatch.length > 0) {
      reasons.push(
        `${sellersWithPacketInvoiceMismatch.length} seller record(s) have different packet vs. invoice batch numbers`,
      );
    }
    if (hasCrossSellerBatchConflict) {
      reasons.push('different batch numbers appear across sellers');
    }

    flags.push({
      id: 'batch_ambiguity_action',
      severity: 'high',
      title: 'Product batch or lot ambiguity detected',
      detail: `Detected: ${reasons.join('; ')}. Do not guess smudged digits or overwrite conflicting codes. Photograph intact labels/stitching before they fade further, keep uncertain packets isolated, and ask the inspector to log the exact ambiguity in the official sampling memo so results are attributed only to the sampled lot.`,
    });
    nextActions.push(
      'Keep conflicting, faded, or untagged packets physically separated and do not merge lot numbers in your complaint draft.',
    );
  }

  // 4. Privacy warning (never echoes matched values)
  if (privacyScan.hasSensitiveData) {
    flags.push({
      id: 'privacy_redaction_required',
      severity: 'high',
      title: 'Sensitive personal data detected — redacted in preview/export',
      detail: `Detected pattern(s): ${privacyScan.findings.map((f) => f.label).join(', ')}. Raw values are omitted from the generated complaint outline and CSV export. Remove unnecessary IDs, OTPs, bank details, or phone numbers before sharing.`,
    });
  }

  const sanitizedDraft = {
    inputType,
    stateCode: String(input.stateCode || 'ALL'),
    district: redactSensitiveText(String(input.district || '').trim()).slice(0, 80),
    cropOrProduct: redactSensitiveText(String(input.cropOrProduct || '').trim()).slice(0, 120),
    invoiceStatus,
    batchStatus,
    issueSummary: redactSensitiveText(String(input.issueSummary || '').trim()).slice(0, 1000),
    paymentProofNote: redactSensitiveText(String(input.paymentProofNote || '').trim()).slice(0, 240),
    acknowledgementRefMasked: maskReferenceCode(input.acknowledgementRef, 4),
    sellers: sellers.map(({ _packetNorm, _invoiceNorm, ...rest }) => {
      void _packetNorm;
      void _invoiceNorm;
      return rest;
    }),
    hasMissingInvoice,
    hasRefusedReceipt,
    hasMultipleSellers,
    hasBatchAmbiguity,
    hasCrossSellerBatchConflict,
    redactionApplied: privacyScan.hasSensitiveData,
    findings: privacyScan.findings,
  };

  let readinessStatus = 'Ready to prepare official enquiry';
  if (privacyScan.hasSensitiveData) {
    readinessStatus = 'Review privacy redactions before sharing';
  } else if (hasBatchAmbiguity || hasCrossSellerBatchConflict) {
    readinessStatus = 'Prepare with batch ambiguity documentation';
  } else if (hasMissingInvoice) {
    readinessStatus = 'Prepare with secondary purchase proof';
  } else if (hasMultipleSellers) {
    readinessStatus = 'Prepare separate seller evidence bundles';
  }

  if (nextActions.length === 0) {
    nextActions.push(
      'Contact the authorised inspector for your State/UT to confirm statutory sampling, sealing, and lab referral.',
    );
  }
  nextActions.push(
    'Retain acknowledgement/sample receipt references and track regulatory enforcement separately from consumer compensation claims.',
  );

  return {
    readinessStatus,
    flags,
    nextActions,
    privacyScan,
    sanitized: sanitizedDraft,
  };
}

/**
 * Generates a privacy-safe, plain-text complaint preparation outline.
 * Never includes raw sensitive identifiers or unmasked reference codes.
 */
export function buildComplaintOutline(input = {}) {
  const assessment = evaluateComplaintCase(input);
  const route = resolveAuthorityRoute(input.stateCode, assessment.sanitized.inputType);
  const s = assessment.sanitized;
  const invoiceLabel =
    INVOICE_STATUS_OPTIONS.find((item) => item.id === s.invoiceStatus)?.label || s.invoiceStatus;
  const batchLabel =
    BATCH_STATUS_OPTIONS.find((item) => item.id === s.batchStatus)?.label || s.batchStatus;

  const lines = [
    'Agricultural Input Quality Complaint & Inspection Outline (Local Draft)',
    '----------------------------------------------------------------------',
    'NOTICE: Citizen-prepared preparation note only. Not submitted to any government authority and not an official inspection or lab result.',
    '',
    `Input type: ${route.inputLabel} (${route.statute})`,
    `State / UT: ${route.stateName}`,
    `District / Block: ${s.district || 'To be added'}`,
    `Suggested authority to contact: ${route.inspectorTitle}`,
    `Crop / Product / Variety: ${s.cropOrProduct || 'To be added'}`,
    `Overall invoice status: ${invoiceLabel}`,
    `Batch / lot clarity: ${batchLabel}`,
    `Secondary payment proof note (redacted): ${s.paymentProofNote || 'None entered'}`,
    `Prior acknowledgement reference (masked): ${s.acknowledgementRefMasked || 'None'}`,
    '',
    'Seller & Supply-Chain Records (keep each seller bundle physically separated):',
    ...s.sellers.flatMap((seller, index) => [
      `  ${index + 1}. ${seller.role}: ${seller.name || 'Unnamed seller'} | Location: ${seller.location || 'Not recorded'} | Date: ${seller.purchaseDate || 'Not recorded'}`,
      `     Invoice status: ${seller.invoiceStatus} | Invoice ref (masked): ${seller.invoiceRefMasked || 'N/A'} | Licence ref (masked): ${seller.licenceRefMasked || 'N/A'}`,
      `     Packet batch (masked): ${seller.packetBatchMasked || 'Missing/unclear'} | Invoice batch (masked): ${seller.invoiceBatchMasked || 'Missing/unclear'}${seller.hasPacketInvoiceMismatch ? ' [MISMATCH: verify separately]' : ''}`,
      ...(seller.quantityNote ? [`     Quantity / package note: ${seller.quantityNote}`] : []),
    ]),
    '',
    'Observed Issue (redacted summary):',
    s.issueSummary || 'Add dated observations of germination, purity, label mismatch, or adverse field symptoms.',
  ];

  if (assessment.flags.length > 0) {
    lines.push('', 'Important Flags to State to the Inspector:');
    for (const flag of assessment.flags) {
      lines.push(`- [${flag.severity.toUpperCase()}] ${flag.title}: ${flag.detail}`);
    }
  }

  lines.push(
    '',
    'Requested Official Next Steps:',
    '- Confirm authorised officer jurisdiction and current state-specific timelines.',
    '- Inspect remaining unused sealed stock and record official sampling/sealing memorandum.',
    '- Share official sample/laboratory reference and acknowledgement number.',
    '',
    'Privacy note: Verify no Aadhaar, PAN, full bank/UPI numbers, OTPs, or unredacted personal phone numbers appear before sharing.',
  );

  return lines.join('\n');
}

/**
 * Generates a formula-injection-safe CSV export of the sanitized seller entries.
 */
export function buildSanitizedSellerCsv(input = {}) {
  const assessment = evaluateComplaintCase(input);
  const s = assessment.sanitized;
  const header = [
    'SellerIndex',
    'Role',
    'SellerLabel',
    'Location',
    'PurchaseDate',
    'InvoiceStatus',
    'InvoiceRefMasked',
    'LicenceRefMasked',
    'PacketBatchMasked',
    'InvoiceBatchMasked',
    'PacketInvoiceMismatch',
    'BatchStatusOverall',
    'RedactionApplied',
  ]
    .map(csvCell)
    .join(',');

  const rows = s.sellers.map((seller, index) =>
    [
      index + 1,
      seller.role,
      seller.name,
      seller.location,
      seller.purchaseDate,
      seller.invoiceStatus,
      seller.invoiceRefMasked,
      seller.licenceRefMasked,
      seller.packetBatchMasked,
      seller.invoiceBatchMasked,
      seller.hasPacketInvoiceMismatch ? 'YES' : 'NO',
      s.batchStatus,
      s.redactionApplied ? 'YES' : 'NO',
    ]
      .map(csvCell)
      .join(','),
  );

  return [header, ...rows].join('\n');
}
