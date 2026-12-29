/**
 * @file uiConstants.js
 * @description Small shared option lists for UI panels.
 */

export {
  COV_VS_SVANIDHI,
  STATE_OPTIONS,
  VENDING_ZONE_TYPES,
  VENDOR_CATEGORIES,
  WORKFLOW_STAGE_CATALOG,
} from './catalog.js';

export const SURVEY_STATE_OPTIONS = Object.freeze([
  { id: 'unknown', label: 'Unsure / Check latest ULB survey list' },
  { id: 'not_surveyed', label: 'Not surveyed yet' },
  { id: 'omitted_or_objected', label: 'Omitted from survey / Objection pending' },
  { id: 'surveyed_pending_cov', label: 'Surveyed, waiting for CoV' },
  { id: 'cov_issued', label: 'Certificate of Vending (CoV) already issued' },
]);

export const NOTICE_ISSUES_LABELS = Object.freeze([
  { id: 'none', label: 'General guidance / no active notice' },
  { id: 'survey_omission', label: 'Omitted from vendor survey' },
  { id: 'eviction_or_relocation_threat', label: 'Eviction or relocation threat / notice' },
  { id: 'goods_seizure', label: 'Goods seized / reclaiming & Panchnama' },
  { id: 'fee_or_receipt_dispute', label: 'Fee schedule or missing receipt dispute' },
  { id: 'certificate_mismatch', label: 'Name / category / detail mismatch on CoV' },
]);
