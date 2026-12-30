/**
 * @file PublicLibraryServiceNavigator.jsx
 * @description Plain-language service navigator (#8356) separating public
 * library membership & renewal guidance (with configurable local authority
 * rules), easy-to-find and updatable accessible reading/digital-learning
 * resources, and facility complaint pathways with local acknowledgement
 * retention. Avoids collecting unnecessary identity or account information.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardCopy,
  Edit3,
  ExternalLink,
  Info,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  ACCESSIBILITY_CATEGORY_OPTIONS,
  ACCESSIBILITY_STATUS_OPTIONS,
  COMPLAINT_CATEGORIES,
  DEFAULT_LAST_REVIEWED,
  FOLLOW_UP_STATUSES,
  MAX_ACKNOWLEDGEMENTS,
  MAX_LOCAL_UPDATES,
  NATIONAL_ESCALATION_CHANNELS,
  NAVIGATOR_META,
  TYPICAL_MEMBERSHIP_BASELINE,
  buildUnifiedAccessibilityItems,
  checkTextPrivacyWarnings,
  classifyFreshness,
  clearNavigatorState,
  createAccessibilityEntry,
  createComplaintAcknowledgement,
  createEmptyLocalRuleConfig,
  filterAccessibilityItems,
  formatFollowUpSlip,
  getAuthorityPresets,
  getOfficialSources,
  loadNavigatorState,
  normalizeLocalRuleConfig,
  saveNavigatorState,
  validateAccessibilityEntry,
  validateComplaintAcknowledgement,
  validateLocalRuleConfig,
} from './navigatorModel.js';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'membership', label: 'Membership & Renewal', tone: 'membership' },
  { id: 'accessibility', label: 'Accessible Resources', tone: 'access' },
  { id: 'complaints', label: 'Facility Complaints', tone: 'complaint' },
  { id: 'sources', label: 'Sources & Privacy', tone: 'neutral' },
]);

const ACCESS_CATEGORY_LABELS = new Map(
  ACCESSIBILITY_CATEGORY_OPTIONS.map((item) => [item.id, item.label])
);

const ACCESS_STATUS_META = new Map([
  ['available', { label: 'Available', pill: 'success' }],
  ['unavailable', { label: 'Not available', pill: 'warning' }],
  ['unknown', { label: 'Unknown — verify', pill: 'neutral' }],
]);

const COMPLAINT_CATEGORY_MAP = new Map(
  COMPLAINT_CATEGORIES.map((item) => [item.id, item])
);

const FOLLOW_UP_STATUS_LABELS = new Map(
  FOLLOW_UP_STATUSES.map((item) => [item.id, item.label])
);

function SafeLink({ url, label }) {
  if (!url) {
    return <span className="plsn-muted">No verified HTTPS link listed</span>;
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="plsn-link">
      {label}
      <ExternalLink size={14} aria-hidden="true" />
      <span className="plsn-sr-only"> (opens official site in new tab)</span>
    </a>
  );
}

function FreshnessPill({ date, referenceDate = DEFAULT_LAST_REVIEWED }) {
  const info = classifyFreshness(date, referenceDate);
  return <span className={`plsn-pill plsn-pill--${info.tone}`}>{info.label}</span>;
}

function createInitialAccessibilityDraft() {
  return {
    category: 'accessible_reading',
    libraryName: '',
    title: '',
    status: 'available',
    description: '',
    sourceUrl: '',
    lastReviewed: DEFAULT_LAST_REVIEWED,
  };
}

function createInitialComplaintDraft(defaultCategory = 'closure_notice', defaultAuthority = '') {
  return {
    category: defaultCategory,
    authorityName: defaultAuthority,
    submittedDate: DEFAULT_LAST_REVIEWED,
    channelUsed: '',
    acknowledgementRef: '',
    status: 'submitted_externally',
    nextFollowUpDate: '',
    issueSummary: '',
  };
}

export default function PublicLibraryServiceNavigator({
  initialTab = 'membership',
  referenceDate = DEFAULT_LAST_REVIEWED,
  customStorage = undefined,
} = {}) {
  const authorityPresets = useMemo(() => getAuthorityPresets(referenceDate), [referenceDate]);
  const officialSources = useMemo(() => getOfficialSources(referenceDate), [referenceDate]);
  const loaded = useMemo(() => loadNavigatorState(customStorage), [customStorage]);

  const [activeTab, setActiveTab] = useState(
    TABS.some((tab) => tab.id === initialTab) ? initialTab : 'membership'
  );
  const [selectedAuthorityId, setSelectedAuthorityId] = useState(
    loaded.state.selectedAuthorityId || authorityPresets[0]?.id || 'custom'
  );
  const [membershipChecklist, setMembershipChecklist] = useState(loaded.state.membershipChecklist);
  const [localAuthorityRule, setLocalAuthorityRule] = useState(loaded.state.localAuthorityRule);
  const [accessibilityUpdates, setAccessibilityUpdates] = useState(loaded.state.accessibilityUpdates);
  const [complaintAcknowledgements, setComplaintAcknowledgements] = useState(
    loaded.state.complaintAcknowledgements
  );

  // Membership local-rule editor state (isolated from complaint state)
  const [ruleFormOpen, setRuleFormOpen] = useState(false);
  const [ruleDraft, setRuleDraft] = useState(
    () => loaded.state.localAuthorityRule || createEmptyLocalRuleConfig()
  );
  const [ruleErrors, setRuleErrors] = useState([]);

  // Accessibility discovery & update state
  const [accessQuery, setAccessQuery] = useState('');
  const [accessCategory, setAccessCategory] = useState('all');
  const [accessStatus, setAccessStatus] = useState('all');
  const [accessFormOpen, setAccessFormOpen] = useState(false);
  const [editingAccessId, setEditingAccessId] = useState(null);
  const [accessDraft, setAccessDraft] = useState(createInitialAccessibilityDraft);
  const [accessErrors, setAccessErrors] = useState([]);

  // Complaint pathway & acknowledgement state (isolated from membership state)
  const [selectedComplaintCategory, setSelectedComplaintCategory] = useState('closure_notice');
  const [complaintStateFilter, setComplaintStateFilter] = useState('all');
  const [complaintAuthorityId, setComplaintAuthorityId] = useState(
    loaded.state.selectedAuthorityId || authorityPresets[0]?.id || 'other'
  );
  const [complaintDraft, setComplaintDraft] = useState(() =>
    createInitialComplaintDraft('closure_notice', '')
  );
  const [complaintErrors, setComplaintErrors] = useState([]);
  const [openSlipId, setOpenSlipId] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const [statusMessage, setStatusMessage] = useState(
    loaded.corrupted
      ? 'Saved browser data could not be read and was safely reset to defaults.'
      : ''
  );

  const tabRefs = useRef([]);

  useEffect(() => {
    saveNavigatorState(
      {
        selectedAuthorityId,
        membershipChecklist,
        localAuthorityRule,
        accessibilityUpdates,
        complaintAcknowledgements,
      },
      customStorage
    );
  }, [
    selectedAuthorityId,
    membershipChecklist,
    localAuthorityRule,
    accessibilityUpdates,
    complaintAcknowledgements,
    customStorage,
  ]);

  const selectedAuthority = useMemo(
    () => authorityPresets.find((item) => item.id === selectedAuthorityId) || null,
    [authorityPresets, selectedAuthorityId]
  );

  const availableStates = useMemo(
    () => [...new Set(authorityPresets.map((item) => item.state).filter(Boolean))].sort(),
    [authorityPresets]
  );

  const filteredComplaintAuthorities = useMemo(() => {
    if (complaintStateFilter === 'all') return authorityPresets;
    return authorityPresets.filter((item) => item.state === complaintStateFilter);
  }, [authorityPresets, complaintStateFilter]);

  const complaintAuthority = useMemo(
    () => authorityPresets.find((item) => item.id === complaintAuthorityId) || null,
    [authorityPresets, complaintAuthorityId]
  );

  const allAccessibilityItems = useMemo(
    () => buildUnifiedAccessibilityItems(authorityPresets, accessibilityUpdates, referenceDate),
    [authorityPresets, accessibilityUpdates, referenceDate]
  );

  const visibleAccessibilityItems = useMemo(
    () =>
      filterAccessibilityItems(allAccessibilityItems, {
        query: accessQuery,
        category: accessCategory,
        status: accessStatus,
      }),
    [allAccessibilityItems, accessQuery, accessCategory, accessStatus]
  );

  const activeComplaintCategory =
    COMPLAINT_CATEGORY_MAP.get(selectedComplaintCategory) || COMPLAINT_CATEGORIES[0];

  const rulePrivacyWarnings = useMemo(() => {
    const joined = [
      ruleDraft.authorityName,
      ruleDraft.eligibilityNote,
      ruleDraft.requiredDocuments,
      ruleDraft.renewalNote,
    ].join(' ');
    return checkTextPrivacyWarnings(joined);
  }, [ruleDraft]);

  const accessPrivacyWarnings = useMemo(() => {
    const joined = [accessDraft.libraryName, accessDraft.title, accessDraft.description].join(' ');
    return checkTextPrivacyWarnings(joined);
  }, [accessDraft]);

  const complaintPrivacyWarnings = useMemo(() => {
    const joined = [
      complaintDraft.authorityName,
      complaintDraft.channelUsed,
      complaintDraft.acknowledgementRef,
      complaintDraft.issueSummary,
    ].join(' ');
    return checkTextPrivacyWarnings(joined);
  }, [complaintDraft]);

  const checkedDocsCount = TYPICAL_MEMBERSHIP_BASELINE.documents.filter((doc) =>
    Boolean(membershipChecklist[doc.id])
  ).length;

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;
    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleLoadPresetIntoRuleForm() {
    if (!selectedAuthority) return;
    const docsText = (selectedAuthority.requiredDocuments || [])
      .map((doc) => `${doc.name}${doc.type === 'conditional' ? ' (if applicable)' : ''}`)
      .join('; ');
    const feeText = selectedAuthority.statutoryCharges
      ? selectedAuthority.statutoryCharges.isFree
        ? 'No annual membership fee listed (verify deposits/copy fees locally).'
        : `Verify fee schedule locally; caution deposit listed as ${selectedAuthority.statutoryCharges.cautionDeposit?.amount ?? 'not listed'}.`
      : '';
    setRuleDraft({
      authorityName: selectedAuthority.managingAuthority,
      jurisdiction: [selectedAuthority.district, selectedAuthority.state].filter(Boolean).join(', '),
      eligibilityNote: (selectedAuthority.membershipCategories || [])
        .map((cat) => cat.eligibility)
        .filter(Boolean)
        .slice(0, 2)
        .join(' '),
      requiredDocuments: docsText,
      feeAndDepositNote: feeText,
      loanPeriodDays:
        selectedAuthority.renewalRules?.loanPeriodDays !== undefined
          ? String(selectedAuthority.renewalRules.loanPeriodDays)
          : '',
      maxRenewals:
        selectedAuthority.renewalRules?.maxRenewalsAllowed !== undefined
          ? String(selectedAuthority.renewalRules.maxRenewalsAllowed)
          : '',
      onlineRenewal:
        selectedAuthority.renewalRules?.onlineRenewalAvailable === true
          ? 'yes'
          : selectedAuthority.renewalRules?.onlineRenewalAvailable === false
            ? 'no'
            : 'unknown',
      renewalNote: selectedAuthority.renewalRules?.conditions || '',
      sourceUrl: selectedAuthority.sourceUrl || selectedAuthority.portalUrl || '',
      lastReviewedDate: selectedAuthority.lastReviewed || referenceDate,
    });
    setRuleErrors([]);
    setRuleFormOpen(true);
    setStatusMessage('Copied authority details into the local rule form. Review and save to customize.');
  }

  function handleSaveLocalRule(event) {
    event.preventDefault();
    const errors = validateLocalRuleConfig(ruleDraft);
    setRuleErrors(errors);
    if (errors.length > 0) {
      setStatusMessage('Fix the highlighted local authority rule fields before saving.');
      return;
    }
    const normalized = normalizeLocalRuleConfig(ruleDraft);
    setLocalAuthorityRule(normalized);
    setRuleDraft(normalized);
    setRuleFormOpen(false);
    setStatusMessage(`Saved local authority rules for ${normalized.authorityName} in this browser.`);
  }

  function handleClearLocalRule() {
    setLocalAuthorityRule(null);
    setRuleDraft(createEmptyLocalRuleConfig());
    setRuleErrors([]);
    setStatusMessage('Cleared custom local authority rules. Showing typical baseline guidance.');
  }

  function handleSaveAccessibilityUpdate(event) {
    event.preventDefault();
    const errors = validateAccessibilityEntry(accessDraft);
    setAccessErrors(errors);
    if (errors.length > 0) {
      setStatusMessage('Review the accessibility update fields before saving.');
      return;
    }
    if (editingAccessId) {
      const updated = createAccessibilityEntry(accessDraft, editingAccessId);
      setAccessibilityUpdates((prev) =>
        prev.map((item) => (item.id === editingAccessId ? updated : item))
      );
      setEditingAccessId(null);
      setStatusMessage(`Updated accessibility listing "${updated.title}".`);
    } else {
      const created = createAccessibilityEntry(accessDraft);
      setAccessibilityUpdates((prev) => [created, ...prev].slice(0, MAX_LOCAL_UPDATES));
      setStatusMessage(`Added accessibility listing "${created.title}" to this browser.`);
    }
    setAccessDraft(createInitialAccessibilityDraft());
    setAccessErrors([]);
    setAccessFormOpen(false);
  }

  function handleEditAccessibilityUpdate(item) {
    setEditingAccessId(item.id);
    setAccessDraft({
      category: item.category,
      libraryName: item.libraryName,
      title: item.title,
      status: item.status,
      description: item.description,
      sourceUrl: item.sourceUrl || '',
      lastReviewed: item.lastReviewed || referenceDate,
    });
    setAccessErrors([]);
    setAccessFormOpen(true);
  }

  function handleRemoveAccessibilityUpdate(id, title) {
    setAccessibilityUpdates((prev) => prev.filter((item) => item.id !== id));
    setStatusMessage(`Removed local accessibility update "${title}".`);
  }

  function handleSelectComplaintCategory(categoryId) {
    setSelectedComplaintCategory(categoryId);
    setComplaintDraft((prev) => ({ ...prev, category: categoryId }));
  }

  function handleSaveAcknowledgement(event) {
    event.preventDefault();
    const draftToSave = {
      ...complaintDraft,
      authorityName:
        complaintDraft.authorityName.trim() ||
        (complaintAuthority ? `${complaintAuthority.name} — ${complaintAuthority.managingAuthority}` : ''),
    };
    const errors = validateComplaintAcknowledgement(draftToSave);
    setComplaintErrors(errors);
    if (errors.length > 0) {
      setStatusMessage('Fix the highlighted complaint follow-up fields before saving.');
      return;
    }
    const entry = createComplaintAcknowledgement(draftToSave);
    setComplaintAcknowledgements((prev) => [entry, ...prev].slice(0, MAX_ACKNOWLEDGEMENTS));
    setComplaintDraft(createInitialComplaintDraft(selectedComplaintCategory, ''));
    setComplaintErrors([]);
    setOpenSlipId(entry.id);
    setStatusMessage(
      entry.privacyRedacted
        ? 'Saved follow-up acknowledgement locally after redacting possible personal identifiers.'
        : 'Saved follow-up acknowledgement locally in this browser.'
    );
  }

  function handleAcknowledgementStatusChange(id, nextStatus) {
    setComplaintAcknowledgements((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: nextStatus } : item))
    );
    setStatusMessage('Updated local follow-up status.');
  }

  function handleDeleteAcknowledgement(id) {
    setComplaintAcknowledgements((prev) => prev.filter((item) => item.id !== id));
    if (openSlipId === id) setOpenSlipId(null);
    setStatusMessage('Deleted follow-up acknowledgement from this browser.');
  }

  async function handleCopySlip(record) {
    const text = formatFollowUpSlip(record);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setStatusMessage('Copied follow-up slip to clipboard.');
      } else {
        setOpenSlipId(record.id);
        setStatusMessage('Clipboard unavailable. Select and copy the follow-up slip shown below.');
      }
    } catch {
      setOpenSlipId(record.id);
      setStatusMessage('Clipboard unavailable. Select and copy the follow-up slip shown below.');
    }
  }

  function handleResetAllData() {
    clearNavigatorState(customStorage);
    setMembershipChecklist({});
    setLocalAuthorityRule(null);
    setRuleDraft(createEmptyLocalRuleConfig());
    setAccessibilityUpdates([]);
    setComplaintAcknowledgements([]);
    setOpenSlipId(null);
    setConfirmReset(false);
    setStatusMessage('Cleared all locally saved rules, accessibility updates, and acknowledgements.');
  }

  return (
    <main className="plsn-page" aria-label={NAVIGATOR_META.title}>
      <StandardPageHeader
        eyebrow="Civic Service Guide"
        eyebrowIcon={<BookOpen size={15} aria-hidden="true" />}
        title={NAVIGATOR_META.title}
        subtitle={NAVIGATOR_META.subtitle}
        badgeText={`Last reviewed: ${referenceDate}`}
        badgeType="accent"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Public Library Navigator' },
        ]}
      >
        <div className="plsn-meta-bar">
          <span className="plsn-pill">Independent guide — not an official library portal</span>
          <span className="plsn-pill plsn-pill--membership">Local rules configurable</span>
          <span className="plsn-pill plsn-pill--access">Accessibility easy to update</span>
          <span className="plsn-pill plsn-pill--complaint">No account or ID numbers required</span>
        </div>
      </StandardPageHeader>

      <div className="plsn-banner-group">
        <div className="plsn-notice plsn-notice--info" role="note">
          <Info size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Local rules vary:</strong> {NAVIGATOR_META.disclaimer}
          </div>
        </div>
        <div className="plsn-notice plsn-notice--privacy" role="note">
          <ShieldCheck size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>{NAVIGATOR_META.privacyNotice}</div>
        </div>
        {statusMessage && (
          <div className="plsn-notice" role="status" aria-live="polite">
            <CheckCircle2 size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>{statusMessage}</div>
          </div>
        )}
      </div>

      <div className="plsn-tablist" role="tablist" aria-label="Library navigator pathways">
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            id={`plsn-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`plsn-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            className={`plsn-tab plsn-tab--${tab.tone}`}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'membership' && (
        <section
          id="plsn-panel-membership"
          role="tabpanel"
          aria-labelledby="plsn-tab-membership"
          className="plsn-stack"
        >
          <div className="plsn-pathway-switch">
            <span>
              <strong className="plsn-pill plsn-pill--membership">Membership pathway</strong>{' '}
              Covers eligibility, application documents, and renewal steps only.
            </span>
            <button
              type="button"
              className="plsn-btn"
              onClick={() => setActiveTab('complaints')}
            >
              <ArrowRightLeft size={15} aria-hidden="true" />
              Switch to Facility Complaints
            </button>
          </div>

          <section className="plsn-panel plsn-panel--membership">
            <div className="plsn-panel-header">
              <div>
                <h2>1. Choose your library authority or configure local rules</h2>
                <p className="plsn-muted">
                  Local requirements differ by state, district, and branch. Pick a listed authority
                  to view its verified source record, or configure your own local rules below.
                </p>
              </div>
              <span className="plsn-pill plsn-pill--membership">
                {localAuthorityRule
                  ? 'Configured local rule active'
                  : selectedAuthority
                    ? 'Authority-verified record'
                    : TYPICAL_MEMBERSHIP_BASELINE.scopeLabel}
              </span>
            </div>

            <div className="plsn-form-grid">
              <label className="plsn-field plsn-field--wide">
                Select a public library authority
                <select
                  value={selectedAuthorityId}
                  onChange={(event) => setSelectedAuthorityId(event.target.value)}
                >
                  {authorityPresets.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.name} ({preset.state})
                    </option>
                  ))}
                  <option value="custom">Other / Local library not listed here</option>
                </select>
              </label>
            </div>

            {selectedAuthority && (
              <div className="plsn-card" style={{ marginTop: '0.9rem' }}>
                <div className="plsn-panel-header" style={{ marginBottom: 0 }}>
                  <div>
                    <h3>{selectedAuthority.name}</h3>
                    <p className="plsn-muted">
                      Managed by: <strong>{selectedAuthority.managingAuthority}</strong>
                    </p>
                  </div>
                  <FreshnessPill
                    date={selectedAuthority.lastReviewed}
                    referenceDate={referenceDate}
                  />
                </div>
                <p className="plsn-muted">
                  Hours: {selectedAuthority.hours} · Last reviewed:{' '}
                  <strong>{selectedAuthority.lastReviewed || 'Not recorded'}</strong>
                </p>
                {selectedAuthority.renewalRules && (
                  <p className="plsn-muted">
                    Renewal rule (this authority only): loan period{' '}
                    {selectedAuthority.renewalRules.loanPeriodDays} days, max{' '}
                    {selectedAuthority.renewalRules.maxRenewalsAllowed} renewal(s), online renewal:{' '}
                    {selectedAuthority.renewalRules.onlineRenewalAvailable ? 'Yes' : 'No / desk only'}.{' '}
                    {selectedAuthority.renewalRules.conditions}
                  </p>
                )}
                <div className="plsn-actions">
                  <SafeLink url={selectedAuthority.sourceUrl} label="Official membership rules" />
                  <SafeLink url={selectedAuthority.opacUrl} label="OPAC catalogue" />
                  <button
                    type="button"
                    className="plsn-btn"
                    onClick={handleLoadPresetIntoRuleForm}
                  >
                    <Edit3 size={14} aria-hidden="true" />
                    Customize as local rule
                  </button>
                  <button
                    type="button"
                    className="plsn-btn"
                    onClick={() => {
                      setAccessQuery(selectedAuthority.state);
                      setActiveTab('accessibility');
                    }}
                  >
                    View accessible resources
                  </button>
                </div>
              </div>
            )}

            {localAuthorityRule && (
              <div
                className="plsn-card"
                style={{ marginTop: '0.9rem', borderColor: '#0284c7' }}
                data-testid="active-local-rule"
              >
                <div className="plsn-panel-header" style={{ marginBottom: 0 }}>
                  <div>
                    <span className="plsn-pill plsn-pill--membership">
                      Custom local rule (saved in browser)
                    </span>
                    <h3 style={{ marginTop: '0.4rem' }}>{localAuthorityRule.authorityName}</h3>
                    <p className="plsn-muted">{localAuthorityRule.jurisdiction}</p>
                  </div>
                  <FreshnessPill
                    date={localAuthorityRule.lastReviewedDate}
                    referenceDate={referenceDate}
                  />
                </div>
                {localAuthorityRule.eligibilityNote && (
                  <p>
                    <strong>Eligibility:</strong> {localAuthorityRule.eligibilityNote}
                  </p>
                )}
                {localAuthorityRule.requiredDocuments && (
                  <p>
                    <strong>Documents:</strong> {localAuthorityRule.requiredDocuments}
                  </p>
                )}
                {localAuthorityRule.feeAndDepositNote && (
                  <p>
                    <strong>Fees / deposit:</strong> {localAuthorityRule.feeAndDepositNote}
                  </p>
                )}
                <p className="plsn-muted">
                  Loan period: {localAuthorityRule.loanPeriodDays || 'Not set'} day(s) · Max
                  renewals: {localAuthorityRule.maxRenewals || 'Not set'} · Online renewal:{' '}
                  {localAuthorityRule.onlineRenewal} · Last reviewed:{' '}
                  {localAuthorityRule.lastReviewedDate}
                </p>
                {localAuthorityRule.renewalNote && <p>{localAuthorityRule.renewalNote}</p>}
                <div className="plsn-actions">
                  <SafeLink url={localAuthorityRule.sourceUrl} label="Configured source link" />
                  <button
                    type="button"
                    className="plsn-btn"
                    onClick={() => {
                      setRuleDraft(localAuthorityRule);
                      setRuleFormOpen(true);
                    }}
                  >
                    <Edit3 size={14} aria-hidden="true" />
                    Edit local rule
                  </button>
                  <button
                    type="button"
                    className="plsn-btn plsn-btn--danger"
                    onClick={handleClearLocalRule}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    Clear local rule
                  </button>
                </div>
              </div>
            )}

            <div className="plsn-actions">
              <button
                type="button"
                className="plsn-btn plsn-btn--primary"
                onClick={() => setRuleFormOpen((open) => !open)}
              >
                {ruleFormOpen ? 'Hide local rule configurator' : 'Configure local authority rules'}
              </button>
            </div>

            {ruleFormOpen && (
              <form
                className="plsn-stack"
                style={{ marginTop: '1rem' }}
                onSubmit={handleSaveLocalRule}
                noValidate
              >
                <p className="plsn-muted">
                  Save verified local rules for your municipal, district, or state library in this
                  browser. Do not enter personal IDs, library card numbers, or account passwords.
                </p>
                <div className="plsn-form-grid">
                  <label className="plsn-field">
                    Local authority / branch name
                    <input
                      value={ruleDraft.authorityName}
                      onChange={(e) =>
                        setRuleDraft((prev) => ({ ...prev, authorityName: e.target.value }))
                      }
                      placeholder="e.g. Pune Municipal Public Library"
                    />
                  </label>
                  <label className="plsn-field">
                    State / District / Local body
                    <input
                      value={ruleDraft.jurisdiction}
                      onChange={(e) =>
                        setRuleDraft((prev) => ({ ...prev, jurisdiction: e.target.value }))
                      }
                      placeholder="e.g. Pune, Maharashtra"
                    />
                  </label>
                  <label className="plsn-field">
                    Loan period (days, optional)
                    <input
                      type="number"
                      min="0"
                      max="365"
                      value={ruleDraft.loanPeriodDays}
                      onChange={(e) =>
                        setRuleDraft((prev) => ({ ...prev, loanPeriodDays: e.target.value }))
                      }
                    />
                  </label>
                  <label className="plsn-field">
                    Max renewals (optional)
                    <input
                      type="number"
                      min="0"
                      max="20"
                      value={ruleDraft.maxRenewals}
                      onChange={(e) =>
                        setRuleDraft((prev) => ({ ...prev, maxRenewals: e.target.value }))
                      }
                    />
                  </label>
                  <label className="plsn-field">
                    Online renewal available?
                    <select
                      value={ruleDraft.onlineRenewal}
                      onChange={(e) =>
                        setRuleDraft((prev) => ({ ...prev, onlineRenewal: e.target.value }))
                      }
                    >
                      <option value="unknown">Unknown — verify locally</option>
                      <option value="yes">Yes</option>
                      <option value="no">No — desk only</option>
                    </select>
                  </label>
                  <label className="plsn-field">
                    Last-reviewed date
                    <input
                      type="date"
                      value={ruleDraft.lastReviewedDate}
                      onChange={(e) =>
                        setRuleDraft((prev) => ({ ...prev, lastReviewedDate: e.target.value }))
                      }
                    />
                  </label>
                  <label className="plsn-field plsn-field--wide">
                    Official HTTPS source link (optional)
                    <input
                      type="url"
                      value={ruleDraft.sourceUrl}
                      onChange={(e) =>
                        setRuleDraft((prev) => ({ ...prev, sourceUrl: e.target.value }))
                      }
                      placeholder="https://"
                    />
                  </label>
                  <label className="plsn-field plsn-field--wide">
                    Eligibility summary (local rule)
                    <textarea
                      value={ruleDraft.eligibilityNote}
                      onChange={(e) =>
                        setRuleDraft((prev) => ({ ...prev, eligibilityNote: e.target.value }))
                      }
                      placeholder="Who can join and which membership categories exist here"
                    />
                  </label>
                  <label className="plsn-field plsn-field--wide">
                    Accepted application documents (local rule)
                    <textarea
                      value={ruleDraft.requiredDocuments}
                      onChange={(e) =>
                        setRuleDraft((prev) => ({ ...prev, requiredDocuments: e.target.value }))
                      }
                      placeholder="Documents required by this authority, plus alternate proof options"
                    />
                  </label>
                  <label className="plsn-field">
                    Fees / deposit note (optional)
                    <input
                      value={ruleDraft.feeAndDepositNote}
                      onChange={(e) =>
                        setRuleDraft((prev) => ({ ...prev, feeAndDepositNote: e.target.value }))
                      }
                      placeholder="e.g. Free reading room; refundable deposit applies"
                    />
                  </label>
                  <label className="plsn-field plsn-field--wide">
                    Renewal conditions (optional)
                    <textarea
                      value={ruleDraft.renewalNote}
                      onChange={(e) =>
                        setRuleDraft((prev) => ({ ...prev, renewalNote: e.target.value }))
                      }
                      placeholder="How and when members can renew"
                    />
                  </label>
                </div>

                {rulePrivacyWarnings.length > 0 && (
                  <div className="plsn-notice plsn-notice--warning" role="alert">
                    <AlertTriangle size={18} aria-hidden="true" />
                    <span>
                      Possible personal info detected ({rulePrivacyWarnings.join(', ')}). Sensitive
                      details will be redacted automatically when saved.
                    </span>
                  </div>
                )}

                {ruleErrors.length > 0 && (
                  <ul className="plsn-errors" role="alert">
                    {ruleErrors.map((err) => (
                      <li key={err}>{err}</li>
                    ))}
                  </ul>
                )}

                <div className="plsn-actions">
                  <button type="submit" className="plsn-btn plsn-btn--primary">
                    Save local authority rules
                  </button>
                  <button
                    type="button"
                    className="plsn-btn"
                    onClick={() => setRuleFormOpen(false)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </section>

          <section className="plsn-panel plsn-panel--membership">
            <div className="plsn-panel-header">
              <div>
                <h2>2. Typical eligibility, documents & renewal steps</h2>
                <p className="plsn-muted">{TYPICAL_MEMBERSHIP_BASELINE.authorityNote}</p>
              </div>
              <span className="plsn-pill">{TYPICAL_MEMBERSHIP_BASELINE.scopeLabel}</span>
            </div>

            <div className="plsn-grid">
              <article className="plsn-card">
                <h3>Typical eligibility</h3>
                <ul className="plsn-list">
                  {TYPICAL_MEMBERSHIP_BASELINE.eligibility.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </article>

              <article className="plsn-card">
                <h3>Typical renewal steps</h3>
                <ol className="plsn-list">
                  {TYPICAL_MEMBERSHIP_BASELINE.renewalSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </article>
            </div>

            <hr className="plsn-divider" />

            <div className="plsn-panel-header" style={{ marginBottom: '0.5rem' }}>
              <h3>Application documents checklist (local prep only)</h3>
              <span className="plsn-pill">
                {checkedDocsCount} / {TYPICAL_MEMBERSHIP_BASELINE.documents.length} checked
              </span>
            </div>
            <p className="plsn-muted" style={{ marginBottom: '0.65rem' }}>
              Tick items to prepare for your visit. No documents or ID numbers are uploaded.
            </p>
            <div className="plsn-checklist">
              {TYPICAL_MEMBERSHIP_BASELINE.documents.map((doc) => (
                <label key={doc.id} className="plsn-check-item">
                  <input
                    type="checkbox"
                    checked={Boolean(membershipChecklist[doc.id])}
                    onChange={(event) =>
                      setMembershipChecklist((prev) => ({
                        ...prev,
                        [doc.id]: event.target.checked,
                      }))
                    }
                  />
                  <span>
                    <strong>{doc.label}</strong>
                    <br />
                    <span className="plsn-muted">{doc.detail}</span>
                  </span>
                </label>
              ))}
            </div>
          </section>
        </section>
      )}

      {activeTab === 'accessibility' && (
        <section
          id="plsn-panel-accessibility"
          role="tabpanel"
          aria-labelledby="plsn-tab-accessibility"
          className="plsn-stack"
        >
          <section className="plsn-panel plsn-panel--access">
            <div className="plsn-panel-header">
              <div>
                <h2>Accessible reading, assistive facilities & digital learning</h2>
                <p className="plsn-muted">
                  Search verified accessibility features and national digital-learning portals.
                  Unknown items are never guessed — confirm with the branch or update a local
                  record below.
                </p>
              </div>
              <button
                type="button"
                className="plsn-btn plsn-btn--access"
                onClick={() => {
                  setEditingAccessId(null);
                  setAccessDraft(createInitialAccessibilityDraft());
                  setAccessErrors([]);
                  setAccessFormOpen((open) => !open);
                }}
              >
                <Plus size={15} aria-hidden="true" />
                {accessFormOpen ? 'Close update form' : 'Add or update accessibility info'}
              </button>
            </div>

            {accessFormOpen && (
              <form
                className="plsn-card"
                style={{ marginBottom: '1rem', borderColor: '#059669' }}
                onSubmit={handleSaveAccessibilityUpdate}
                noValidate
              >
                <h3>
                  {editingAccessId
                    ? 'Edit local accessibility listing'
                    : 'Add or update accessibility information'}
                </h3>
                <p className="plsn-muted">
                  Changes appear immediately in the list below and stay in this browser. Always link
                  an official HTTPS source when available and set the review date.
                </p>
                <div className="plsn-form-grid">
                  <label className="plsn-field">
                    Category
                    <select
                      value={accessDraft.category}
                      onChange={(e) =>
                        setAccessDraft((prev) => ({ ...prev, category: e.target.value }))
                      }
                    >
                      {ACCESSIBILITY_CATEGORY_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="plsn-field">
                    Status
                    <select
                      value={accessDraft.status}
                      onChange={(e) =>
                        setAccessDraft((prev) => ({ ...prev, status: e.target.value }))
                      }
                    >
                      {ACCESSIBILITY_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="plsn-field">
                    Resource or facility name
                    <input
                      value={accessDraft.title}
                      onChange={(e) =>
                        setAccessDraft((prev) => ({ ...prev, title: e.target.value }))
                      }
                      placeholder="e.g. Ground-floor Braille desk"
                    />
                  </label>
                  <label className="plsn-field">
                    Library / branch name
                    <input
                      value={accessDraft.libraryName}
                      onChange={(e) =>
                        setAccessDraft((prev) => ({ ...prev, libraryName: e.target.value }))
                      }
                      placeholder="e.g. District Central Library"
                    />
                  </label>
                  <label className="plsn-field">
                    Official HTTPS source link (optional)
                    <input
                      type="url"
                      value={accessDraft.sourceUrl}
                      onChange={(e) =>
                        setAccessDraft((prev) => ({ ...prev, sourceUrl: e.target.value }))
                      }
                      placeholder="https://"
                    />
                  </label>
                  <label className="plsn-field">
                    Last-reviewed date
                    <input
                      type="date"
                      value={accessDraft.lastReviewed}
                      onChange={(e) =>
                        setAccessDraft((prev) => ({ ...prev, lastReviewed: e.target.value }))
                      }
                    />
                  </label>
                  <label className="plsn-field plsn-field--wide">
                    Plain-language access note (optional)
                    <textarea
                      value={accessDraft.description}
                      onChange={(e) =>
                        setAccessDraft((prev) => ({ ...prev, description: e.target.value }))
                      }
                      placeholder="e.g. Step-free entrance via North Gate; confirm hours before visiting"
                    />
                  </label>
                </div>

                {accessPrivacyWarnings.length > 0 && (
                  <div className="plsn-notice plsn-notice--warning" role="alert">
                    <AlertTriangle size={18} aria-hidden="true" />
                    <span>
                      Possible personal info detected ({accessPrivacyWarnings.join(', ')}). It will
                      be redacted automatically on save.
                    </span>
                  </div>
                )}

                {accessErrors.length > 0 && (
                  <ul className="plsn-errors" role="alert">
                    {accessErrors.map((err) => (
                      <li key={err}>{err}</li>
                    ))}
                  </ul>
                )}

                <div className="plsn-actions">
                  <button type="submit" className="plsn-btn plsn-btn--access">
                    {editingAccessId ? 'Save update' : 'Save accessibility entry'}
                  </button>
                  <button
                    type="button"
                    className="plsn-btn"
                    onClick={() => {
                      setAccessFormOpen(false);
                      setEditingAccessId(null);
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="plsn-form-grid" style={{ marginBottom: '1rem' }}>
              <label className="plsn-field">
                Search resources or libraries
                <div style={{ position: 'relative' }}>
                  <Search
                    size={15}
                    aria-hidden="true"
                    style={{ position: 'absolute', left: 10, top: 11, opacity: 0.65 }}
                  />
                  <input
                    style={{ paddingLeft: '2rem' }}
                    value={accessQuery}
                    onChange={(e) => setAccessQuery(e.target.value)}
                    placeholder="Braille, ramp, NDLI, Chennai..."
                  />
                </div>
              </label>
              <label className="plsn-field">
                Category
                <select
                  value={accessCategory}
                  onChange={(e) => setAccessCategory(e.target.value)}
                >
                  <option value="all">All categories</option>
                  {ACCESSIBILITY_CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="plsn-field">
                Availability status
                <select value={accessStatus} onChange={(e) => setAccessStatus(e.target.value)}>
                  <option value="all">All statuses</option>
                  {ACCESSIBILITY_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <p className="plsn-muted" style={{ marginBottom: '0.75rem' }}>
              Showing <strong>{visibleAccessibilityItems.length}</strong> listing(s). Notice a
              blocked ramp, broken assistive workstation, or missing format? Report it in the{' '}
              <button
                type="button"
                className="plsn-link"
                style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }}
                onClick={() => {
                  handleSelectComplaintCategory('accessibility_barrier');
                  setActiveTab('complaints');
                }}
              >
                Facility Complaints pathway
              </button>
              .
            </p>

            {visibleAccessibilityItems.length === 0 ? (
              <div className="plsn-empty">
                No matching accessible resources found. Try clearing the search filter or add a
                local update above.
              </div>
            ) : (
              <div className="plsn-grid">
                {visibleAccessibilityItems.map((item) => {
                  const statusMeta = ACCESS_STATUS_META.get(item.status) || {
                    label: 'Unknown',
                    pill: 'neutral',
                  };
                  return (
                    <article key={item.id} className="plsn-card">
                      <div className="plsn-meta-bar" style={{ justifyContent: 'flex-start', marginTop: 0 }}>
                        <span className="plsn-pill">
                          {ACCESS_CATEGORY_LABELS.get(item.category) || item.category}
                        </span>
                        <span className={`plsn-pill plsn-pill--${statusMeta.pill}`}>
                          {statusMeta.label}
                        </span>
                      </div>
                      <h3>{item.title}</h3>
                      <p className="plsn-muted">
                        <strong>{item.libraryName}</strong> · {item.scope}
                      </p>
                      {item.description && <p className="plsn-muted">{item.description}</p>}
                      <p className="plsn-muted">
                        Last reviewed: <strong>{item.lastReviewed || 'Not recorded'}</strong>
                      </p>
                      <div className="plsn-actions">
                        <SafeLink url={item.sourceUrl} label="Official source" />
                        {item.isLocalUpdate && (
                          <>
                            <button
                              type="button"
                              className="plsn-btn"
                              onClick={() => handleEditAccessibilityUpdate(item)}
                            >
                              <Edit3 size={13} aria-hidden="true" />
                              Edit
                            </button>
                            <button
                              type="button"
                              className="plsn-btn plsn-btn--danger"
                              aria-label={`Remove ${item.title}`}
                              onClick={() => handleRemoveAccessibilityUpdate(item.id, item.title)}
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </section>
      )}

      {activeTab === 'complaints' && (
        <section
          id="plsn-panel-complaints"
          role="tabpanel"
          aria-labelledby="plsn-tab-complaints"
          className="plsn-stack"
        >
          <div className="plsn-pathway-switch">
            <span>
              <strong className="plsn-pill plsn-pill--complaint">Complaint pathway</strong>{' '}
              Separate from membership — for closures, damage, unavailable services, or access
              barriers.
            </span>
            <button
              type="button"
              className="plsn-btn"
              onClick={() => setActiveTab('membership')}
            >
              <ArrowRightLeft size={15} aria-hidden="true" />
              Switch to Membership & Renewal
            </button>
          </div>

          <section className="plsn-panel plsn-panel--complaint">
            <h2>1. Choose the facility issue type</h2>
            <p className="plsn-muted" style={{ marginBottom: '0.8rem' }}>
              Civic Help Setu does not file complaints on your behalf. Select an issue below to see
              what to check first, which non-personal facts to record, and where to escalate.
            </p>
            <div className="plsn-grid">
              {COMPLAINT_CATEGORIES.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  className="plsn-card-btn"
                  aria-pressed={selectedComplaintCategory === category.id}
                  onClick={() => handleSelectComplaintCategory(category.id)}
                >
                  <strong>{category.label}</strong>
                  <span className="plsn-muted">{category.shortDesc}</span>
                </button>
              ))}
            </div>

            <div className="plsn-grid" style={{ marginTop: '1rem' }}>
              <article className="plsn-card">
                <h3>What to check first</h3>
                <ul className="plsn-list">
                  {activeComplaintCategory.checkFirst.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </article>
              <article className="plsn-card">
                <h3>Non-personal details to note</h3>
                <ul className="plsn-list">
                  {activeComplaintCategory.evidenceToNote.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <p className="plsn-muted" style={{ marginTop: '0.4rem' }}>
                  <strong>Typical channel:</strong> {activeComplaintCategory.typicalChannel}
                </p>
              </article>
            </div>
          </section>

          <section className="plsn-panel plsn-panel--complaint">
            <div className="plsn-panel-header">
              <div>
                <h2>2. Identify the relevant library authority</h2>
                <p className="plsn-muted">
                  Filter by state to find the managing authority and official escalation channels.
                </p>
              </div>
              <Building2 size={20} aria-hidden="true" />
            </div>

            <div className="plsn-form-grid">
              <label className="plsn-field">
                Filter by State / UT
                <select
                  value={complaintStateFilter}
                  onChange={(e) => setComplaintStateFilter(e.target.value)}
                >
                  <option value="all">All states in directory</option>
                  {availableStates.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>
              <label className="plsn-field">
                Select library authority
                <select
                  value={complaintAuthorityId}
                  onChange={(e) => setComplaintAuthorityId(e.target.value)}
                >
                  {filteredComplaintAuthorities.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.name} ({preset.state})
                    </option>
                  ))}
                  <option value="other">Other / Local library not listed</option>
                </select>
              </label>
            </div>

            {complaintAuthority ? (
              <div className="plsn-card" style={{ marginTop: '0.9rem' }}>
                <div className="plsn-panel-header" style={{ marginBottom: 0 }}>
                  <div>
                    <h3>{complaintAuthority.managingAuthority}</h3>
                    <p className="plsn-muted">
                      Branch: {complaintAuthority.name} · {complaintAuthority.state}
                    </p>
                  </div>
                  <FreshnessPill
                    date={complaintAuthority.lastReviewed}
                    referenceDate={referenceDate}
                  />
                </div>
                <ul className="plsn-list">
                  {complaintAuthority.complaintChannels.map((ch) => (
                    <li key={`${ch.level}-${ch.channel}`}>
                      <strong>{ch.level}:</strong> {ch.channel} ({ch.jurisdiction}){' '}
                      {ch.url && <SafeLink url={ch.url} label="Open portal" />}
                    </li>
                  ))}
                </ul>
                <div className="plsn-actions">
                  <button
                    type="button"
                    className="plsn-btn"
                    onClick={() =>
                      setComplaintDraft((prev) => ({
                        ...prev,
                        authorityName: `${complaintAuthority.name} — ${complaintAuthority.managingAuthority}`,
                      }))
                    }
                  >
                    Use in follow-up note below
                  </button>
                </div>
              </div>
            ) : (
              <div className="plsn-card" style={{ marginTop: '0.9rem' }}>
                <h3>How to identify an unlisted local library authority</h3>
                <ul className="plsn-list">
                  <li>
                    Check the entrance signboard or library receipt for the managing body (for
                    example, Municipal Corporation, Zilla Parishad, or State Directorate of Public
                    Libraries).
                  </li>
                  <li>
                    Raise facility or closure issues with the Branch Officer-in-Charge first, then
                    the managing authority’s official grievance portal.
                  </li>
                </ul>
                <div className="plsn-grid" style={{ marginTop: '0.5rem' }}>
                  {NATIONAL_ESCALATION_CHANNELS.map((ch) => (
                    <div key={ch.id} className="plsn-card">
                      <strong>{ch.label}</strong>
                      <span className="plsn-muted">{ch.whenToUse}</span>
                      <span className="plsn-muted">Last reviewed: {ch.lastReviewed}</span>
                      <SafeLink url={ch.url} label="Official portal" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="plsn-panel plsn-panel--complaint">
            <h2>3. Retain an acknowledgement for follow-up (local browser only)</h2>
            <p className="plsn-muted">
              Keep a simple follow-up note after you submit an issue directly to your library or
              official portal. No name, email, phone, Aadhaar, library card number, or account login
              is asked or stored.
            </p>

            <form
              className="plsn-stack"
              style={{ marginTop: '0.9rem' }}
              onSubmit={handleSaveAcknowledgement}
              noValidate
            >
              <div className="plsn-form-grid">
                <label className="plsn-field">
                  Complaint category
                  <select
                    value={complaintDraft.category}
                    onChange={(e) => {
                      setSelectedComplaintCategory(e.target.value);
                      setComplaintDraft((prev) => ({ ...prev, category: e.target.value }));
                    }}
                  >
                    {COMPLAINT_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="plsn-field">
                  Library / managing authority
                  <input
                    value={complaintDraft.authorityName}
                    onChange={(e) =>
                      setComplaintDraft((prev) => ({ ...prev, authorityName: e.target.value }))
                    }
                    placeholder="e.g. Central Branch — Municipal Library Dept."
                  />
                </label>
                <label className="plsn-field">
                  Date observed or submitted
                  <input
                    type="date"
                    value={complaintDraft.submittedDate}
                    onChange={(e) =>
                      setComplaintDraft((prev) => ({ ...prev, submittedDate: e.target.value }))
                    }
                  />
                </label>
                <label className="plsn-field">
                  Acknowledgement / reference code (optional)
                  <input
                    value={complaintDraft.acknowledgementRef}
                    onChange={(e) =>
                      setComplaintDraft((prev) => ({
                        ...prev,
                        acknowledgementRef: e.target.value,
                      }))
                    }
                    placeholder="e.g. DESK-2026-104 (do not enter card number)"
                  />
                </label>
                <label className="plsn-field">
                  Channel used (optional)
                  <input
                    value={complaintDraft.channelUsed}
                    onChange={(e) =>
                      setComplaintDraft((prev) => ({ ...prev, channelUsed: e.target.value }))
                    }
                    placeholder="e.g. Branch complaint register or CPGRAMS"
                  />
                </label>
                <label className="plsn-field">
                  Follow-up status
                  <select
                    value={complaintDraft.status}
                    onChange={(e) =>
                      setComplaintDraft((prev) => ({ ...prev, status: e.target.value }))
                    }
                  >
                    {FOLLOW_UP_STATUSES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="plsn-field">
                  Next follow-up date (optional)
                  <input
                    type="date"
                    value={complaintDraft.nextFollowUpDate}
                    onChange={(e) =>
                      setComplaintDraft((prev) => ({ ...prev, nextFollowUpDate: e.target.value }))
                    }
                  />
                </label>
                <label className="plsn-field plsn-field--wide">
                  Short factual summary (no personal IDs or reading history)
                  <textarea
                    value={complaintDraft.issueSummary}
                    onChange={(e) =>
                      setComplaintDraft((prev) => ({ ...prev, issueSummary: e.target.value }))
                    }
                    placeholder="Example: Main entrance ramp blocked by construction materials on morning visit; no alternate sign posted."
                  />
                </label>
              </div>

              {complaintPrivacyWarnings.length > 0 && (
                <div className="plsn-notice plsn-notice--warning" role="alert">
                  <AlertTriangle size={18} aria-hidden="true" />
                  <span>
                    Possible personal or account info detected (
                    {complaintPrivacyWarnings.join(', ')}). Remove it before saving — sensitive
                    fields are automatically redacted.
                  </span>
                </div>
              )}

              {complaintErrors.length > 0 && (
                <ul className="plsn-errors" role="alert">
                  {complaintErrors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              )}

              <div className="plsn-actions">
                <button type="submit" className="plsn-btn plsn-btn--complaint">
                  Save acknowledgement locally
                </button>
              </div>
            </form>

            <hr className="plsn-divider" />

            <h3>Saved local acknowledgements ({complaintAcknowledgements.length})</h3>
            {complaintAcknowledgements.length === 0 ? (
              <div className="plsn-empty">
                No follow-up acknowledgements saved in this browser yet.
              </div>
            ) : (
              <div className="plsn-stack" style={{ marginTop: '0.75rem' }}>
                {complaintAcknowledgements.map((rec) => {
                  const cat = COMPLAINT_CATEGORY_MAP.get(rec.category);
                  return (
                    <article key={rec.id} className="plsn-card">
                      <div className="plsn-panel-header" style={{ marginBottom: 0 }}>
                        <div>
                          <span className="plsn-pill plsn-pill--complaint">
                            {cat ? cat.label : rec.category}
                          </span>
                          <h3 style={{ marginTop: '0.35rem' }}>{rec.authorityName}</h3>
                          <p className="plsn-muted">
                            Date: {rec.submittedDate} · Ref:{' '}
                            <strong>{rec.acknowledgementRef || 'Not recorded'}</strong>
                          </p>
                        </div>
                        <label className="plsn-field" style={{ minWidth: 190 }}>
                          Status
                          <select
                            aria-label={`Follow-up status for ${rec.authorityName}`}
                            value={rec.status}
                            onChange={(e) =>
                              handleAcknowledgementStatusChange(rec.id, e.target.value)
                            }
                          >
                            {FOLLOW_UP_STATUSES.map((st) => (
                              <option key={st.id} value={st.id}>
                                {st.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <p>{rec.issueSummary}</p>
                      <p className="plsn-muted">
                        Status label: {FOLLOW_UP_STATUS_LABELS.get(rec.status) || rec.status}
                        {rec.nextFollowUpDate ? ` · Next follow-up: ${rec.nextFollowUpDate}` : ''}
                      </p>
                      <div className="plsn-actions">
                        <button
                          type="button"
                          className="plsn-btn"
                          onClick={() => handleCopySlip(rec)}
                        >
                          <ClipboardCopy size={14} aria-hidden="true" />
                          Copy follow-up slip
                        </button>
                        <button
                          type="button"
                          className="plsn-btn"
                          onClick={() => setOpenSlipId((id) => (id === rec.id ? null : rec.id))}
                        >
                          {openSlipId === rec.id ? 'Hide slip' : 'View slip'}
                        </button>
                        <button
                          type="button"
                          className="plsn-btn plsn-btn--danger"
                          aria-label={`Delete acknowledgement for ${rec.authorityName}`}
                          onClick={() => handleDeleteAcknowledgement(rec.id)}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                          Delete
                        </button>
                      </div>
                      {openSlipId === rec.id && (
                        <pre className="plsn-slip">{formatFollowUpSlip(rec)}</pre>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </section>
      )}

      {activeTab === 'sources' && (
        <section
          id="plsn-panel-sources"
          role="tabpanel"
          aria-labelledby="plsn-tab-sources"
          className="plsn-stack"
        >
          <section className="plsn-panel">
            <div className="plsn-panel-header">
              <div>
                <h2>Official sources & review dates</h2>
                <p className="plsn-muted">
                  Guide last reviewed on <strong>{referenceDate}</strong>. Individual external
                  sources carry their own verification date below.
                </p>
              </div>
              <FreshnessPill date={referenceDate} referenceDate={referenceDate} />
            </div>

            <div className="plsn-grid">
              {officialSources.map((src) => (
                <article key={src.id} className="plsn-card">
                  <div className="plsn-meta-bar" style={{ justifyContent: 'flex-start', marginTop: 0 }}>
                    <FreshnessPill date={src.lastReviewed} referenceDate={referenceDate} />
                    <span className="plsn-pill">{src.jurisdiction}</span>
                  </div>
                  <h3>{src.title}</h3>
                  <p className="plsn-muted">
                    <strong>{src.authority}</strong>
                  </p>
                  <p className="plsn-muted">{src.notes}</p>
                  <p className="plsn-muted">
                    Last reviewed: <strong>{src.lastReviewed}</strong>
                  </p>
                  <SafeLink url={src.url} label="Visit official source" />
                </article>
              ))}
            </div>
          </section>

          <section className="plsn-panel">
            <h2>Privacy commitment: what we do not collect</h2>
            <ul className="plsn-list">
              <li>No full name, email address, phone number, or home address.</li>
              <li>No Aadhaar, PAN, voter ID, passport number, or document uploads.</li>
              <li>No library card number, membership ID, password, or OTP.</li>
              <li>No borrowing history, reading preferences, or checked-out titles.</li>
              <li>
                All configured local rules, accessibility updates, and complaint acknowledgements
                stay strictly inside your browser storage.
              </li>
            </ul>

            <hr className="plsn-divider" />

            <div className="plsn-actions">
              {!confirmReset ? (
                <button
                  type="button"
                  className="plsn-btn plsn-btn--danger"
                  onClick={() => setConfirmReset(true)}
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  Reset saved browser data
                </button>
              ) : (
                <>
                  <span className="plsn-muted">
                    Clear all saved local rules, accessibility updates, and acknowledgements?
                  </span>
                  <button
                    type="button"
                    className="plsn-btn plsn-btn--danger"
                    onClick={handleResetAllData}
                  >
                    Confirm reset
                  </button>
                  <button
                    type="button"
                    className="plsn-btn"
                    onClick={() => setConfirmReset(false)}
                  >
                    Cancel
                  </button>
                </>
              )}
            </div>
          </section>
        </section>
      )}
    </main>
  );
}
