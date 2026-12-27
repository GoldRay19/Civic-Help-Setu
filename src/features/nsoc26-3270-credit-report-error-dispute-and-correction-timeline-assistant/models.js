//
// Credit Report Error Dispute and Correction Timeline Assistant
// Feature #3270 | NSOC26 Level 2
//
// Explains credit report error identification, dispute process timelines,
// and escalation routes per official RBI and Credit Information Company rules.
//
// Strict Non-Inference Rule:
// - Never request PAN, account credentials, full report uploads, or OTPs.
// - All timeline defaults are based on current official regulations.
// - Missing or stale data is flagged as unavailable, never inferred.
//
// @see https://github.com/GoldRay19/Civic-Help-Setu/issues/3270
//

/**
 * EntityRole object representing the role in the credit reporting ecosystem.
 * @enum {string}
 */
const EntityRole = {
  LENDER: 'lender',
  CREDIT_INFORMATION_COMPANY: 'credit_information_company',
  CITIZEN: 'citizen',
}

/**
 * ErrorType object representing types of credit report errors.
 * @enum {string}
 */
const ErrorType = {
  ACCOUNT_STATUS: 'account_status',
  PERSONAL_DETAILS: 'personal_details',
  BALANCE_AMOUNT: 'balance_amount',
  UNKNOWN_ACCOUNT: 'unknown_account',
  DUPLICATE_ACCOUNT: 'duplicate_account',
  FRAUDULENT_ACCOUNT: 'fraudulent_account',
  PAYMENT_DELAY: 'payment_delay',
  CREDIT_LIMIT: 'credit_limit',
  DEFAULT_STATUS: 'default_status',
}

/**
 * VerificationStatus object for tracking verification state of dispute records.
 * @enum {string}
 */
const VerificationStatus = {
  PENDING: 'pending',
  IN_REVIEW: 'in_review',
  RESOLVED: 'resolved',
  REJECTED: 'rejected',
  STALE: 'stale',
}

/**
 * DisputeStatus object representing the current status of a dispute.
 * @enum {string}
 */
const DisputeStatus = {
  INITIATED: 'initiated',
  UNDER_INVESTIGATION: 'under_investigation',
  RESOLVED: 'resolved',
  CLOSED: 'closed',
}

/**
 * ErrorChecklistItem object representing an item in the error identification checklist.
 * @typedef {object} ErrorChecklistItem
 * @property {string} id - Unique identifier for the checklist item
 * @property {string} category - Category of the error (e.g., 'account_status', 'personal_details')
 * @property {string} question - The checklist question/description
 * @property {boolean} selected - Whether the user identifies this error in their report
 */

/**
 * DisputeTimelineStep object representing a step in the dispute timeline.
 * @typedef {object} DisputeTimelineStep
 * @property {string} step - Description of the step
 * @property {number|string} timelineDays - Expected duration in days (or 'variable')
 * @property {string} action - Action the citizen should take
 * @property {string} role - Entity responsible (lender, cic, both)
 */

/**
 * EscalationRoute object representing an escalation path.
 * @typedef {object} EscalationRoute
 * @property {string} title - Name of the escalation step
 * @property {string} authority - Regulatory body or entity
 * @property {string} description - What this step entails
 * @property {string} link - Official website/link
 * @property {string} sourceDate - Date the information was sourced/verified
 */

/**
 * CreditReportSummary object representing a summary of a credit report section.
 * @typedef {object} CreditReportSummary
 * @property {string} section - Name of the report section
 * @property {string} status - Current status observed
 * @property {string[]} issues - List of identified issues
 */

/**
 * Exported models and constants.
 */

// Export all defined values and types
export {
  EntityRole,
  ErrorType,
  VerificationStatus,
  DisputeStatus,
}

/**
 * Error identification checklist items based on common credit report errors.
 * @type {ErrorChecklistItem[]}
 */
export const ERROR_CHECKLIST = [
  {
    id: 'err-001',
    category: ErrorType.ACCOUNT_STATUS,
    question: 'Is any account showing a status you do not recognize (e.g., "settled" when you closed it, or "default" when you paid on time)?',
    selected: false,
  },
  {
    id: 'err-002',
    category: ErrorType.PERSONAL_DETAILS,
    question: 'Are your personal details (name, date of birth, gender, address) correct, or do you see someone else\'s information merged with yours?',
    selected: false,
  },
  {
    id: 'err-003',
    category: ErrorType.BALANCE_AMOUNT,
    question: 'Does the outstanding balance shown match your records, or is it older/different than what you paid?',
    selected: false,
  },
  {
    id: 'err-004',
    category: ErrorType.UNKNOWN_ACCOUNT,
    question: 'Do you see accounts you never opened or loans you did not take?',
    selected: false,
  },
  {
    id: 'err-005',
    category: ErrorType.DUPLICATE_ACCOUNT,
    question: 'Is the same account listed multiple times with different numbers or dates?',
    selected: false,
  },
  {
    id: 'err-006',
    category: ErrorType.PAYMENT_DELAY,
    question: 'Are payment delays shown for dates when you actually paid on time or via auto-debit?',
    selected: false,
  },
  {
    id: 'err-007',
    category: ErrorType.CREDIT_LIMIT,
    question: 'Is your credit limit shown correctly, or is it lower/higher than what was sanctioned?',
    selected: false,
  },
  {
    id: 'err-008',
    category: ErrorType.DEFAULT_STATUS,
    question: 'Is there a "default" or "written-off" status that you believe is incorrect?',
    selected: false,
  },
]

/**
 * Dispute follow-up timeline based on official RBI/CIC rules.
 * @type {DisputeTimelineStep[]}
 */
