import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { DATASET_META, HOSTEL_RECORDS } from './dataset.js';
import {
  CLARIFICATION_SCENARIOS,
  assessAcademicYearRollover,
  buildClarificationChecklist,
  buildEligibilityRuleDiff,
  buildMeritListRevisionDiff,
  compareSeatCategoriesAndWaitlist,
  computeExplorerMetrics,
  filterHostelRecords,
  getHostelTypeLabel,
} from './explorerEngine.js';
import {
  HOSTEL_TYPES,
  LIVE_VACANCY_META,
  MILESTONE_STAGES,
  ROLLOVER_STATUS_META,
  WAITLIST_DISCLOSURE_STATUSES,
  WAITLIST_STATUS_META,
} from './models.js';
import {
  SENSITIVE_ELIGIBILITY_DOCUMENTS,
  exportComparisonCsv,
  redactSensitiveText,
} from './privacy.js';
import {
  STORAGE_KEY,
  clearLocalState,
  createEmptyLocalState,
  loadLocalState,
  saveLocalState,
} from './storage.js';
import './explorer.css';

const TABS = [
  { id: 'directory', label: 'Directory & Rules' },
  { id: 'compare', label: 'Seats, Waitlist & Revisions' },
  { id: 'milestones', label: 'Private Milestones' },
  { id: 'clarify', label: 'Clarification & Appeals' },
  { id: 'privacy', label: 'Privacy & Low-Bandwidth' },
];

function detectInitialBandwidthPreference(savedState) {
  if (typeof savedState?.lowBandwidthMode === 'boolean' && savedState.updatedAt) {
    return savedState.lowBandwidthMode;
  }
  if (typeof navigator !== 'undefined' && navigator?.connection?.saveData) {
    return true;
  }
  return false;
}

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function WaitlistBadge({ status }) {
  const meta = WAITLIST_STATUS_META[status] || WAITLIST_STATUS_META.unavailable;
  return (
    <span className={`hae-badge hae-badge--wl-${meta.id}`} title={meta.description}>
      {meta.label}
    </span>
  );
}

function RolloverBadge({ status }) {
  const meta = ROLLOVER_STATUS_META[status] || ROLLOVER_STATUS_META.active_cycle;
  return (
    <span className={`hae-badge hae-badge--ro-${meta.id}`} title={meta.description}>
      {meta.label}
    </span>
  );
}

function FreshnessBadge({ freshness }) {
  if (!freshness) return null;
  return (
    <span className={`hae-badge hae-badge--fresh-${freshness.status}`}>
      {freshness.label}
    </span>
  );
}

