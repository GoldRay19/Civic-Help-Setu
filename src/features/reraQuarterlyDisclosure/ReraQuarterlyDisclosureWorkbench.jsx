/**
 * @file ReraQuarterlyDisclosureWorkbench.jsx
 * @description RERA Project Quarterly Disclosure Completeness and Buyer Query Workbench (#6129).
 *
 * Distinct companion capability to `/rera-dispute-workspace`:
 * - Locates official quarterly project disclosures across separated jurisdiction layers.
 * - Compares reporting periods for stalls, regressions, date slips, and missing certificates.
 * - Validates and deduplicates public-record submissions with reviewer gating & SHA-256 audit history.
 * - Guides homebuyers through evidence-backed query preparation with privacy redaction,
 *   draft recovery, plain-language glossary, multilingual-ready UI, and printable summaries.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  FilePlus2,
  GitCompare,
  History,
  Lock,
  Printer,
  RotateCcw,
  ShieldAlert,
  WifiOff,
} from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { AsyncStateContainer } from '../../components/common/AsyncStatePanel.jsx';
import {
  BUYER_QUERY_STEPS,
  JURISDICTION_LEVELS,
  JURISDICTION_RULES,
  QUARTERLY_ARTIFACTS,
  RERA_GLOSSARY,
  SAMPLE_DISCLOSURE_RECORDS,
  UI_LABELS,
  VERIFICATION_STATUSES,
} from './catalog.js';
import {
  ALLOWED_ROLES,
  appendAuditEntry,
  applyReviewerAction,
  buildAmendmentHistory,
  buildPrintableQuerySummary,
  calculateCompleteness,
  compareReportingPeriods,
  createUserNote,
  detectDuplicateDisclosures,
  evaluateDisclosureStatus,
  getRolePermissions,
  validateDisclosureRecord,
  verifyAuditChain,
} from './disclosureEngine.js';
import {
  maskProjectRef,
  redactSensitiveText,
  scanSensitiveInput,
} from './privacy.js';
import {
  clearWorkbenchState,
  loadWorkbenchState,
  saveWorkbenchState,
} from './storage.js';
import './workbench.css';

const TABS = [
  { id: 'overview', labelKey: 'tabOverview', icon: Building2 },
  { id: 'compare', labelKey: 'tabCompare', icon: GitCompare },
  { id: 'journey', labelKey: 'tabJourney', icon: ClipboardCheck },
  { id: 'submit', labelKey: 'tabSubmit', icon: FilePlus2 },
  { id: 'audit', labelKey: 'tabAudit', icon: History },
];

const DEFAULT_AS_OF_DATE = new Date().toISOString().slice(0, 10);

function StatusBadge({ statusId }) {
  const meta = VERIFICATION_STATUSES[statusId] || VERIFICATION_STATUSES.unverified;
  return (
    <span className={`rqd-badge rqd-badge--${meta.tone}`} title={meta.description}>
      {meta.shortLabel}
    </span>
  );
}

function emptyDraftRecord(jurisdictionId = 'MAHARASHTRA') {
  const jur = JURISDICTION_RULES[jurisdictionId] || JURISDICTION_RULES.MAHARASHTRA;
  return {
    projectTitle: '',
    projectRef: '',
    promoterLabel: '',
    jurisdiction: jur.id,
    jurisdictionLevel: 'state',
    issuingAuthority: jur.authorityName,
    sourceUrl: jur.portalUrl,
    quarter: '2026-Q3',
    version: 1,
    supersedesId: '',
    publicationDate: '',
    effectiveDate: '',
    lastVerifiedAt: '',
    verificationStatus: 'unverified',
    declaredCompletionDate: '',
    physicalProgressPercent: '',
    estimatedCostInrLakhs: '',
    soldUnitsCount: '',
    totalUnitsCount: '',
    amendmentNote: '',
    artifacts: Object.fromEntries(QUARTERLY_ARTIFACTS.map((a) => [a.id, { present: false, updatedDate: null, note: '' }])),
  };
}

export default function ReraQuarterlyDisclosureWorkbench({
  initialRecords = SAMPLE_DISCLOSURE_RECORDS,
  initialStatus = 'ready',
  asOfDate = DEFAULT_AS_OF_DATE,
  initialOffline = false,
  storage = undefined,
}) {
  const loaded = useMemo(() => loadWorkbenchState(storage), [storage]);

  const [activeTab, setActiveTab] = useState('overview');
  const [language, setLanguage] = useState('en');
  const [plainLanguage, setPlainLanguage] = useState(true);
  const [role, setRole] = useState('citizen');
  const [jurisdictionId, setJurisdictionId] = useState(
    () => loaded.state?.jurisdictionId || 'MAHARASHTRA',
  );
  const [records, setRecords] = useState(() => {
    const base = Array.isArray(loaded.state?.customRecords) && loaded.state.customRecords.length > 0
      ? [...initialRecords, ...loaded.state.customRecords]
      : [...initialRecords];
    return base;
  });
  const [customRecords, setCustomRecords] = useState(() => loaded.state?.customRecords || []);
  const [auditHistory, setAuditHistory] = useState(() => loaded.state?.auditHistory || [
    ...appendAuditEntry([], {
      actorRole: 'editor',
      action: 'seed_synthetic_catalog',
      targetId: 'catalog-v1',
      summary: 'Loaded synthetic RERA quarterly disclosure fixtures for independent civic review.',
      metadata: { recordCount: initialRecords.length },
    }),
  ]);

  // Comparison selections
  const [earlierId, setEarlierId] = useState('disc-mh-demo-001-q1-v2');
  const [laterId, setLaterId] = useState('disc-mh-demo-001-q2-v1');

  // Citizen guided journey & draft recovery state
  const [checkedEvidence, setCheckedEvidence] = useState(() => loaded.state?.checkedEvidence || {});
  const [gapSummary, setGapSummary] = useState(() => loaded.state?.draft?.gapSummary || '');
  const [noteInput, setNoteInput] = useState('');
  const [userNotes, setUserNotes] = useState(() => loaded.state?.userNotes || []);
  const [draftRecovered, setDraftRecovered] = useState(Boolean(loaded.recovered && (loaded.state?.draft?.gapSummary || loaded.state?.userNotes?.length)));

  // Submit & validate form state
  const [draftRecord, setDraftRecord] = useState(() => emptyDraftRecord('MAHARASHTRA'));
  const [submitFeedback, setSubmitFeedback] = useState(null);

  // Reviewer panel state
  const [reviewerNoteText, setReviewerNoteText] = useState('');
  const [reviewerNextStatus, setReviewerNextStatus] = useState('conflicting');
  const [reviewerFeedback, setReviewerFeedback] = useState(null);
  const [selectedReviewRecordId, setSelectedReviewRecordId] = useState('disc-mh-demo-001-q2-v1');

  // Async/offline states
  const [asyncStatus, setAsyncStatus] = useState(initialStatus);
  const [retryCount, setRetryCount] = useState(0);
  const [isOffline, setIsOffline] = useState(initialOffline || (typeof navigator !== 'undefined' ? navigator.onLine === false : false));
  const [announcement, setAnnouncement] = useState('');
  const tabRefs = useRef({});

  const labels = UI_LABELS[language] || UI_LABELS.en;
  const activeJurisdiction = JURISDICTION_RULES[jurisdictionId] || JURISDICTION_RULES.MAHARASHTRA;
  const rolePerms = getRolePermissions(role);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    if (typeof window !== 'undefined') {
      window.addEventListener('online', onOnline);
      window.addEventListener('offline', onOffline);
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
      }
    };
  }, []);

  // Persist user draft locally with automatic PII redaction
  useEffect(() => {
    saveWorkbenchState(
      {
        jurisdictionId,
        checkedEvidence,
        draft: { gapSummary },
        userNotes,
        customRecords,
        auditHistory,
      },
      storage,
    );
  }, [jurisdictionId, checkedEvidence, gapSummary, userNotes, customRecords, auditHistory, storage]);

  const evaluatedRecords = useMemo(
    () => records.map((rec) => ({ record: rec, eval: evaluateDisclosureStatus(rec, asOfDate) })),
    [records, asOfDate],
  );

  const jurisdictionRecords = useMemo(
    () => evaluatedRecords.filter((item) => item.record.jurisdiction === jurisdictionId),
    [evaluatedRecords, jurisdictionId],
  );

  const flaggedQueue = useMemo(
    () => evaluatedRecords.filter((item) => item.eval.effectiveStatus !== 'verified'),
    [evaluatedRecords],
  );

  const earlierRecord = useMemo(() => records.find((r) => r.id === earlierId) || null, [records, earlierId]);
  const laterRecord = useMemo(() => records.find((r) => r.id === laterId) || null, [records, laterId]);
  const comparison = useMemo(
    () => compareReportingPeriods(earlierRecord, laterRecord, asOfDate),
    [earlierRecord, laterRecord, asOfDate],
  );

  const amendmentHistory = useMemo(
    () => buildAmendmentHistory(records, laterRecord?.projectRef || earlierRecord?.projectRef || ''),
    [records, earlierRecord, laterRecord],
  );

  const allEvidenceItems = useMemo(
    () => BUYER_QUERY_STEPS.flatMap((s) => [...s.requiredEvidence, ...s.optionalEvidence]),
    [],
  );
  const checkedEvidenceIds = useMemo(
    () => Object.keys(checkedEvidence).filter((id) => checkedEvidence[id]),
    [checkedEvidence],
  );
  const requiredEvidence = useMemo(() => allEvidenceItems.filter((e) => e.required), [allEvidenceItems]);
  const requiredCompleted = requiredEvidence.filter((e) => checkedEvidence[e.id]).length;
  const journeyProgressPct = requiredEvidence.length > 0
    ? Math.round((requiredCompleted / requiredEvidence.length) * 100)
    : 0;

  const piiInGapSummary = useMemo(() => scanSensitiveInput(gapSummary), [gapSummary]);
  const piiInNoteInput = useMemo(() => scanSensitiveInput(noteInput), [noteInput]);

  const printableSummary = useMemo(
    () => buildPrintableQuerySummary({
      jurisdictionId,
      earlierRecord,
      laterRecord,
      comparison,
      checkedEvidenceIds,
      userNotes,
      gapSummary,
      generatedAt: asOfDate,
    }),
    [jurisdictionId, earlierRecord, laterRecord, comparison, checkedEvidenceIds, userNotes, gapSummary, asOfDate],
  );

  const auditChainStatus = useMemo(() => verifyAuditChain(auditHistory), [auditHistory]);

  const validationPreview = useMemo(() => validateDisclosureRecord(draftRecord), [draftRecord]);
  const duplicatePreview = useMemo(() => detectDuplicateDisclosures(draftRecord, records), [draftRecord, records]);

  function announce(msg) {
    setAnnouncement(msg);
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIndex];
      setActiveTab(targetTab.id);
      tabRefs.current[targetTab.id]?.focus();
    }
  }

  function handleAddUserNote(event) {
    event.preventDefault();
    if (!noteInput.trim()) return;
    const note = createUserNote({
      projectRef: laterRecord?.projectRef || earlierRecord?.projectRef || '',
      quarter: laterRecord?.quarter || '',
      text: noteInput,
      authorRole: role,
    });
    setUserNotes((prev) => [...prev, note]);
    setAuditHistory((prev) => appendAuditEntry(prev, {
      actorRole: role,
      action: 'add_user_note',
      targetId: note.id,
      summary: `User-entered note added (redacted ${note.redactedCount} sensitive item(s)).`,
    }));
    setNoteInput('');
    announce(note.redactedCount > 0 ? `User note saved with ${note.redactedCount} sensitive value(s) redacted.` : 'User note saved locally.');
  }

  function handleClearDraft() {
    setCheckedEvidence({});
    setGapSummary('');
    setUserNotes([]);
    setDraftRecovered(false);
    clearWorkbenchState(storage);
    announce('Saved local draft cleared.');
  }

  function handleDownloadFile(filename, content, mimeType) {
    if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return;
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  function handlePrintSummary() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  function handleSubmitDisclosure(event) {
    event.preventDefault();
    const validation = validateDisclosureRecord(draftRecord);
    if (!validation.valid) {
      setSubmitFeedback({ type: 'error', messages: validation.errors });
      announce(`Submission blocked: ${validation.errors.length} validation error(s).`);
      return;
    }

    const dupes = detectDuplicateDisclosures(draftRecord, records);
    const exactDupe = dupes.find((d) => d.matchType === 'exact_duplicate');
    if (exactDupe) {
      setSubmitFeedback({
        type: 'error',
        messages: [`Duplicate blocked: ${exactDupe.reason}`],
      });
      announce('Duplicate disclosure entry blocked.');
      return;
    }

    const newId = `user-disc-${Date.now()}`;
    const sanitizedRecord = {
      ...draftRecord,
      id: newId,
      projectTitle: redactSensitiveText(draftRecord.projectTitle).text.trim(),
      projectRef: redactSensitiveText(draftRecord.projectRef).text.trim(),
      promoterLabel: redactSensitiveText(draftRecord.promoterLabel || 'Unspecified').text.trim(),
      amendmentNote: redactSensitiveText(draftRecord.amendmentNote || '').text.trim(),
      sourceUrl: validation.urlCheck.normalizedUrl,
      version: Number(draftRecord.version || 1),
      supersedesId: draftRecord.supersedesId || null,
      physicalProgressPercent: draftRecord.physicalProgressPercent === '' ? null : Number(draftRecord.physicalProgressPercent),
      estimatedCostInrLakhs: draftRecord.estimatedCostInrLakhs === '' ? null : Number(draftRecord.estimatedCostInrLakhs),
      soldUnitsCount: draftRecord.soldUnitsCount === '' ? null : Number(draftRecord.soldUnitsCount),
      totalUnitsCount: draftRecord.totalUnitsCount === '' ? null : Number(draftRecord.totalUnitsCount),
      sourceKind: 'user_submitted_record',
    };

    setRecords((prev) => [...prev, sanitizedRecord]);
    setCustomRecords((prev) => [...prev, sanitizedRecord]);
    setAuditHistory((prev) => appendAuditEntry(prev, {
      actorRole: role,
      action: 'add_disclosure_record',
      targetId: newId,
      summary: `Added disclosure entry ${maskProjectRef(sanitizedRecord.projectRef)} (${sanitizedRecord.quarter} v${sanitizedRecord.version})`,
      metadata: {
        jurisdiction: sanitizedRecord.jurisdiction,
        jurisdictionLevel: sanitizedRecord.jurisdictionLevel,
        duplicateWarnings: dupes.length,
      },
    }));
    setSubmitFeedback({
      type: 'success',
      messages: [
        `Record saved locally (${maskProjectRef(sanitizedRecord.projectRef)}, ${sanitizedRecord.quarter} v${sanitizedRecord.version}).`,
        ...(dupes.length > 0 ? [`Amendment note: ${dupes[0].reason}`] : []),
      ],
    });
    setDraftRecord(emptyDraftRecord(draftRecord.jurisdiction));
    announce('Disclosure record validated and added locally.');
  }

  function handleReviewerUpdate(action) {
    const target = records.find((r) => r.id === selectedReviewRecordId);
    const result = applyReviewerAction({
      role,
      action,
      record: target,
      noteText: reviewerNoteText,
      nextStatus: action === 'change_status' ? reviewerNextStatus : null,
    });
    if (!result.allowed) {
      setReviewerFeedback({ type: 'error', message: result.reason });
      announce(result.reason);
      return;
    }
    setRecords((prev) => prev.map((r) => (r.id === target.id ? result.updatedRecord : r)));
    setAuditHistory((prev) => appendAuditEntry(prev, {
      actorRole: role,
      action,
      targetId: target.id,
      summary: result.summary,
    }));
    setReviewerNoteText('');
    setReviewerFeedback({ type: 'success', message: result.summary });
    announce(result.summary);
  }

  function handleRetryLoad() {
    setRetryCount((c) => c + 1);
    setAsyncStatus('ready');
    announce('Reloaded local disclosure workbench.');
  }

  return (
    <main className="rqd-shell" aria-labelledby="rqd-page-title">
      <div className="rqd-sr-only" role="status" aria-live="polite">{announcement}</div>

      <StandardPageHeader
        eyebrow={labels.eyebrow}
        eyebrowIcon={<Building2 size={15} />}
        title={labels.pageTitle}
        subtitle={labels.subtitle}
        badgeText="Independent Guide • Synthetic Demo Fixtures"
        badgeType="warning"
        align="left"
        maxWidth="900px"
        style={{ marginBottom: '1.25rem' }}
      />
      <span id="rqd-page-title" className="rqd-sr-only">{labels.pageTitle}</span>

      {/* Non-official / civic-independence disclaimer */}
      <section className="rqd-banner rqd-banner--warning" role="note" aria-label="Independent civic-information notice">
        <ShieldAlert size={20} aria-hidden="true" />
        <div>
          <strong>Not a Government Authority or Official Case Status</strong>
          <span>{labels.nonOfficialBanner}</span>
          {' '}
          <Link className="rqd-link rqd-no-print" to="/rera-dispute-workspace">
            Need Section 18 delay interest or Form M/N drafting? Open RERA Dispute Workspace.
          </Link>
        </div>
      </section>

      {isOffline && (
        <section className="rqd-banner rqd-banner--info" role="status" aria-live="polite">
          <WifiOff size={20} aria-hidden="true" />
          <div>
            <strong>Offline mode active</strong>
            <span>You can keep reviewing cached fixtures, comparing quarters, and drafting notes. Changes stay on this device.</span>
          </div>
        </section>
      )}

      {draftRecovered && (
        <section className="rqd-banner rqd-banner--success rqd-no-print" role="status">
          <CheckCircle2 size={20} aria-hidden="true" />
          <div>
            <strong>Previous draft recovered from this browser</strong>
            <span>Saved user notes and checklist items are restored locally (redacted for safety).</span>
          </div>
        </section>
      )}

      {/* Privacy reminder */}
      <section className="rqd-banner rqd-banner--info rqd-no-print" aria-label="Privacy reminder">
        <Lock size={18} aria-hidden="true" />
        <div>
          <strong>Minimal Personal Data</strong>
          <span>{labels.privacyReminder}</span>
        </div>
      </section>

      {/* Top Controls */}
      <div className="rqd-toolbar rqd-no-print" role="region" aria-label="Workbench preferences">
        <div className="rqd-toolbar-group">
          <label htmlFor="rqd-jurisdiction-select">State Jurisdiction:</label>
          <select
            id="rqd-jurisdiction-select"
            className="rqd-select"
            style={{ width: 'auto' }}
            value={jurisdictionId}
            onChange={(e) => {
              const nextJur = e.target.value;
              setJurisdictionId(nextJur);
              setDraftRecord((prev) => ({
                ...prev,
                jurisdiction: nextJur,
                issuingAuthority: JURISDICTION_RULES[nextJur]?.authorityName || prev.issuingAuthority,
                sourceUrl: JURISDICTION_RULES[nextJur]?.portalUrl || prev.sourceUrl,
              }));
            }}
          >
            {Object.values(JURISDICTION_RULES).map((jur) => (
              <option key={jur.id} value={jur.id}>{jur.stateName}</option>
            ))}
          </select>

          <label htmlFor="rqd-lang-select">Language:</label>
          <select
            id="rqd-lang-select"
            className="rqd-select"
            style={{ width: 'auto' }}
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी (Preview)</option>
          </select>
        </div>

        <div className="rqd-toolbar-group">
          <button
            type="button"
            className="rqd-btn"
            aria-pressed={plainLanguage}
            onClick={() => setPlainLanguage((p) => !p)}
          >
            <BookOpen size={15} aria-hidden="true" />
            {plainLanguage ? 'Plain Language: ON' : 'Plain Language: OFF'}
          </button>

          <label htmlFor="rqd-role-select">Role View:</label>
          <select
            id="rqd-role-select"
            className="rqd-select"
            style={{ width: 'auto' }}
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setReviewerFeedback(null);
            }}
          >
            {Object.values(ALLOWED_ROLES).map((r) => (
              <option key={r.id} value={r.id}>{r.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Keyboard-accessible Tablist */}
      <div
        role="tablist"
        aria-label="RERA Quarterly Disclosure Workbench Sections"
        className="rqd-tablist rqd-no-print"
      >
        {TABS.map((tab, idx) => {
          const Icon = tab.icon;
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => { tabRefs.current[tab.id] = el; }}
              id={`rqd-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`rqd-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              className="rqd-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              <Icon size={16} aria-hidden="true" />
              {labels[tab.labelKey]}
            </button>
          );
        })}
      </div>

      <AsyncStateContainer
        status={asyncStatus}
        loadingProps={{ title: 'Loading disclosure workbench', message: 'Preparing quarterly records and jurisdiction rules...' }}
        emptyProps={{
          title: 'No disclosure records available',
          message: 'Add a quarterly disclosure record or reset filters to inspect sample fixtures.',
          actionLabel: 'Add Record',
          onAction: () => setActiveTab('submit'),
        }}
        errorProps={{
          title: 'Unable to load disclosure feed',
          message: 'Offline or unavailable source feed. Retry to continue with local cached data.',
          onRetry: handleRetryLoad,
          retryCount,
        }}
      >
        {/* TAB 1: LOCATE & JURISDICTION RULES */}
        {activeTab === 'overview' && (
          <section id="rqd-panel-overview" role="tabpanel" aria-labelledby="rqd-tab-overview">
            <div className="rqd-card">
              <h2>Official Authority Portal — {activeJurisdiction.stateName}</h2>
              <div className="rqd-meta-row">
                <StatusBadge statusId={activeJurisdiction.verificationStatus} />
                <span className="rqd-muted">Last verified: {activeJurisdiction.lastVerifiedAt}</span>
                <span className="rqd-muted">Rule citation: {activeJurisdiction.rulesCitation}</span>
              </div>
              <p>
                Verify live registrations, quarterly progress uploads, and official notices directly on{' '}
                <a className="rqd-link" href={activeJurisdiction.portalUrl} target="_blank" rel="noopener noreferrer">
                  {activeJurisdiction.authorityName} <ExternalLink size={14} aria-hidden="true" />
                </a>.
              </p>
            </div>

            {/* Strictly separated jurisdiction layers */}
            <div className="rqd-card">
              <h2>Rules Separated by Jurisdiction Level</h2>
              <p className="rqd-muted">
                National law, state RERA rules, district revenue recovery, municipal plan approvals, and agency NOCs are kept strictly separate so buyers know which authority owns each record.
              </p>
              {activeJurisdiction.layers.map((layer) => {
                const levelMeta = JURISDICTION_LEVELS.find((l) => l.id === layer.level);
                return (
                  <article key={`${layer.level}-${layer.ruleTitle}`} className={`rqd-layer-card rqd-layer-card--${layer.level}`}>
                    <div className="rqd-meta-row" style={{ marginTop: 0 }}>
                      <strong>{levelMeta?.label || layer.level}</strong>
                      <StatusBadge statusId={layer.verificationStatus} />
                      <span className="rqd-muted">Authority: {layer.authority}</span>
                    </div>
                    <h3 style={{ fontSize: '1rem' }}>{layer.ruleTitle}</h3>
                    <p style={{ margin: '0.25rem 0' }}>{layer.summary}</p>
                    <p className="rqd-muted" style={{ margin: 0 }}>
                      Published: {layer.publicationDate} • Effective: {layer.effectiveDate} • Verified: {layer.lastVerifiedAt} •{' '}
                      <a className="rqd-link" href={layer.sourceUrl} target="_blank" rel="noopener noreferrer">Official source</a>
                    </p>
                  </article>
                );
              })}
            </div>

            {/* Project disclosure cards for selected state */}
            <div className="rqd-card">
              <h2>Quarterly Disclosures in {activeJurisdiction.stateName} (Synthetic Fixtures)</h2>
              {jurisdictionRecords.length === 0 ? (
                <p className="rqd-muted">
                  No quarterly records loaded for {activeJurisdiction.stateName} yet. Use the Add &amp; Validate Record tab or switch state jurisdiction.
                </p>
              ) : (
                <div className="rqd-grid">
                  {jurisdictionRecords.map(({ record, eval: status }) => (
                    <article key={record.id} className="rqd-card" style={{ marginBottom: 0 }}>
                      <div className="rqd-meta-row" style={{ marginTop: 0 }}>
                        <StatusBadge statusId={status.effectiveStatus} />
                        <span className="rqd-badge rqd-badge--neutral">{record.quarter} • v{record.version}</span>
                      </div>
                      <h3 style={{ fontSize: '1rem' }}>{record.projectTitle}</h3>
                      <p className="rqd-muted" style={{ margin: '0.2rem 0' }}>
                        Ref (masked): {maskProjectRef(record.projectRef)} • {record.issuingAuthority}
                      </p>
                      <p className="rqd-muted" style={{ margin: '0.2rem 0' }}>
                        Published: {record.publicationDate} • Verified: {record.lastVerifiedAt || 'missing'}
                        {status.isStale ? ' (stale > 90 days)' : ''}
                      </p>
                      <div className="rqd-progress" aria-label={`Required disclosure completeness ${status.completeness.percent}%`}>
                        <div className="rqd-progress__bar" style={{ width: `${status.completeness.percent}%` }} />
                      </div>
                      <p style={{ fontSize: '0.85rem', margin: '0.25rem 0 0.5rem' }}>
                        Required items: {status.completeness.requiredPresentCount}/{status.completeness.requiredTotal} ({status.completeness.percent}%)
                        {status.completeness.missingRequired.length > 0 && ` • Missing: ${status.completeness.missingRequired.map((m) => (plainLanguage ? m.plainLabel : m.label)).join('; ')}`}
                      </p>
                      <p className="rqd-muted" style={{ margin: '0 0 0.5rem' }}>{record.amendmentNote}</p>
                      <a className="rqd-link" href={record.sourceUrl} target="_blank" rel="noopener noreferrer">
                        Open official source URL
                      </a>
                    </article>
                  ))}
                </div>
              )}
            </div>

            {/* Glossary */}
            <div className="rqd-card">
              <h2>Plain-Language Glossary of Official Terms</h2>
              <dl>
                {RERA_GLOSSARY.map((item) => (
                  <div key={item.term} style={{ marginBottom: '0.65rem' }}>
                    <dt><strong>{item.term}</strong></dt>
                    <dd style={{ marginLeft: '1rem' }}>
                      {item.plainMeaning} <span className="rqd-muted">({item.authorityNote})</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        )}

        {/* TAB 2: COMPARE REPORTING PERIODS */}
        {activeTab === 'compare' && (
          <section id="rqd-panel-compare" role="tabpanel" aria-labelledby="rqd-tab-compare">
            <div className="rqd-card">
              <h2>Compare Two Quarterly Reporting Periods</h2>
              <div className="rqd-grid">
                <div className="rqd-field">
                  <label htmlFor="rqd-period-a">Earlier Period (Baseline)</label>
                  <select id="rqd-period-a" className="rqd-select" value={earlierId} onChange={(e) => setEarlierId(e.target.value)}>
                    {records.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.jurisdiction} • {r.quarter} v{r.version} — {r.projectTitle} ({r.verificationStatus})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="rqd-field">
                  <label htmlFor="rqd-period-b">Later Period (Compare To)</label>
                  <select id="rqd-period-b" className="rqd-select" value={laterId} onChange={(e) => setLaterId(e.target.value)}>
                    {records.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.jurisdiction} • {r.quarter} v{r.version} — {r.projectTitle} ({r.verificationStatus})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {comparison.warnings.length > 0 && (
                <div className="rqd-banner rqd-banner--warning" role="alert">
                  <AlertTriangle size={18} aria-hidden="true" />
                  <div>
                    <strong>Comparison warnings</strong>
                    <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.2rem' }}>
                      {comparison.warnings.map((w) => <li key={w}>{w}</li>)}
                    </ul>
                  </div>
                </div>
              )}

              {comparison.comparable && (
                <>
                  <div className="rqd-grid" style={{ marginBottom: '1rem' }}>
                    <div className="rqd-card" style={{ marginBottom: 0 }}>
                      <div className="rqd-muted">Completeness Change</div>
                      <strong style={{ fontSize: '1.4rem' }}>
                        {comparison.completenessDelta >= 0 ? '+' : ''}{comparison.completenessDelta}%
                      </strong>
                    </div>
                    <div className="rqd-card" style={{ marginBottom: 0 }}>
                      <div className="rqd-muted">Reported Progress Change</div>
                      <strong style={{ fontSize: '1.4rem' }}>
                        {comparison.progressDelta === null ? 'Unavailable' : `${comparison.progressDelta >= 0 ? '+' : ''}${comparison.progressDelta} pp`}
                      </strong>
                    </div>
                    <div className="rqd-card" style={{ marginBottom: 0 }}>
                      <div className="rqd-muted">Completion Date Shift</div>
                      <strong style={{ fontSize: '1.4rem' }}>
                        {comparison.dateSlipDays === null ? 'Unavailable' : `${comparison.dateSlipDays >= 0 ? '+' : ''}${comparison.dateSlipDays} days`}
                      </strong>
                    </div>
                  </div>

                  {comparison.findings.length > 0 && (
                    <div className="rqd-banner rqd-banner--danger" role="status">
                      <AlertTriangle size={18} aria-hidden="true" />
                      <div>
                        <strong>Flagged Differences ({comparison.findings.length})</strong>
                        <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.2rem' }}>
                          {comparison.findings.map((f) => (
                            <li key={`${f.field}-${f.label}`}>
                              <strong>[{f.severity.toUpperCase()}] {f.label}:</strong> {f.detail}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  <div className="rqd-table-wrap">
                    <table className="rqd-table">
                      <thead>
                        <tr>
                          <th>Disclosure Artifact</th>
                          <th>Type</th>
                          <th>{comparison.earlierQuarter}</th>
                          <th>{comparison.laterQuarter}</th>
                          <th>Change</th>
                        </tr>
                      </thead>
                      <tbody>
                        {comparison.artifactDiffs.map((row) => (
                          <tr key={row.id}>
                            <td>{plainLanguage ? row.plainLabel : row.label}</td>
                            <td>{row.required ? 'Required' : 'Optional'}</td>
                            <td>{row.earlierPresent ? 'Present' : 'Missing'}</td>
                            <td>{row.laterPresent ? 'Present' : 'Missing'}</td>
                            <td>
                              {row.change === 'newly_missing' && <span className="rqd-badge rqd-badge--danger">Newly Missing</span>}
                              {row.change === 'newly_added' && <span className="rqd-badge rqd-badge--success">Newly Added</span>}
                              {row.change === 'still_missing' && <span className="rqd-badge rqd-badge--warning">Still Missing</span>}
                              {row.change === 'unchanged' && <span className="rqd-badge rqd-badge--neutral">Unchanged</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            <div className="rqd-card">
              <h3>Source Versions &amp; Amendment History</h3>
              <div className="rqd-table-wrap">
                <table className="rqd-table">
                  <thead>
                    <tr>
                      <th>Quarter</th>
                      <th>Version</th>
                      <th>Status</th>
                      <th>Published</th>
                      <th>Supersedes</th>
                      <th>Amendment Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {amendmentHistory.map((item) => (
                      <tr key={item.id}>
                        <td>{item.quarter}</td>
                        <td>v{item.version}</td>
                        <td><StatusBadge statusId={item.verificationStatus} /></td>
                        <td>{item.publicationDate || 'N/A'}</td>
                        <td>{item.supersedesId || 'Original'}</td>
                        <td>{item.amendmentNote || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* TAB 3: GUIDED BUYER QUERY JOURNEY */}
        {activeTab === 'journey' && (
          <section id="rqd-panel-journey" role="tabpanel" aria-labelledby="rqd-tab-journey">
            <div className="rqd-card">
              <h2>Guided Buyer Query Preparation</h2>
              <p className="rqd-muted">
                Required checklist progress: {requiredCompleted}/{requiredEvidence.length} ({journeyProgressPct}%)
              </p>
              <div className="rqd-progress" role="progressbar" aria-valuenow={journeyProgressPct} aria-valuemin={0} aria-valuemax={100}>
                <div className="rqd-progress__bar" style={{ width: `${journeyProgressPct}%` }} />
              </div>

              {BUYER_QUERY_STEPS.map((step) => (
                <div key={step.id} className="rqd-card" style={{ marginTop: '0.85rem', marginBottom: 0 }}>
                  <h3 style={{ fontSize: '1.02rem' }}>
                    Step {step.stepNumber}: {plainLanguage ? step.plainTitle : step.title}
                  </h3>
                  <p className="rqd-muted">{step.description}</p>
                  {[...step.requiredEvidence, ...step.optionalEvidence].map((ev) => (
                    <label key={ev.id} className="rqd-checklist-item">
                      <input
                        type="checkbox"
                        checked={Boolean(checkedEvidence[ev.id])}
                        onChange={(e) => setCheckedEvidence((prev) => ({ ...prev, [ev.id]: e.target.checked }))}
                      />
                      <span>
                        <strong>{ev.required ? '[Required]' : '[Optional]'}</strong> {ev.label}
                      </span>
                    </label>
                  ))}
                </div>
              ))}
            </div>

            <div className="rqd-card">
              <div className="rqd-meta-row" style={{ marginTop: 0 }}>
                <h2 style={{ margin: 0 }}>User-Entered Notes &amp; Gap Summary</h2>
                <span className="rqd-badge rqd-badge--user">User-Entered — NOT Official Status</span>
              </div>

              <div className="rqd-field">
                <label htmlFor="rqd-gap-summary">Brief summary of missing or conflicting disclosures (auto-saved on this device)</label>
                <textarea
                  id="rqd-gap-summary"
                  className="rqd-textarea"
                  value={gapSummary}
                  onChange={(e) => setGapSummary(e.target.value)}
                  placeholder="Example: Form 3 CA certificate missing for 2026-Q2 and completion date shifted +6 months."
                />
                {piiInGapSummary.blocked && (
                  <p role="alert" style={{ color: '#fbbf24', margin: '0.25rem 0 0' }}>
                    Sensitive data detected ({piiInGapSummary.categories.join(', ')}). It is automatically redacted in saved drafts and exports.
                  </p>
                )}
              </div>

              <form onSubmit={handleAddUserNote} className="rqd-no-print">
                <div className="rqd-field">
                  <label htmlFor="rqd-note-input">Add dated chronology note (user-entered only)</label>
                  <input
                    id="rqd-note-input"
                    className="rqd-input"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Example: Checked official portal on 2026-10-15; PDF link for Form 3 showed 404."
                  />
                  {piiInNoteInput.blocked && (
                    <span style={{ color: '#fbbf24', fontSize: '0.82rem' }}>
                      Sensitive data ({piiInNoteInput.categories.join(', ')}) will be redacted when added.
                    </span>
                  )}
                </div>
                <div className="rqd-toolbar-group">
                  <button type="submit" className="rqd-btn rqd-btn--primary">Add User Note</button>
                  <button type="button" className="rqd-btn rqd-btn--danger" onClick={handleClearDraft}>
                    <RotateCcw size={14} aria-hidden="true" /> Clear Local Draft
                  </button>
                </div>
              </form>

              {userNotes.length > 0 && (
                <ul style={{ marginTop: '0.85rem', paddingLeft: '1.25rem' }}>
                  {userNotes.map((n) => (
                    <li key={n.id}>
                      <span className="rqd-badge rqd-badge--user">User-Entered</span>{' '}
                      <strong>[{n.quarter || 'General'}]</strong> {n.text}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rqd-card">
              <div className="rqd-toolbar-group" style={{ justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <h2 style={{ margin: 0 }}>Printable Buyer Query Summary</h2>
                <div className="rqd-toolbar-group rqd-no-print">
                  <button type="button" className="rqd-btn rqd-btn--primary" onClick={handlePrintSummary}>
                    <Printer size={15} aria-hidden="true" /> Print Summary
                  </button>
                  <button
                    type="button"
                    className="rqd-btn"
                    onClick={() => handleDownloadFile('rera-buyer-query-summary.txt', printableSummary, 'text/plain;charset=utf-8')}
                  >
                    <Download size={15} aria-hidden="true" /> Download TXT
                  </button>
                  <button
                    type="button"
                    className="rqd-btn"
                    onClick={() => handleDownloadFile(
                      'rera-buyer-query-summary.json',
                      JSON.stringify({
                        generatedAt: asOfDate,
                        officialStatus: false,
                        jurisdiction: jurisdictionId,
                        projectRefMasked: maskProjectRef(laterRecord?.projectRef || earlierRecord?.projectRef || ''),
                        comparison,
                        userNotes,
                      }, null, 2),
                      'application/json',
                    )}
                  >
                    <Download size={15} aria-hidden="true" /> Download JSON
                  </button>
                </div>
              </div>
              <pre className="rqd-summary-pre">{printableSummary}</pre>
            </div>
          </section>
        )}

        {/* TAB 4: SUBMIT & VALIDATE RECORD */}
        {activeTab === 'submit' && (
          <section id="rqd-panel-submit" role="tabpanel" aria-labelledby="rqd-tab-submit">
            <div className="rqd-card">
              <h2>Add &amp; Validate a Quarterly Disclosure Entry</h2>
              <p className="rqd-muted">
                Every entry requires issuing authority, jurisdiction level, HTTPS official source URL, publication date, and quarter (YYYY-Q#). Duplicates are flagged before saving.
              </p>

              {submitFeedback && (
                <div className={`rqd-banner rqd-banner--${submitFeedback.type === 'error' ? 'danger' : 'success'}`} role={submitFeedback.type === 'error' ? 'alert' : 'status'}>
                  <div>
                    <strong>{submitFeedback.type === 'error' ? 'Validation blocked submission' : 'Record added locally'}</strong>
                    <ul style={{ margin: '0.2rem 0 0', paddingLeft: '1.2rem' }}>
                      {submitFeedback.messages.map((m) => <li key={m}>{m}</li>)}
                    </ul>
                  </div>
                </div>
              )}

              {duplicatePreview.length > 0 && (
                <div className="rqd-banner rqd-banner--warning" role="status">
                  <AlertTriangle size={18} aria-hidden="true" />
                  <div>
                    <strong>Potential duplicate / amendment detected</strong>
                    <ul style={{ margin: '0.2rem 0 0', paddingLeft: '1.2rem' }}>
                      {duplicatePreview.map((d) => <li key={`${d.existingId}-${d.matchType}`}>{d.reason}</li>)}
                    </ul>
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmitDisclosure} noValidate>
                <div className="rqd-grid">
                  <div className="rqd-field">
                    <label htmlFor="rqd-form-title">Project Title *</label>
                    <input
                      id="rqd-form-title"
                      className="rqd-input"
                      value={draftRecord.projectTitle}
                      onChange={(e) => setDraftRecord((p) => ({ ...p, projectTitle: e.target.value }))}
                      placeholder="SYNTHETIC Example Heights"
                    />
                  </div>
                  <div className="rqd-field">
                    <label htmlFor="rqd-form-ref">Project Registration Reference *</label>
                    <input
                      id="rqd-form-ref"
                      className="rqd-input"
                      value={draftRecord.projectRef}
                      onChange={(e) => setDraftRecord((p) => ({ ...p, projectRef: e.target.value }))}
                      placeholder="P51800099901"
                    />
                  </div>
                  <div className="rqd-field">
                    <label htmlFor="rqd-form-level">Jurisdiction Level *</label>
                    <select
                      id="rqd-form-level"
                      className="rqd-select"
                      value={draftRecord.jurisdictionLevel}
                      onChange={(e) => setDraftRecord((p) => ({ ...p, jurisdictionLevel: e.target.value }))}
                    >
                      {JURISDICTION_LEVELS.map((l) => (
                        <option key={l.id} value={l.id}>{l.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="rqd-field">
                    <label htmlFor="rqd-form-authority">Issuing Authority *</label>
                    <input
                      id="rqd-form-authority"
                      className="rqd-input"
                      value={draftRecord.issuingAuthority}
                      onChange={(e) => setDraftRecord((p) => ({ ...p, issuingAuthority: e.target.value }))}
                    />
                  </div>
                  <div className="rqd-field">
                    <label htmlFor="rqd-form-url">Official Source URL (HTTPS .gov.in / .nic.in) *</label>
                    <input
                      id="rqd-form-url"
                      className="rqd-input"
                      value={draftRecord.sourceUrl}
                      onChange={(e) => setDraftRecord((p) => ({ ...p, sourceUrl: e.target.value }))}
                    />
                  </div>
                  <div className="rqd-field">
                    <label htmlFor="rqd-form-quarter">Quarter (YYYY-Q#) *</label>
                    <input
                      id="rqd-form-quarter"
                      className="rqd-input"
                      value={draftRecord.quarter}
                      onChange={(e) => setDraftRecord((p) => ({ ...p, quarter: e.target.value }))}
                      placeholder="2026-Q3"
                    />
                  </div>
                  <div className="rqd-field">
                    <label htmlFor="rqd-form-version">Version Number</label>
                    <input
                      id="rqd-form-version"
                      type="number"
                      min="1"
                      className="rqd-input"
                      value={draftRecord.version}
                      onChange={(e) => setDraftRecord((p) => ({ ...p, version: e.target.value }))}
                    />
                  </div>
                  <div className="rqd-field">
                    <label htmlFor="rqd-form-pubdate">Publication Date *</label>
                    <input
                      id="rqd-form-pubdate"
                      type="date"
                      className="rqd-input"
                      value={draftRecord.publicationDate}
                      onChange={(e) => setDraftRecord((p) => ({ ...p, publicationDate: e.target.value }))}
                    />
                  </div>
                  <div className="rqd-field">
                    <label htmlFor="rqd-form-verdate">Last Verified Date</label>
                    <input
                      id="rqd-form-verdate"
                      type="date"
                      className="rqd-input"
                      value={draftRecord.lastVerifiedAt}
                      onChange={(e) => setDraftRecord((p) => ({ ...p, lastVerifiedAt: e.target.value }))}
                    />
                  </div>
                  <div className="rqd-field">
                    <label htmlFor="rqd-form-progress">Physical Progress % (0–100)</label>
                    <input
                      id="rqd-form-progress"
                      type="number"
                      min="0"
                      max="100"
                      className="rqd-input"
                      value={draftRecord.physicalProgressPercent}
                      onChange={(e) => setDraftRecord((p) => ({ ...p, physicalProgressPercent: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="rqd-field">
                  <label htmlFor="rqd-form-note">Amendment / Review Note</label>
                  <textarea
                    id="rqd-form-note"
                    className="rqd-textarea"
                    value={draftRecord.amendmentNote}
                    onChange={(e) => setDraftRecord((p) => ({ ...p, amendmentNote: e.target.value }))}
                  />
                </div>

                {validationPreview.warnings.length > 0 && (
                  <p className="rqd-muted" style={{ color: '#fbbf24' }}>
                    Warnings: {validationPreview.warnings.join(' ')}
                  </p>
                )}

                <button type="submit" className="rqd-btn rqd-btn--primary">
                  Validate &amp; Add Locally
                </button>
              </form>
            </div>
          </section>
        )}

        {/* TAB 5: REVIEW QUEUE, PERMISSIONS & AUDIT HISTORY */}
        {activeTab === 'audit' && (
          <section id="rqd-panel-audit" role="tabpanel" aria-labelledby="rqd-tab-audit">
            <div className="rqd-card">
              <h2>Flagged Records Queue ({flaggedQueue.length})</h2>
              <p className="rqd-muted">
                Superseded, conflicting, incomplete, unavailable, unverified, and stale (&gt;90 days) entries are surfaced here for manual review.
              </p>
              <div className="rqd-table-wrap">
                <table className="rqd-table">
                  <thead>
                    <tr>
                      <th>Project</th>
                      <th>Quarter / Version</th>
                      <th>Status</th>
                      <th>Flags</th>
                      <th>Completeness</th>
                    </tr>
                  </thead>
                  <tbody>
                    {flaggedQueue.map(({ record, eval: status }) => (
                      <tr key={record.id}>
                        <td>{record.projectTitle}</td>
                        <td>{record.quarter} v{record.version}</td>
                        <td><StatusBadge statusId={status.effectiveStatus} /></td>
                        <td>{status.flags.join(', ')}</td>
                        <td>{calculateCompleteness(record).percent}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rqd-card">
              <h2>Reviewer Controls (Role-Gated)</h2>
              <p className="rqd-muted">
                Current role: <strong>{rolePerms.label}</strong>.{' '}
                {rolePerms.canChangeVerificationStatus
                  ? 'You can append reviewer annotations and update verification flags (logged in the audit chain).'
                  : 'Read-only for verification status. Switch to Authorized Reviewer or Registry Editor to test reviewer controls.'}
              </p>

              {reviewerFeedback && (
                <div className={`rqd-banner rqd-banner--${reviewerFeedback.type === 'error' ? 'danger' : 'success'}`} role={reviewerFeedback.type === 'error' ? 'alert' : 'status'}>
                  <span>{reviewerFeedback.message}</span>
                </div>
              )}

              <div className="rqd-grid">
                <div className="rqd-field">
                  <label htmlFor="rqd-review-record">Target Record</label>
                  <select
                    id="rqd-review-record"
                    className="rqd-select"
                    value={selectedReviewRecordId}
                    onChange={(e) => setSelectedReviewRecordId(e.target.value)}
                  >
                    {records.map((r) => (
                      <option key={r.id} value={r.id}>{r.quarter} v{r.version} — {r.projectTitle}</option>
                    ))}
                  </select>
                </div>
                <div className="rqd-field">
                  <label htmlFor="rqd-review-status">New Verification Status</label>
                  <select
                    id="rqd-review-status"
                    className="rqd-select"
                    value={reviewerNextStatus}
                    onChange={(e) => setReviewerNextStatus(e.target.value)}
                  >
                    {Object.values(VERIFICATION_STATUSES).map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="rqd-field">
                <label htmlFor="rqd-review-note">Reviewer Note</label>
                <input
                  id="rqd-review-note"
                  className="rqd-input"
                  value={reviewerNoteText}
                  onChange={(e) => setReviewerNoteText(e.target.value)}
                  placeholder="Cite the official amendment date or reason for flagging."
                />
              </div>
              <div className="rqd-toolbar-group">
                <button type="button" className="rqd-btn" onClick={() => handleReviewerUpdate('add_reviewer_note')}>
                  Add Reviewer Note
                </button>
                <button type="button" className="rqd-btn rqd-btn--primary" onClick={() => handleReviewerUpdate('change_status')}>
                  Update Verification Status
                </button>
              </div>
            </div>

            <div className="rqd-card">
              <div className="rqd-meta-row" style={{ marginTop: 0 }}>
                <h2 style={{ margin: 0 }}>Auditable Change History</h2>
                <span className={`rqd-badge ${auditChainStatus.valid ? 'rqd-badge--success' : 'rqd-badge--danger'}`}>
                  {auditChainStatus.valid ? 'SHA-256 Chain Intact' : `Chain Broken @ #${auditChainStatus.brokenAtIndex}`}
                </span>
              </div>
              <div className="rqd-table-wrap">
                <table className="rqd-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Role</th>
                      <th>Action</th>
                      <th>Target</th>
                      <th>Summary</th>
                      <th>Hash</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditHistory.map((entry) => (
                      <tr key={entry.entryHash}>
                        <td>{entry.index}</td>
                        <td>{entry.actorRole}</td>
                        <td>{entry.action}</td>
                        <td>{entry.targetId}</td>
                        <td>{entry.summary}</td>
                        <td><code>{entry.entryHash.slice(0, 12)}…</code></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </AsyncStateContainer>
    </main>
  );
}