export const DISPUTE_TIMELINE = [
  {
    step: 'Step 1: Identify and mark the error',
    timelineDays: 0,
    action: 'Review your credit report from each major CIC (CIBIL, Equifax, Experian, CRIF High Mark). Mark the specific entries you believe are incorrect.',
    role: 'citizen',
  },
  {
    step: 'Step 2: Raise dispute with the Credit Information Company (CIC)',
    timelineDays: 30,
    action: 'File a formal dispute online through the CIC\'s website or mobile app. Provide the account number, reason for dispute, and supporting documents (no full report upload required).',
    role: 'citizen',
  },
  {
    step: 'Step 3: CIC forwards dispute to lender',
    timelineDays: 15,
    action: 'The CIC shares your dispute details with the concerned lender within 5 days of receiving your dispute.',
    role: 'cic',
  },
  {
    step: 'Step 4: Lender verifies and responds',
    timelineDays: 30,
    action: 'The lender must investigate and respond to the CIC within 30 days of receiving the dispute. They must confirm, correct, or escalate the issue.',
    role: 'lender',
  },
  {
    step: 'Step 5: CIC communicates outcome',
    timelineDays: 5,
    action: 'Once the lender responds, the CIC must update your credit report and inform you of the outcome within 5 days.',
    role: 'cic',
  },
  {
    step: 'Step 6: Follow up if no response',
    timelineDays: 45,
    action: 'If you have not received any update within 45 days (30 + 5 + initial steps), follow up with the CIC in writing. Escalate toombudsman if needed.',
    role: 'citizen',
  },
  {
    step: 'Step 7: Escalation routes',
    timelineDays: 'variable',
    action: 'If the dispute is unresolved, approach the Banking Ombudsman (for bank-related disputes) or the RBI Ombudsman scheme. Approach Consumer Forum for legal remedies.',
    role: 'citizen',
  },
]

/**
 * Official escalation routes with source dates.
 * @type {EscalationRoute[]}
 */
export const ESCALATION_ROUTES = [
  {
    title: '1. Credit Information Company (CIC) Dispute Resolution',
    authority: 'Respective Credit Information Company (CIBIL, Equifax, Experian, CRIF High Mark)',
    description: 'File a dispute online through the CIC\'s official portal. The CIC must resolve the dispute within 30–45 days and update your report upon resolution.',
    link: 'https://www.cibil.com/',
    sourceDate: '2024',
  },
  {
    title: '2. RBI Ombudsman Scheme',
    authority: 'Reserve Bank of India (RBI)',
    description: 'If the CIC or lender does not resolve the dispute, you can file a complaint with the RBI Ombudsman. This is a free, quick remedy for bank-related credit report issues.',
    link: 'https://www.rbi.org.in/Scripts/Notifications.aspx?Id=206264',
    sourceDate: '2024',
  },
  {
    title: '3. Banking Ombudsman',
    authority: 'Banking Ombudsman (appointed by RBI)',
    description: 'For disputes involving banks, you can approach the Banking Ombudsman within whose jurisdiction the bank branch lies. No court fees required. Decision typically within 3 months.',
    link: 'https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=206266',
    sourceDate: '2024',
  },
  {
    title: '4. Consumer Forum / Court',
    authority: 'District Commission, State Commission, or National Commission (Consumer Protection Act, 2019)',
    description: 'If other remedies fail, you can approach a Consumer Forum or court for compensation. Legal representation is optional; many citizens proceed with detailed dispute records.',
    link: 'https://www.consumeraffairs.gov.in/',
    sourceDate: '2024',
  },
]

/**
 * Get the expected total timeline from dispute initiation to resolution.
 * @returns {string} Human-readable timeline
 */
export function getTotalTimeline() {
  // 30 days (lender investigation) + 5 days (CIC communication) + initial steps
  const days = 30 + 5
  return `${days} days (approximately 6–7 weeks) from dispute filing to expected resolution, per official timelines.`
}

/**
 * Get timeline color coding based on status.
 * @param {string} status - Dispute status
 * @returns {string} CSS class name for timeline styling
 */
export function getTimelineStatusColor(status) {
  const colors = {
    [DisputeStatus.PENDING]: 'text-primary',
    [DisputeStatus.IN_REVIEW]: 'text-warning',
    [DisputeStatus.RESOLVED]: 'text-success',
    [DisputeStatus.REJECTED]: 'text-error',
    [DisputeStatus.STALE]: 'text-muted',
  }
  return colors[status] || 'text-muted'
}

/**
 * Get error category display name.
 * @param {string} errorType - The error type constant
 * @returns {string} Display name
 */
export function getErrorCategoryName(errorType) {
  const names = {
    [ErrorType.ACCOUNT_STATUS]: 'Account Status',
    [ErrorType.PERSONAL_DETAILS]: 'Personal Details',
    [ErrorType.BALANCE_AMOUNT]: 'Balance/Amount',
    [ErrorType.UNKNOWN_ACCOUNT]: 'Unknown Account',
    [ErrorType.DUPLICATE_ACCOUNT]: 'Duplicate Account',
    [ErrorType.PAYMENT_DELAY]: 'Payment Delay',
    [ErrorType.CREDIT_LIMIT]: 'Credit Limit',
    [ErrorType.DEFAULT_STATUS]: 'Default Status',
  }
  return names[errorType] || errorType
}

/**
 * Get role display name.
 * @param {string} role - The role constant
 * @returns {string} Display name
 */
export function getRoleDisplayName(role) {
  const names = {
    [EntityRole.LENDER]: 'Lender',
    [EntityRole.CREDIT_INFORMATION_COMPANY]: 'Credit Information Company (CIC)',
    [EntityRole.CITIZEN]: 'Citizen',
  }
  return names[role] || role
}