export default function HostelAllocationExplorer() {
  const [localState, setLocalState] = useState(() => loadLocalState());
  const [lowBandwidthMode, setLowBandwidthMode] = useState(() =>
    detectInitialBandwidthPreference(loadLocalState())
  );
  const [activeTab, setActiveTab] = useState('directory');
  const [statusMessage, setStatusMessage] = useState('');
  const tabRefs = useRef({});

  // Directory & Comparison filters
  const [query, setQuery] = useState('');
  const [hostelTypeFilter, setHostelTypeFilter] = useState('all');
  const [academicYearFilter, setAcademicYearFilter] = useState('all');
  const [waitlistFilter, setWaitlistFilter] = useState('all');
  const [rolloverFilter, setRolloverFilter] = useState('all');
  const [onlyRuleChanges, setOnlyRuleChanges] = useState(false);

  // Selected hostel for focused revision diff, clarification & appeal route
  const [selectedHostelId, setSelectedHostelId] = useState(HOSTEL_RECORDS[0].id);

  // Private Milestone form state
  const [msHostelId, setMsHostelId] = useState(HOSTEL_RECORDS[0].id);
  const [msYear, setMsYear] = useState('2026-27');
  const [msStageId, setMsStageId] = useState(MILESTONE_STAGES[0].id);
  const [msDate, setMsDate] = useState('2026-12-26');
  const [msLabel, setMsLabel] = useState('');
  const [msDocNote, setMsDocNote] = useState('');
  const [msNote, setMsNote] = useState('');

  // Clarification checklist state
  const [clarifyScenarioId, setClarifyScenarioId] = useState('waitlist_gap');
  const [clarifyQuestion, setClarifyQuestion] = useState('');

  const persistState = (updater, announcement = '') => {
    setLocalState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      const { state: sanitizedNext } = saveLocalState(next);
      return sanitizedNext;
    });
    if (announcement) setStatusMessage(announcement);
  };

  const toggleLowBandwidth = () => {
    const nextValue = !lowBandwidthMode;
    setLowBandwidthMode(nextValue);
    persistState(
      (prev) => ({ ...prev, lowBandwidthMode: nextValue }),
      nextValue
        ? 'Low-bandwidth text-first mode enabled.'
        : 'Standard layout mode restored.'
    );
  };

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIndex];
      setActiveTab(targetTab.id);
      tabRefs.current[targetTab.id]?.focus();
    }
  };

  const filteredHostels = useMemo(
    () =>
      filterHostelRecords(
        HOSTEL_RECORDS,
        {
          query,
          hostelType: hostelTypeFilter,
          academicYear: academicYearFilter,
          waitlistStatus: waitlistFilter,
          rolloverStatus: rolloverFilter,
          onlyRuleChanges,
        },
        {
          referenceDate: DATASET_META.referenceDate,
          staleAfterDays: DATASET_META.staleAfterDays,
        }
      ),
    [
      query,
      hostelTypeFilter,
      academicYearFilter,
      waitlistFilter,
      rolloverFilter,
      onlyRuleChanges,
    ]
  );

  const selectedHostel = useMemo(
    () =>
      HOSTEL_RECORDS.find((h) => h.id === selectedHostelId) || HOSTEL_RECORDS[0],
    [selectedHostelId]
  );

  const comparison = useMemo(
    () =>
      compareSeatCategoriesAndWaitlist(HOSTEL_RECORDS, {
        hostelIds: filteredHostels.map((h) => h.id),
        referenceDate: DATASET_META.referenceDate,
        staleAfterDays: DATASET_META.staleAfterDays,
      }),
    [filteredHostels]
  );

  const metrics = useMemo(
    () =>
      computeExplorerMetrics(HOSTEL_RECORDS, {
        referenceDate: DATASET_META.referenceDate,
        staleAfterDays: DATASET_META.staleAfterDays,
      }),
    []
  );

  const rolloverAssessments = useMemo(
    () => assessAcademicYearRollover(HOSTEL_RECORDS, '2026-27'),
    []
  );

  const revisionDiffs = useMemo(
    () => HOSTEL_RECORDS.map((record) => buildMeritListRevisionDiff(record)),
    []
  );

  const ruleDiffs = useMemo(
    () => HOSTEL_RECORDS.map((record) => buildEligibilityRuleDiff(record)).filter((d) => d.hasRuleChanges),
    []
  );

  const checkedIndicesForScenario = useMemo(
    () => localState.clarificationChecklist[clarifyScenarioId] || [],
    [localState.clarificationChecklist, clarifyScenarioId]
  );

  const clarification = useMemo(
    () =>
      buildClarificationChecklist({
        record: selectedHostel,
        scenarioId: clarifyScenarioId,
        checkedStepIndices: checkedIndicesForScenario,
        userQuestionNote: clarifyQuestion,
      }),
    [selectedHostel, clarifyScenarioId, checkedIndicesForScenario, clarifyQuestion]
  );

  const handleSaveMilestone = (event) => {
    event.preventDefault();
    const { hadSensitiveData: labelPii } = redactSensitiveText(msLabel);
    const { hadSensitiveData: docPii } = redactSensitiveText(msDocNote);
    const { hadSensitiveData: notePii } = redactSensitiveText(msNote);
    const piiScrubbed = labelPii || docPii || notePii;

    const newEntry = {
      id: `ms-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      hostelId: msHostelId,
      academicYear: msYear,
      stageId: msStageId,
      recordedDate: msDate,
      customLabel: msLabel.trim() || 'My Hostel Application',
      documentReadinessNote: msDocNote.trim() || 'Documents tracked offline only',
      note: msNote.trim(),
    };

    persistState(
      (prev) => ({
        ...prev,
        milestones: [newEntry, ...(prev.milestones || [])],
      }),
      piiScrubbed
        ? 'Milestone saved locally. Sensitive identifiers (Aadhaar/phone/email/room/applicant details) were automatically redacted.'
        : 'Private application milestone saved on this device only.'
    );
    setMsLabel('');
    setMsDocNote('');
    setMsNote('');
  };

  const handleDeleteMilestone = (milestoneId) => {
    persistState(
      (prev) => ({
        ...prev,
        milestones: (prev.milestones || []).filter((item) => item.id !== milestoneId),
      }),
      'Removed milestone from local device storage.'
    );
  };

  const handleToggleChecklistStep = (stepIndex) => {
    persistState((prev) => {
      const current = new Set(prev.clarificationChecklist?.[clarifyScenarioId] || []);
      if (current.has(stepIndex)) current.delete(stepIndex);
      else current.add(stepIndex);
      return {
        ...prev,
        clarificationChecklist: {
          ...(prev.clarificationChecklist || {}),
          [clarifyScenarioId]: [...current].sort((a, b) => a - b),
        },
      };
    }, 'Updated status clarification checklist.');
  };

  const handleCopyMemo = async () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) {
      setStatusMessage('Clipboard unavailable; please use Download (.txt) or copy manually.');
      return;
    }
    try {
      await navigator.clipboard.writeText(clarification.memoText);
      setStatusMessage('Privacy-safe clarification memo copied to clipboard.');
    } catch {
      setStatusMessage('Clipboard copy failed; download the plain-text memo instead.');
    }
  };

  const handleExportCsv = () => {
    const csv = exportComparisonCsv(comparison.exportRows);
    triggerDownload('hostel-allocation-official-comparison.csv', csv, 'text/csv;charset=utf-8');
    setStatusMessage('Exported formula-safe official seat & waitlist comparison CSV.');
  };

  const handleDownloadOfflineBrief = () => {
    const lines = [
      'GOVERNMENT HOSTEL ALLOCATION, WAITLIST & APPEAL TRANSPARENCY BRIEF',
      `Reference Date: ${DATASET_META.referenceDate}`,
      'Notice: Published seat totals are NOT live vacancies. Ranks and selection are NEVER estimated.',
      '',
      ...HOSTEL_RECORDS.map((h) => {
        const liveMeta = LIVE_VACANCY_META[h.liveVacancyDisclosure?.status];
        const wlMeta = WAITLIST_STATUS_META[h.waitlistDisclosureStatus];
        return [
          `* ${h.hostelName} (${getHostelTypeLabel(h.hostelType)})`,
          `  Authority: ${h.sourceAuthority.name} | Portal: ${h.sourceAuthority.portalUrl}`,
          `  Academic Year: ${h.academicYear} | Effective: ${h.effectiveDate} | Verified: ${h.verificationTimestamp}`,
          `  Published Total Seats: ${h.publishedSeatSummary.publishedTotalSeats ?? 'Not disclosed'} | Published Allotted: ${h.publishedSeatSummary.publishedAllottedSeats ?? 'Not disclosed'}`,
          `  Live Vacancy: ${liveMeta?.label || 'Not connected'} | Waitlist: ${wlMeta?.label || 'Unavailable'}`,
          `  Appeal Route 1: ${h.appealRoutes?.[0]?.authority || 'Competent Office'} (${h.appealRoutes?.[0]?.windowDays || 'See official notice'})`,
          '',
        ].join('\n');
      }),
    ].join('\n');
    triggerDownload('hostel-transparency-low-bandwidth-brief.txt', lines, 'text/plain;charset=utf-8');
    setStatusMessage('Downloaded low-bandwidth plain-text transparency brief.');
  };

  const handleClearLocalData = () => {
    clearLocalState();
    setLocalState(createEmptyLocalState());
    setLowBandwidthMode(false);
    setStatusMessage('Cleared all device-local hostel milestones and checklist selections.');
  };

  const resetFilters = () => {
    setQuery('');
    setHostelTypeFilter('all');
    setAcademicYearFilter('all');
    setWaitlistFilter('all');
    setRolloverFilter('all');
    setOnlyRuleChanges(false);
    setStatusMessage('Reset directory filters.');
  };

  return (
    <main
      className={`hae-root${lowBandwidthMode ? ' hae-root--low-bw' : ''}`}
      aria-labelledby="hae-page-title"
    >
      <header className="hae-header">
        <div className="hae-top-row">
          <Link to="/learn" className="hae-back">
            ← All Civic Learning Tools
          </Link>
          <button
            type="button"
            className="hae-btn hae-bw-toggle"
            aria-pressed={lowBandwidthMode}
            onClick={toggleLowBandwidth}
          >
            {lowBandwidthMode ? 'Low-Bandwidth Mode: ON' : 'Low-Bandwidth Text Mode'}
          </button>
        </div>

        <p className="hae-kicker">
          Civic Transparency Explorer · Issue #5510 · Non-Advisory & Privacy-Protected
        </p>
        <h1 id="hae-page-title">
          Public Government Hostel Allocation, Waitlist Movement &amp; Appeal Transparency Explorer
        </h1>
        <p className="hae-lead">
          Inspect publicly documented eligibility criteria, application windows, required
          documents, revised merit lists, official waitlist disclosures, academic-year rollover
          alerts, and competent-office appeal routes across government hostel schemes.
        </p>

        <div className="hae-banner hae-banner--guard" role="note">
          <strong>Strict Transparency &amp; Privacy Boundaries:</strong> This explorer{' '}
          <strong>never estimates another applicant&apos;s rank or predicts selection</strong>.
          Published sanctioned seat totals are strictly distinguished from real-time live vacancies.{' '}
          {DATASET_META.notice}
        </div>

        {!lowBandwidthMode && (
          <section className="hae-kpi-grid" aria-label="Explorer summary counts">
            <div className="hae-kpi">
              <span className="hae-kpi-label">Hostel Programmes</span>
              <strong className="hae-kpi-value">{metrics.totalPrograms}</strong>
            </div>
            <div className="hae-kpi">
              <span className="hae-kpi-label">Waitlist Published</span>
              <strong className="hae-kpi-value">{metrics.publishedWaitlistCount}</strong>
            </div>
            <div className="hae-kpi">
              <span className="hae-kpi-label">Publication Gaps / Unpublished</span>
              <strong className="hae-kpi-value">{metrics.waitlistGapOrUnpublishedCount}</strong>
            </div>
            <div className="hae-kpi">
              <span className="hae-kpi-label">Revised Merit Lists</span>
              <strong className="hae-kpi-value">{metrics.revisedMeritListCount}</strong>
            </div>
            <div className="hae-kpi">
              <span className="hae-kpi-label">Changed Eligibility Rules</span>
              <strong className="hae-kpi-value">{metrics.changedEligibilityCount}</strong>
            </div>
            <div className="hae-kpi">
              <span className="hae-kpi-label">Rollover / Transition Alerts</span>
              <strong className="hae-kpi-value">{metrics.rolloverCautionCount}</strong>
            </div>
          </section>
        )}
      </header>

      <p className="hae-sr-live" role="status" aria-live="polite">
        {statusMessage ||
          `Showing ${filteredHostels.length} of ${HOSTEL_RECORDS.length} documented hostel programmes.`}
      </p>

      <div className="hae-tablist" role="tablist" aria-label="Hostel Explorer Sections">
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            className="hae-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: DIRECTORY & RULES */}
      <section
        id="panel-directory"
        role="tabpanel"
        aria-labelledby="tab-directory"
        hidden={activeTab !== 'directory'}
      >
        <div className="hae-filters" aria-label="Filter hostel notices and departments">
          <div className="hae-field">
            <label htmlFor="hae-search">Search hostel, department, state, or notice ID</label>
            <input
              id="hae-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., Maharashtra, Tribal, Sakhi Niwas, SW-MH..."
            />
          </div>
          <div className="hae-field">
            <label htmlFor="hae-type-filter">Hostel type</label>
            <select
              id="hae-type-filter"
              value={hostelTypeFilter}
              onChange={(e) => setHostelTypeFilter(e.target.value)}
            >
              <option value="all">All hostel types</option>
              {HOSTEL_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div className="hae-field">
            <label htmlFor="hae-year-filter">Academic year</label>
            <select
              id="hae-year-filter"
              value={academicYearFilter}
              onChange={(e) => setAcademicYearFilter(e.target.value)}
            >
              <option value="all">All academic years</option>
              <option value="2026-27">2026-27</option>
              <option value="2025-26">2025-26</option>
            </select>
          </div>
          <div className="hae-field">
            <label htmlFor="hae-wl-filter">Waitlist disclosure</label>
            <select
              id="hae-wl-filter"
              value={waitlistFilter}
              onChange={(e) => setWaitlistFilter(e.target.value)}
            >
              <option value="all">All disclosure states</option>
              {Object.values(WAITLIST_STATUS_META).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div className="hae-field">
            <label htmlFor="hae-ro-filter">Academic rollover state</label>
            <select
              id="hae-ro-filter"
              value={rolloverFilter}
              onChange={(e) => setRolloverFilter(e.target.value)}
            >
              <option value="all">All cycle states</option>
              {Object.values(ROLLOVER_STATUS_META).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div className="hae-field hae-field--checkbox">
            <label className="hae-checkbox-label">
              <input
                id="hae-rule-change-filter"
                type="checkbox"
                checked={onlyRuleChanges}
                onChange={(e) => setOnlyRuleChanges(e.target.checked)}
              />
              <span>Only show programmes with changed eligibility rules</span>
            </label>
            <button type="button" className="hae-btn" onClick={resetFilters}>
              Reset Filters
            </button>
          </div>
        </div>

        {filteredHostels.length === 0 ? (
          <div className="hae-card" role="status">
            <p>No hostel programmes match the selected filters. Try resetting filters above.</p>
          </div>
        ) : (
          <div className="hae-card-grid">
            {filteredHostels.map((hostel) => {
              const liveMeta =
                LIVE_VACANCY_META[hostel.liveVacancyDisclosure?.status] ||
                LIVE_VACANCY_META.not_available_live;
              return (
                <article key={hostel.id} className="hae-card">
                  <div className="hae-badges">
                    <span className="hae-badge hae-badge--type">{hostel.hostelTypeLabel}</span>
                    <WaitlistBadge status={hostel.waitlistDisclosureStatus} />
                    <RolloverBadge status={hostel.rolloverStatus} />
                    <FreshnessBadge freshness={hostel.freshness} />
                  </div>

                  <h2>{hostel.hostelName}</h2>

                  <dl className="hae-meta-list">
                    <div>
                      <dt>Source Authority</dt>
                      <dd>
                        {hostel.sourceAuthority.name} ({hostel.sourceAuthority.department}) —{' '}
                        <a
                          href={hostel.sourceAuthority.portalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Official Portal
                        </a>
                      </dd>
                    </div>
                    <div>
                      <dt>Academic Year</dt>
                      <dd>{hostel.academicYear}</dd>
                    </div>
                    <div>
                      <dt>Effective Date</dt>
                      <dd>{hostel.effectiveDate}</dd>
                    </div>
                    <div>
                      <dt>Verification Timestamp</dt>
                      <dd className="hae-mono">{hostel.verificationTimestamp}</dd>
                    </div>
                  </dl>

                  <div className="hae-split-box">
                    <div>
                      <h3>Published Seat Totals (Notice Baseline)</h3>
                      <p>
                        Sanctioned Seats:{' '}
                        <strong>
                          {hostel.publishedSeatSummary.publishedTotalSeats ?? 'Not disclosed'}
                        </strong>{' '}
                        · Published Allotted:{' '}
                        <strong>
                          {hostel.publishedSeatSummary.publishedAllottedSeats ?? 'Not disclosed'}
                        </strong>
                      </p>
                      <p className="hae-muted">{hostel.publishedSeatSummary.basisNote}</p>
                    </div>
                    <div>
                      <h3>Live Vacancy Information</h3>
                      <p>
                        <strong>{liveMeta.label}</strong>
                        {hostel.liveVacancyDisclosure.snapshotVacantCount !== null &&
                          ` (${hostel.liveVacancyDisclosure.snapshotVacantCount} unconfirmed snapshot on ${hostel.liveVacancyDisclosure.snapshotAsOfDate})`}
                      </p>
                      <p className="hae-muted">{hostel.liveVacancyDisclosure.explanation}</p>
                    </div>
                  </div>

                  <details className="hae-details">
                    <summary>
                      Application Window, Eligibility Criteria &amp; Document Requirements
                      {hostel.eligibilityRules.hasRuleChanges ? ' (Rule Changes Flagged)' : ''}
                    </summary>
                    <div className="hae-details-body">
                      <h4>Application Window</h4>
                      <p>
                        Opens: {hostel.applicationWindow.opensOn} · Closes:{' '}
                        {hostel.applicationWindow.closesOn} · Verification Ends:{' '}
                        {hostel.applicationWindow.documentVerificationEndsOn} · First Allotment:{' '}
                        {hostel.applicationWindow.firstAllotmentNoticeDate} · Reporting Deadline:{' '}
                        {hostel.applicationWindow.reportingDeadline}
                      </p>
                      <p className="hae-muted">{hostel.applicationWindow.renewalWindowNote}</p>

                      <h4>Eligibility Criteria</h4>
                      <p>{hostel.eligibilityRules.summary}</p>
                      <ul>
                        {hostel.eligibilityRules.criteria.map((c) => (
                          <li key={c}>{c}</li>
                        ))}
                      </ul>

                      {hostel.eligibilityRules.hasRuleChanges && (
                        <div className="hae-banner hae-banner--warn">
                          <strong>Changed Eligibility Rules:</strong>
                          <ul>
                            {hostel.eligibilityRules.changedRules.map((rule) => (
                              <li key={rule.criterion}>
                                <strong>{rule.criterion}</strong> ({rule.effectiveDate},{' '}
                                {rule.noticeRef}): Prior: {rule.priorRule} → Current:{' '}
                                {rule.currentRule}. {rule.impactNote}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <h4>Document Requirements (Privacy-Protected Offline Checklist)</h4>
                      <ul>
                        {hostel.documentRequirements.map((doc) => (
                          <li key={doc.name}>
                            <strong>{doc.name}</strong> ({doc.mandatory ? 'Mandatory' : 'Conditional'},
                            sensitivity: {doc.sensitivity}) — {doc.safetyNote}
                          </li>
                        ))}
                      </ul>

                      <h4>Allocation &amp; Merit Notices</h4>
                      <ul>
                        {hostel.allocationNotices.map((n) => (
                          <li key={n.noticeId}>
                            <span className="hae-mono">{n.noticeId}</span> [{n.status}] (
                            {n.effectiveDate}): {n.title} — {n.summary}
                          </li>
                        ))}
                      </ul>

                      <h4>Appeal &amp; Grievance Routes</h4>
                      <ul>
                        {hostel.appealRoutes.map((route) => (
                          <li key={route.tier}>
                            <strong>{route.tier}:</strong> {route.authority} — {route.windowDays} (
                            {route.channel})
                          </li>
                        ))}
                      </ul>
                    </div>
                  </details>

                  <div className="hae-actions">
                    <button
                      type="button"
                      className="hae-btn hae-btn--primary"
                      onClick={() => {
                        setSelectedHostelId(hostel.id);
                        setActiveTab('compare');
                        setStatusMessage(`Inspecting seat categories and revisions for ${hostel.hostelName}.`);
                      }}
                    >
                      Inspect Seats &amp; Revisions
                    </button>
                    <button
                      type="button"
                      className="hae-btn"
                      onClick={() => {
                        setSelectedHostelId(hostel.id);
                        setClarifyScenarioId(
                          hostel.waitlistDisclosureStatus === WAITLIST_DISCLOSURE_STATUSES.PUBLISHED
                            ? 'revised_merit_list'
                            : 'waitlist_gap'
                        );
                        setActiveTab('clarify');
                        setStatusMessage(`Prepared clarification checklist for ${hostel.hostelName}.`);
                      }}
                    >
                      Clarification Checklist &amp; Appeals
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* TAB 2: SEATS, WAITLIST & REVISIONS */}
      <section
        id="panel-compare"
        role="tabpanel"
        aria-labelledby="tab-compare"
        hidden={activeTab !== 'compare'}
      >
        <div className="hae-section-head">
          <div>
            <h2>Published Seat Categories &amp; Official Waitlist Comparison</h2>
            <p className="hae-muted">
              Comparisons appear ONLY when official category or waitlist data is published.
              Waitlist gaps, unpublished rounds, and rollover-pending cycles are never estimated.
            </p>
          </div>
          <button type="button" className="hae-btn hae-btn--primary" onClick={handleExportCsv}>
            Export Official Comparison CSV
          </button>
        </div>

        <h3>1. Published Seat Categories (Sanctioned vs Allotted — Not Live Vacancy)</h3>
        <div className="hae-table-wrap">
          <table className="hae-table">
            <caption>
              Official seat categories across filtered programmes where official category tables exist
            </caption>
            <thead>
              <tr>
                <th scope="col">Hostel &amp; Year</th>
                <th scope="col">Category</th>
                <th scope="col">Published Seats</th>
                <th scope="col">Published Allotted</th>
                <th scope="col">Unallotted in Notice</th>
                <th scope="col">Live Vacancy Status</th>
                <th scope="col">Published Waitlist</th>
                <th scope="col">Verified</th>
              </tr>
            </thead>
            <tbody>
              {comparison.comparableSeatRows.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    No official category seat tables available for the current filter selection.
                  </td>
                </tr>
              ) : (
                comparison.comparableSeatRows.map((row) => (
                  <tr key={`${row.hostelId}-${row.category}`}>
                    <td data-label="Hostel & Year">
                      <strong>{row.hostelName}</strong> ({row.academicYear})
                    </td>
                    <td data-label="Category">{row.category}</td>
                    <td data-label="Published Seats">{row.publishedSeats}</td>
                    <td data-label="Published Allotted">{row.publishedAllotted}</td>
                    <td data-label="Unallotted in Notice">{row.unallottedInNotice ?? 'N/A'}</td>
                    <td data-label="Live Vacancy">{row.liveVacancyDisclosure}</td>
                    <td data-label="Waitlist">
                      {row.waitlistCountPublished !== null
                        ? `${row.waitlistCountPublished} (official aggregate)`
                        : 'Unavailable / Gap'}
                    </td>
                    <td data-label="Verified" className="hae-mono">
                      {row.effectiveDate}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <h3>2. Official Waitlist Movement Updates (Published Rounds Only)</h3>
        <div className="hae-table-wrap">
          <table className="hae-table">
            <caption>Published official waitlist movement rounds (aggregate totals only)</caption>
            <thead>
              <tr>
                <th scope="col">Hostel</th>
                <th scope="col">Academic Year</th>
                <th scope="col">Round &amp; Notice ID</th>
                <th scope="col">Published Date</th>
                <th scope="col">Waitlist Pool Count</th>
                <th scope="col">Seats Moved in Notice</th>
                <th scope="col">Disclosure Note</th>
              </tr>
            </thead>
            <tbody>
              {comparison.comparableWaitlistRows.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    No published official waitlist movement rounds for the current selection.
                  </td>
                </tr>
              ) : (
                comparison.comparableWaitlistRows.map((wl) => (
                  <tr key={`${wl.hostelId}-${wl.noticeRef}`}>
                    <td data-label="Hostel">{wl.hostelName}</td>
                    <td data-label="Year">{wl.academicYear}</td>
                    <td data-label="Round">
                      {wl.round} (<span className="hae-mono">{wl.noticeRef}</span>)
                    </td>
                    <td data-label="Published">{wl.publishedDate}</td>
                    <td data-label="Pool Count">{wl.publishedCandidatesCount}</td>
                    <td data-label="Seats Moved">{wl.seatsMovedNoticeCount}</td>
                    <td data-label="Note">{wl.note}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <h3>3. Waitlist Publication Gaps &amp; Unavailable Official Data</h3>
        <div className="hae-card-grid">
          {comparison.unavailableOrGapRecords.map((gap) => (
            <article key={gap.hostelId} className="hae-card hae-card--warn">
              <div className="hae-badges">
                <WaitlistBadge status={gap.waitlistDisclosureStatus} />
                <RolloverBadge status={gap.rolloverStatus} />
              </div>
              <h4>{gap.hostelName}</h4>
              <p className="hae-muted">Academic Year: {gap.academicYear}</p>
              <p>{gap.reason}</p>
              <button
                type="button"
                className="hae-btn"
                onClick={() => {
                  setSelectedHostelId(gap.hostelId);
                  setClarifyScenarioId(
                    gap.rolloverStatus === 'new_cycle_pending_notice'
                      ? 'rollover_or_rule_change'
                      : 'waitlist_gap'
                  );
                  setActiveTab('clarify');
                }}
              >
                Open Competent Office Clarification Checklist
              </button>
            </article>
          ))}
        </div>

        <h3>4. Revised Merit Lists &amp; Corrigendum Diff</h3>
        <div className="hae-card-grid">
          {revisionDiffs
            .filter((d) => d.hasRevision)
            .map((diff) => (
              <article key={diff.hostelId} className="hae-card">
                <h4>{diff.hostelName}</h4>
                <p>
                  <strong>Superseded Notice:</strong>{' '}
                  <span className="hae-mono">{diff.priorNotice?.noticeId}</span> (
                  {diff.priorNotice?.effectiveDate}, {diff.priorNotice?.publishedSeatsCount} seats)
                </p>
                <p>
                  <strong>Active Revised Notice:</strong>{' '}
                  <span className="hae-mono">{diff.activeNotice?.noticeId}</span> (
                  {diff.activeNotice?.effectiveDate}, {diff.activeNotice?.publishedSeatsCount}{' '}
                  seats, delta: {diff.seatDelta >= 0 ? `+${diff.seatDelta}` : diff.seatDelta})
                </p>
                <p className="hae-muted">{diff.summary}</p>
              </article>
            ))}
        </div>

        <h3>5. Academic-Year Rollover &amp; Changed Eligibility Rules</h3>
        <div className="hae-two-col">
          <div className="hae-card">
            <h4>Rollover Status Across Programmes (Target: 2026-27)</h4>
            <ul className="hae-list">
              {rolloverAssessments.map((item) => (
                <li key={item.hostelId}>
                  <strong>{item.hostelName}</strong> ({item.recordedAcademicYear}) —{' '}
                  <em>{item.rolloverLabel}</em>: {item.summary}
                </li>
              ))}
            </ul>
          </div>
          <div className="hae-card">
            <h4>Changed Eligibility Rules (Prior vs Current Cycle)</h4>
            {ruleDiffs.map((rd) => (
              <div key={rd.hostelId} className="hae-rule-block">
                <strong>
                  {rd.hostelName} ({rd.academicYear})
                </strong>
                <ul className="hae-list">
                  {rd.changes.map((c) => (
                    <li key={c.criterion}>
                      <strong>{c.criterion}</strong> ({c.noticeRef}, effective {c.effectiveDate}):{' '}
                      {c.priorRule} → <strong>{c.currentRule}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TAB 3: PRIVATE APPLICATION MILESTONES */}
      <section
        id="panel-milestones"
        role="tabpanel"
        aria-labelledby="tab-milestones"
        hidden={activeTab !== 'milestones'}
      >
        <div className="hae-banner hae-banner--privacy" role="note">
          <strong>Private Device-Only Milestone Tracker:</strong> Your milestones are stored only
          in this browser (<span className="hae-mono">{STORAGE_KEY}</span>). Other applicants&apos;
          names, ranks, roll numbers, and sensitive certificate numbers are never collected, shown,
          or transmitted, and any accidentally typed identifiers are redacted automatically.
        </div>

        <div className="hae-two-col">
          <form className="hae-card" onSubmit={handleSaveMilestone}>
            <h2>Record Your Private Application Milestone</h2>
            <div className="hae-field">
              <label htmlFor="ms-hostel">Hostel programme</label>
              <select
                id="ms-hostel"
                value={msHostelId}
                onChange={(e) => setMsHostelId(e.target.value)}
              >
                {HOSTEL_RECORDS.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.hostelName} ({h.academicYear})
                  </option>
                ))}
              </select>
            </div>
            <div className="hae-field">
              <label htmlFor="ms-year">Academic year</label>
              <select id="ms-year" value={msYear} onChange={(e) => setMsYear(e.target.value)}>
                <option value="2026-27">2026-27</option>
                <option value="2025-26">2025-26</option>
              </select>
            </div>
            <div className="hae-field">
              <label htmlFor="ms-stage">Milestone stage</label>
              <select
                id="ms-stage"
                value={msStageId}
                onChange={(e) => setMsStageId(e.target.value)}
              >
                {MILESTONE_STAGES.map((stage) => (
                  <option key={stage.id} value={stage.id}>
                    {stage.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="hae-field">
              <label htmlFor="ms-date">Date recorded</label>
              <input
                id="ms-date"
                type="date"
                value={msDate}
                onChange={(e) => setMsDate(e.target.value)}
              />
            </div>
            <div className="hae-field">
              <label htmlFor="ms-label">Non-sensitive application label</label>
              <input
                id="ms-label"
                type="text"
                maxLength={120}
                value={msLabel}
                onChange={(e) => setMsLabel(e.target.value)}
                placeholder="e.g., Post-Matric Round 1 Renewal"
              />
            </div>
            <div className="hae-field">
              <label htmlFor="ms-doc-note">
                Offline document readiness (no certificate numbers!)
              </label>
              <input
                id="ms-doc-note"
                type="text"
                maxLength={180}
                value={msDocNote}
                onChange={(e) => setMsDocNote(e.target.value)}
                placeholder="e.g., Bonafide & income certificate verified offline"
              />
            </div>
            <div className="hae-field">
              <label htmlFor="ms-note">Private follow-up reminder (PII auto-redacted)</label>
              <textarea
                id="ms-note"
                maxLength={360}
                value={msNote}
                onChange={(e) => setMsNote(e.target.value)}
                placeholder="Record non-sensitive date or office counter note only."
              />
            </div>
            <button type="submit" className="hae-btn hae-btn--primary">
              Save Private Milestone
            </button>
          </form>

          <div className="hae-card">
            <h2>Saved Private Milestones ({(localState.milestones || []).length})</h2>
            {(localState.milestones || []).length === 0 ? (
              <p className="hae-muted">
                No private milestones recorded yet. Add one on the left to track your own progress
                across application, verification, waitlist check, or appeal windows.
              </p>
            ) : (
              <ul className="hae-milestone-list">
                {localState.milestones.map((item) => {
                  const hostel = HOSTEL_RECORDS.find((h) => h.id === item.hostelId);
                  const stage = MILESTONE_STAGES.find((s) => s.id === item.stageId);
                  return (
                    <li key={item.id} className="hae-milestone-item">
                      <div>
                        <strong>{item.customLabel}</strong> ·{' '}
                        <span className="hae-mono">{item.academicYear}</span>
                        <p className="hae-muted">
                          {hostel?.hostelName || item.hostelId} —{' '}
                          <strong>{stage?.label || item.stageId}</strong> ({item.recordedDate})
                        </p>
                        <p>Documents: {item.documentReadinessNote}</p>
                        {item.note && <p>Note: {item.note}</p>}
                      </div>
                      <button
                        type="button"
                        className="hae-btn hae-btn--danger"
                        onClick={() => handleDeleteMilestone(item.id)}
                      >
                        Remove
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* TAB 4: CLARIFICATION CHECKLIST & APPEALS */}
      <section
        id="panel-clarify"
        role="tabpanel"
        aria-labelledby="tab-clarify"
        hidden={activeTab !== 'clarify'}
      >
        <div className="hae-two-col">
          <div className="hae-card">
            <h2>Status Clarification Request Checklist</h2>
            <div className="hae-field">
              <label htmlFor="clarify-hostel">Target hostel / department</label>
              <select
                id="clarify-hostel"
                value={selectedHostelId}
                onChange={(e) => setSelectedHostelId(e.target.value)}
              >
                {HOSTEL_RECORDS.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.hostelName} ({h.academicYear})
                  </option>
                ))}
              </select>
            </div>
            <div className="hae-field">
              <label htmlFor="clarify-scenario">Clarification scenario</label>
              <select
                id="clarify-scenario"
                value={clarifyScenarioId}
                onChange={(e) => setClarifyScenarioId(e.target.value)}
              >
                {CLARIFICATION_SCENARIOS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <p className="hae-muted">
              Progress: {clarification.completedCount} of {clarification.totalCount} steps confirmed
            </p>
            <ul className="hae-checklist">
              {clarification.steps.map((step) => (
                <li key={step.index}>
                  <label className="hae-checkbox-label">
                    <input
                      type="checkbox"
                      checked={step.checked}
                      onChange={() => handleToggleChecklistStep(step.index)}
                    />
                    <span>{step.text}</span>
                  </label>
                </li>
              ))}
            </ul>

            <div className="hae-field">
              <label htmlFor="clarify-question">
                Non-sensitive clarification question (PII auto-scrubbed)
              </label>
              <textarea
                id="clarify-question"
                maxLength={400}
                value={clarifyQuestion}
                onChange={(e) => setClarifyQuestion(e.target.value)}
                placeholder="Ask about published waitlist round schedule, revised notice discrepancy, or rollover date..."
              />
            </div>
            {clarification.hadSensitiveData && (
              <p className="hae-banner hae-banner--warn" role="alert">
                Sensitive identifiers detected in your draft question were automatically redacted in
                the memo preview.
              </p>
            )}
          </div>

          <div className="hae-card">
            <h2>Privacy-Safe Competent Office Memo &amp; Appeal Routes</h2>
            <pre className="hae-memo-pre">{clarification.memoText}</pre>
            <div className="hae-actions">
              <button type="button" className="hae-btn hae-btn--primary" onClick={handleCopyMemo}>
                Copy Clarification Memo
              </button>
              <button
                type="button"
                className="hae-btn"
                onClick={() => {
                  triggerDownload(
                    'hostel-status-clarification-memo.txt',
                    clarification.memoText,
                    'text/plain;charset=utf-8'
                  );
                  setStatusMessage('Downloaded status clarification memo.');
                }}
              >
                Download Memo (.txt)
              </button>
              <button type="button" className="hae-btn" onClick={() => window.print()}>
                Print
              </button>
            </div>

            <h3>Competent Authority &amp; Appeal Hierarchy</h3>
            <ul className="hae-list">
              {selectedHostel.appealRoutes.map((route) => (
                <li key={route.tier}>
                  <strong>{route.tier}</strong> — {route.authority}
                  <br />
                  <span className="hae-muted">
                    Window: {route.windowDays} · Channel: {route.channel}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* TAB 5: PRIVACY, DOCUMENTS & LOW-BANDWIDTH */}
      <section
        id="panel-privacy"
        role="tabpanel"
        aria-labelledby="tab-privacy"
        hidden={activeTab !== 'privacy'}
      >
        <div className="hae-two-col">
          <div className="hae-card">
            <h2>Sensitive Eligibility Documents &amp; Identity Protection</h2>
            <p className="hae-muted">
              Keep original certificates and identity proofs strictly offline or inside official
              government submission portals.
            </p>
            <ul className="hae-list">
              {SENSITIVE_ELIGIBILITY_DOCUMENTS.map((doc) => (
                <li key={doc.id}>
                  <strong>{doc.label}</strong> (Sensitivity: {doc.sensitivity}) — {doc.guidance}
                </li>
              ))}
            </ul>
          </div>

          <div className="hae-card">
            <h2>Low-Bandwidth &amp; Local Data Controls</h2>
            <p>
              This workspace operates completely offline after initial page load with zero third-party
              scripts, tracking pixels, or heavy assets.
            </p>
            <div className="hae-actions">
              <button
                type="button"
                className="hae-btn hae-btn--primary"
                onClick={handleDownloadOfflineBrief}
              >
                Download Offline Plain-Text Brief (&lt; 4 KB)
              </button>
              <button
                type="button"
                className="hae-btn hae-btn--danger"
                onClick={handleClearLocalData}
              >
                Clear All Device-Local Data
              </button>
            </div>
            <h3>Storage &amp; Retention Summary</h3>
            <ul className="hae-list">
              <li>
                <strong>Local storage key:</strong> <span className="hae-mono">{STORAGE_KEY}</span>
              </li>
              <li>
                <strong>What is stored locally:</strong> Only your self-entered non-sensitive
                application milestones, checklist progress, and low-bandwidth toggle.
              </li>
              <li>
                <strong>Never stored or shown:</strong> Other applicants&apos; names, ranks,
                scores, room numbers, Aadhaar, PAN, UDID numbers, or certificate files.
              </li>
            </ul>
          </div>
        </div>
      </section>
    </main>
  );
}
