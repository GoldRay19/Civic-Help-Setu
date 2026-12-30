/**
 * @file CommunityToiletInspectionGuide.jsx
 * @description Accessible, responsive civic workflow for documenting public and
 * community toilet maintenance issues, finding the responsible municipal office
 * or contractor channel, escalating unresolved complaints, and preparing a
 * privacy-safe submission draft (#7895).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  BOARD_STATUS_OPTIONS,
  ESCALATION_STEPS,
  FACILITY_TYPES,
  GUIDE_META,
  ISSUE_CATEGORIES,
  JURISDICTION_PROFILES,
} from './catalog.js';
import {
  buildPrivacySafeDraft,
  detectSensitiveCategories,
  getAuditedSources,
  resolveResponsibleChannel,
  safeHttpUrl,
} from './engine.js';
import './workspace.css';

const TABS = [
  { id: 'inspect', label: '1. Inspect & Issues' },
  { id: 'channel', label: '2. Location & Channel' },
  { id: 'draft', label: '3. Privacy-Safe Draft' },
  { id: 'escalate', label: '4. Escalation & RTI' },
  { id: 'sources', label: '5. Official Sources' },
];

const FIELD_FOCUS_TARGETS = {
  selectedCategoryIds: { tab: 'inspect', elementId: 'ctig-issues-legend' },
  cityName: { tab: 'channel', elementId: 'ctig-city-name' },
  wardOrLocality: { tab: 'channel', elementId: 'ctig-ward' },
  landmark: { tab: 'channel', elementId: 'ctig-landmark' },
  observedDate: { tab: 'channel', elementId: 'ctig-observed-date' },
};

function FreshnessBadge({ freshness }) {
  return (
    <span className={`ctig-badge ctig-badge--${freshness.status}`}>
      {freshness.label}
    </span>
  );
}

function downloadPlainText(filename, content) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

export default function CommunityToiletInspectionGuide({
  initialViewState = 'ready',
  initialTab = 'inspect',
}) {
  const [viewState, setViewState] = useState(initialViewState);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );

  const [facilityTypeId, setFacilityTypeId] = useState('community_toilet');
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([]);
  const [flaggedPromptIds, setFlaggedPromptIds] = useState([]);

  const [jurisdictionId, setJurisdictionId] = useState('national_central');
  const [boardStatusId, setBoardStatusId] = useState('unsure');
  const [cityName, setCityName] = useState('');
  const [wardOrLocality, setWardOrLocality] = useState('');
  const [landmark, setLandmark] = useState('');
  const [observedDate, setObservedDate] = useState(GUIDE_META.referenceDate);
  const [hasPriorComplaint, setHasPriorComplaint] = useState(false);
  const [notes, setNotes] = useState('');

  const [submittedAttempt, setSubmittedAttempt] = useState(false);
  const [draftResult, setDraftResult] = useState(null);
  const [actionStatus, setActionStatus] = useState({ tone: '', message: '' });
  const [announcement, setAnnouncement] = useState('');

  const [sourceTierFilter, setSourceTierFilter] = useState('all');
  const [sourceFreshnessFilter, setSourceFreshnessFilter] = useState('all');

  const tabRefs = useRef([]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const channel = useMemo(
    () =>
      resolveResponsibleChannel({
        jurisdictionId,
        facilityTypeId,
        boardStatusId,
        selectedCategoryIds,
      }),
    [jurisdictionId, facilityTypeId, boardStatusId, selectedCategoryIds]
  );

  const liveSensitiveCategories = useMemo(
    () =>
      Array.from(
        new Set([
          ...detectSensitiveCategories(cityName),
          ...detectSensitiveCategories(wardOrLocality),
          ...detectSensitiveCategories(landmark),
          ...detectSensitiveCategories(notes),
        ])
      ),
    [cityName, wardOrLocality, landmark, notes]
  );

  const filteredSources = useMemo(
    () =>
      getAuditedSources({
        tier: sourceTierFilter,
        freshness: sourceFreshnessFilter,
      }),
    [sourceTierFilter, sourceFreshnessFilter]
  );

  const selectedInspectionCount = useMemo(
    () => flaggedPromptIds.length,
    [flaggedPromptIds]
  );

  const toggleCategory = (categoryId) => {
    setSelectedCategoryIds((prev) => {
      const exists = prev.includes(categoryId);
      if (exists) {
        const promptIds =
          ISSUE_CATEGORIES.find((c) => c.id === categoryId)?.inspectionPrompts.map(
            (p) => p.id
          ) || [];
        setFlaggedPromptIds((current) =>
          current.filter((id) => !promptIds.includes(id))
        );
        return prev.filter((id) => id !== categoryId);
      }
      return [...prev, categoryId];
    });
    setActionStatus({ tone: '', message: '' });
  };

  const togglePrompt = (promptId) => {
    setFlaggedPromptIds((prev) =>
      prev.includes(promptId)
        ? prev.filter((id) => id !== promptId)
        : [...prev, promptId]
    );
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    tabRefs.current[nextIndex]?.focus();
    setAnnouncement(`Switched to ${nextTab.label}`);
  };

  const focusErrorField = (fieldKey) => {
    const target = FIELD_FOCUS_TARGETS[fieldKey];
    if (!target) return;
    setActiveTab(target.tab);
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        document.getElementById(target.elementId)?.focus();
      }, 0);
    }
  };

  const handlePrepareDraft = (event) => {
    if (event) event.preventDefault();
    setSubmittedAttempt(true);
    const result = buildPrivacySafeDraft({
      jurisdictionId,
      facilityTypeId,
      boardStatusId,
      selectedCategoryIds,
      flaggedPromptIds,
      cityName,
      wardOrLocality,
      landmark,
      observedDate,
      hasPriorComplaint,
      notes,
    });
    setDraftResult(result);
    if (!result.ok) {
      setActionStatus({
        tone: 'error',
        message: 'Complete the required details highlighted below before preparing the draft.',
      });
      setAnnouncement('Draft validation failed. Fix the listed fields.');
      return;
    }
    setActionStatus({
      tone: 'success',
      message:
        result.redactedCategories.length > 0
          ? `Privacy-safe draft ready. Sensitive details removed automatically: ${result.redactedCategories.join(', ')}.`
          : 'Privacy-safe draft ready to copy or download for submission on the official portal.',
    });
    setAnnouncement('Privacy-safe complaint draft generated.');
  };

  const handleCopyDraft = async () => {
    if (!draftResult?.ok || !draftResult.draftText) return;
    if (
      typeof navigator === 'undefined' ||
      !navigator.clipboard ||
      typeof navigator.clipboard.writeText !== 'function'
    ) {
      setActionStatus({
        tone: 'warning',
        message:
          'Clipboard copy is unavailable in this browser. Select the text preview below or use Download (.txt).',
      });
      return;
    }
    try {
      await navigator.clipboard.writeText(draftResult.draftText);
      setActionStatus({
        tone: 'success',
        message: 'Copied privacy-safe complaint draft to your clipboard.',
      });
      setAnnouncement('Complaint draft copied to clipboard.');
    } catch {
      setActionStatus({
        tone: 'warning',
        message:
          'Clipboard access was denied. Copy directly from the preview box or use Download (.txt).',
      });
    }
  };

  const handleDownloadDraft = () => {
    if (!draftResult?.ok || !draftResult.draftText) return;
    const saved = downloadPlainText(
      'community-toilet-complaint-draft.txt',
      draftResult.draftText
    );
    if (saved) {
      setActionStatus({
        tone: 'success',
        message: 'Downloaded privacy-safe draft file (community-toilet-complaint-draft.txt).',
      });
    } else {
      setActionStatus({
        tone: 'warning',
        message: 'File download is unavailable here. Copy the text from the preview box.',
      });
    }
  };

  const handleResetAll = () => {
    setFacilityTypeId('community_toilet');
    setSelectedCategoryIds([]);
    setFlaggedPromptIds([]);
    setJurisdictionId('national_central');
    setBoardStatusId('unsure');
    setCityName('');
    setWardOrLocality('');
    setLandmark('');
    setObservedDate(GUIDE_META.referenceDate);
    setHasPriorComplaint(false);
    setNotes('');
    setSubmittedAttempt(false);
    setDraftResult(null);
    setActionStatus({ tone: 'info', message: 'Form cleared. No data is stored on any server.' });
    setAnnouncement('Inspection form cleared.');
  };

  const errors = submittedAttempt && draftResult && !draftResult.ok ? draftResult.errors : {};

  if (viewState === 'loading') {
    return (
      <div className="ctig-shell">
        <div className="ctig-container">
          <LoadingState
            title="Loading inspection guide"
            message="Preparing verified municipal sources and inspection checklists..."
          />
        </div>
      </div>
    );
  }

  if (viewState === 'error') {
    return (
      <div className="ctig-shell">
        <div className="ctig-container">
          <ErrorState
            title="Unable to load guide data"
            errorCode="CTIG-LOAD-ERR"
            message="Reference data could not be loaded right now. Retry to restore the offline-ready guide."
            onRetry={() => setViewState('ready')}
            retryLabel="Retry loading guide"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="ctig-shell">
      <a href="#ctig-main" className="ctig-skip-link">
        Skip to inspection guide
      </a>
      <div className="ctig-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <div className="ctig-container" id="ctig-main">
        <StandardPageHeader
          eyebrow="Public Sanitation & Civic Accountability"
          badgeText="Guide Only • No Live Status"
          badgeType="warning"
          align="left"
          title={GUIDE_META.title}
          subtitle="Document public or community toilet maintenance issues safely, find the responsible municipal office or agency channel, and prepare a privacy-safe complaint draft using official government sources."
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Community Toilet Inspection Guide' },
          ]}
        />

        <div className="ctig-notice ctig-notice--disclaimer" role="note">
          <strong>Important disclaimer:</strong> {GUIDE_META.disclaimer}
        </div>

        {!isOnline && (
          <div className="ctig-notice ctig-notice--warning" role="status">
            <strong>You appear offline.</strong> Inspection checklists and draft redaction still
            work in this browser, but external official government portals cannot be opened until
            connectivity returns.
          </div>
        )}

        <div className="ctig-tablist" role="tablist" aria-label="Inspection guide sections">
          {TABS.map((tab, index) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`ctig-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`ctig-panel-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                className={`ctig-tab${isSelected ? ' ctig-tab--active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'inspect' && (
          <section
            id="ctig-panel-inspect"
            role="tabpanel"
            aria-labelledby="ctig-tab-inspect"
            className="ctig-panel"
          >
            <div className="ctig-panel__header">
              <h2>Step 1: Select facility type &amp; maintenance issues</h2>
              <span className="ctig-meta">
                {selectedCategoryIds.length} categories • {selectedInspectionCount} gaps flagged
              </span>
            </div>
            <p className="ctig-lead">
              Check the issues you observed from a safe distance. Do not enter flooded, electrically
              unsafe, or structurally damaged spaces.
            </p>

            <div className="ctig-field">
              <label htmlFor="ctig-facility-type">Facility type</label>
              <select
                id="ctig-facility-type"
                value={facilityTypeId}
                onChange={(e) => setFacilityTypeId(e.target.value)}
              >
                {FACILITY_TYPES.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.label}
                  </option>
                ))}
              </select>
              <p className="ctig-field__hint">{channel.facilityType.channelSummary}</p>
            </div>

            <fieldset className="ctig-card ctig-card--subtle" style={{ borderStyle: 'solid' }}>
              <legend
                id="ctig-issues-legend"
                tabIndex={-1}
                style={{ fontWeight: 700, padding: '0 0.35rem' }}
              >
                Issue categories observed (select one or more)
              </legend>
              {errors.selectedCategoryIds && (
                <p className="ctig-field__error" role="alert">
                  {errors.selectedCategoryIds}
                </p>
              )}

              <div className="ctig-card-grid">
                {ISSUE_CATEGORIES.map((category) => {
                  const checked = selectedCategoryIds.includes(category.id);
                  return (
                    <div
                      key={category.id}
                      className={`ctig-card${checked ? ' ctig-card--selected' : ''}`}
                      style={{ marginBottom: 0 }}
                    >
                      <div className="ctig-card__top">
                        <label className="ctig-check-row" style={{ flex: 1 }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleCategory(category.id)}
                          />
                          <span>
                            <strong>{category.label}</strong>
                          </span>
                        </label>
                        {category.urgency === 'high' && (
                          <span className="ctig-badge ctig-badge--high">Urgent hazard</span>
                        )}
                      </div>
                      <p className="ctig-meta">{category.plainDescription}</p>
                      <p className="ctig-field__hint">{category.urgencyNote}</p>

                      {checked && (
                        <ul className="ctig-sublist">
                          {category.inspectionPrompts.map((prompt) => {
                            const flagged = flaggedPromptIds.includes(prompt.id);
                            return (
                              <li key={prompt.id}>
                                <label className="ctig-check-row">
                                  <input
                                    type="checkbox"
                                    checked={flagged}
                                    onChange={() => togglePrompt(prompt.id)}
                                  />
                                  <span>Mark missing / failed: {prompt.text}</span>
                                </label>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            </fieldset>

            {channel.hasHighUrgencyIssue && (
              <div className="ctig-notice ctig-notice--error" role="alert">
                <strong>Immediate safety check:</strong> You flagged a high-urgency hazard (drainage
                overflow, structural/electrical risk, or lighting/safety). Keep clear of danger and
                notify local emergency or municipal control-room lines directly.
              </div>
            )}

            <div className="ctig-actions">
              <button
                type="button"
                className="ctig-btn ctig-btn--primary"
                onClick={() => setActiveTab('channel')}
              >
                Next: Location &amp; Channel
              </button>
              <button
                type="button"
                className="ctig-btn ctig-btn--secondary"
                onClick={handleResetAll}
              >
                Clear selections
              </button>
            </div>
          </section>
        )}

        {activeTab === 'channel' && (
          <section
            id="ctig-panel-channel"
            role="tabpanel"
            aria-labelledby="ctig-tab-channel"
            className="ctig-panel"
          >
            <div className="ctig-panel__header">
              <h2>Step 2: Location details &amp; responsible channel</h2>
              <FreshnessBadge freshness={channel.freshness} />
            </div>
            <p className="ctig-lead">
              Provide only public location details so inspectors can locate the toilet block. Do not
              enter your home address, apartment number, or exact GPS coordinates.
            </p>

            <div className="ctig-form-grid">
              <div className="ctig-field">
                <label htmlFor="ctig-jurisdiction">City / jurisdiction</label>
                <select
                  id="ctig-jurisdiction"
                  value={jurisdictionId}
                  onChange={(e) => setJurisdictionId(e.target.value)}
                >
                  {JURISDICTION_PROFILES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ctig-field">
                <label htmlFor="ctig-board-status">On-site maintenance board status</label>
                <select
                  id="ctig-board-status"
                  value={boardStatusId}
                  onChange={(e) => setBoardStatusId(e.target.value)}
                >
                  {BOARD_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {jurisdictionId === 'other_city' && (
                <div className="ctig-field">
                  <label htmlFor="ctig-city-name">City / town / panchayat name (required)</label>
                  <input
                    id="ctig-city-name"
                    type="text"
                    value={cityName}
                    onChange={(e) => setCityName(e.target.value)}
                    placeholder="e.g., Jaipur Municipal area"
                    aria-invalid={Boolean(errors.cityName)}
                    aria-describedby={errors.cityName ? 'ctig-city-name-err' : undefined}
                  />
                  {errors.cityName && (
                    <p id="ctig-city-name-err" className="ctig-field__error" role="alert">
                      {errors.cityName}
                    </p>
                  )}
                </div>
              )}

              <div className="ctig-field">
                <label htmlFor="ctig-ward">Ward / zone / locality (required)</label>
                <input
                  id="ctig-ward"
                  type="text"
                  value={wardOrLocality}
                  onChange={(e) => setWardOrLocality(e.target.value)}
                  placeholder="e.g., Ward 14, Market Road"
                  aria-invalid={Boolean(errors.wardOrLocality)}
                  aria-describedby={errors.wardOrLocality ? 'ctig-ward-err' : undefined}
                />
                {errors.wardOrLocality && (
                  <p id="ctig-ward-err" className="ctig-field__error" role="alert">
                    {errors.wardOrLocality}
                  </p>
                )}
              </div>

              <div className="ctig-field">
                <label htmlFor="ctig-landmark">Nearest public landmark (required)</label>
                <input
                  id="ctig-landmark"
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="e.g., Opposite Central Bus Stand Gate 2"
                  aria-invalid={Boolean(errors.landmark)}
                  aria-describedby={errors.landmark ? 'ctig-landmark-err' : undefined}
                />
                {errors.landmark && (
                  <p id="ctig-landmark-err" className="ctig-field__error" role="alert">
                    {errors.landmark}
                  </p>
                )}
              </div>

              <div className="ctig-field">
                <label htmlFor="ctig-observed-date">Date observed (required)</label>
                <input
                  id="ctig-observed-date"
                  type="date"
                  value={observedDate}
                  max={GUIDE_META.referenceDate}
                  onChange={(e) => setObservedDate(e.target.value)}
                  aria-invalid={Boolean(errors.observedDate)}
                  aria-describedby={errors.observedDate ? 'ctig-date-err' : undefined}
                />
                {errors.observedDate && (
                  <p id="ctig-date-err" className="ctig-field__error" role="alert">
                    {errors.observedDate}
                  </p>
                )}
              </div>
            </div>

            <div className="ctig-provenance" aria-label="Responsible authority summary">
              <div>
                <strong>Responsible authority:</strong> {channel.primaryAuthority}
              </div>
              <div>
                <strong>Primary office / desk:</strong> {channel.primaryOffice}
              </div>
              <div>
                <strong>Official portal:</strong>{' '}
                {channel.primaryPortalUrl ? (
                  <a
                    href={channel.primaryPortalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ctig-link"
                  >
                    {channel.primaryPortalLabel} ({channel.primaryPortalUrl})
                  </a>
                ) : (
                  <span>Unavailable — confirm locally</span>
                )}
              </div>
              <div>
                <strong>Helpline guidance:</strong> {channel.helplineNote}
              </div>
              <div>
                <strong>Service contractor channel:</strong> {channel.contractorNote}
              </div>
              <div>
                <strong>Board guidance:</strong> {channel.boardStatus.guidance}
              </div>
              <div>
                <strong>Jurisdiction &amp; verification:</strong> {channel.profile.state} •{' '}
                {channel.profile.ruleVersion} • Last verified {channel.profile.lastVerifiedAt}
              </div>
              <div>
                <strong>Fees &amp; timelines:</strong> {channel.profile.feeRuleNote}{' '}
                {channel.profile.slaNote}
              </div>
              <div>
                <strong>Boundary check:</strong> {channel.profile.boundaryWarning}
              </div>
            </div>

            {channel.notices.map((notice, idx) => (
              <div
                key={`${notice.tone}-${idx}`}
                className={`ctig-notice ctig-notice--${notice.tone}`}
                role={notice.tone === 'error' ? 'alert' : 'note'}
              >
                {notice.text}
              </div>
            ))}

            <div className="ctig-card ctig-card--subtle">
              <div className="ctig-card__top">
                <h3>Linked official sources for this routing</h3>
                <span className="ctig-meta">{channel.linkedSources.length} sources</span>
              </div>
              <ul className="ctig-list">
                {channel.linkedSources.map((src) => (
                  <li key={src.id} className="ctig-meta" style={{ marginBottom: '0.5rem' }}>
                    <FreshnessBadge freshness={src.freshness} />{' '}
                    <strong>{src.title}</strong> ({src.geography}, verified {src.lastVerifiedAt})
                    {src.safeUrl && (
                      <>
                        {' — '}
                        <a
                          href={src.safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ctig-link"
                        >
                          {src.safeUrl}
                        </a>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div className="ctig-actions">
              <button
                type="button"
                className="ctig-btn ctig-btn--secondary"
                onClick={() => setActiveTab('inspect')}
              >
                Back: Issues
              </button>
              <button
                type="button"
                className="ctig-btn ctig-btn--primary"
                onClick={() => setActiveTab('draft')}
              >
                Next: Privacy-Safe Draft
              </button>
            </div>
          </section>
        )}

        {activeTab === 'draft' && (
          <section
            id="ctig-panel-draft"
            role="tabpanel"
            aria-labelledby="ctig-tab-draft"
            className="ctig-panel"
          >
            <div className="ctig-panel__header">
              <h2>Step 3: Prepare a privacy-safe submission draft</h2>
              <span className="ctig-meta">Client-side only • Nothing uploaded</span>
            </div>
            <p className="ctig-lead">
              Describe what you observed in plain language. Do <strong>not</strong> enter Aadhaar,
              PAN, phone numbers, emails, OTPs, UPI/bank details, personal names, or live complaint
              ticket numbers — any detected patterns are automatically redacted.
            </p>

            <form onSubmit={handlePrepareDraft} noValidate>
              <div className="ctig-field">
                <label htmlFor="ctig-notes">Plain-language observations (optional, max 600 chars)</label>
                <textarea
                  id="ctig-notes"
                  rows={4}
                  maxLength={600}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Example: Two stalls locked during afternoon hours, tap dry, no cleaning chart posted near entrance."
                />
                <p className="ctig-field__hint">{notes.length} / 600 characters</p>
              </div>

              <label className="ctig-check-row">
                <input
                  type="checkbox"
                  checked={hasPriorComplaint}
                  onChange={(e) => setHasPriorComplaint(e.target.checked)}
                />
                <span>
                  I previously reported this issue (keep the official ticket ID offline — do not
                  paste it here)
                </span>
              </label>

              {liveSensitiveCategories.length > 0 && (
                <div className="ctig-notice ctig-notice--warning" role="alert">
                  <strong>Privacy warning:</strong> Possible sensitive details detected (
                  {liveSensitiveCategories.join(', ')}). They will be redacted automatically when
                  generating the draft.
                </div>
              )}

              {Object.keys(errors).length > 0 && (
                <div className="ctig-notice ctig-notice--error" role="alert">
                  <strong>Please complete these required items:</strong>
                  <ul>
                    {Object.entries(errors).map(([key, msg]) => (
                      <li key={key}>
                        <button
                          type="button"
                          className="ctig-btn--link"
                          onClick={() => focusErrorField(key)}
                        >
                          {msg}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {actionStatus.message && (
                <div
                  className={`ctig-notice ctig-notice--${actionStatus.tone || 'info'}`}
                  role={actionStatus.tone === 'error' ? 'alert' : 'status'}
                >
                  {actionStatus.message}
                </div>
              )}

              <div className="ctig-actions">
                <button type="submit" className="ctig-btn ctig-btn--primary">
                  Generate Privacy-Safe Draft
                </button>
                <button
                  type="button"
                  className="ctig-btn ctig-btn--secondary"
                  onClick={handleCopyDraft}
                  disabled={!draftResult?.ok}
                >
                  Copy Draft
                </button>
                <button
                  type="button"
                  className="ctig-btn ctig-btn--secondary"
                  onClick={handleDownloadDraft}
                  disabled={!draftResult?.ok}
                >
                  Download (.txt)
                </button>
                <button
                  type="button"
                  className="ctig-btn ctig-btn--secondary"
                  onClick={handleResetAll}
                >
                  Clear All
                </button>
              </div>
            </form>

            {draftResult?.ok && (
              <div className="ctig-card ctig-card--subtle" style={{ marginTop: '1rem' }}>
                <div className="ctig-card__top">
                  <h3>Redacted complaint draft preview</h3>
                  <span className="ctig-badge ctig-badge--verified">Ready to copy</span>
                </div>
                <p className="ctig-meta">
                  Submit this text yourself on the official portal above. Civic Help Setu does not
                  transmit or store your draft.
                </p>
                <pre className="ctig-pre" aria-label="Privacy-safe complaint draft">
                  {draftResult.draftText}
                </pre>
              </div>
            )}
          </section>
        )}

        {activeTab === 'escalate' && (
          <section
            id="ctig-panel-escalate"
            role="tabpanel"
            aria-labelledby="ctig-tab-escalate"
            className="ctig-panel"
          >
            <div className="ctig-panel__header">
              <h2>Step 4: Escalation ladder &amp; RTI contract requests</h2>
            </div>
            <p className="ctig-lead">
              Municipal response windows vary by city Citizen Charter and active contract — no fixed
              turnaround is guaranteed here. Follow these plain-language steps if an issue remains
              unresolved.
            </p>

            {channel.hasAccessibilityIssue && (
              <div className="ctig-notice ctig-notice--info" role="note">
                <strong>Accessibility reference:</strong> Because you flagged an accessibility gap,
                you can cite statutory barrier-free facility requirements under the Rights of
                Persons with Disabilities Act, 2016 via{' '}
                <a
                  href="https://divyangjan.depwd.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ctig-link"
                >
                  DEPwD
                </a>{' '}
                and{' '}
                <a
                  href="https://www.indiacode.nic.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ctig-link"
                >
                  India Code
                </a>
                .
              </div>
            )}

            <ol className="ctig-list">
              {ESCALATION_STEPS.map((item) => {
                const url = safeHttpUrl(item.officialUrl);
                return (
                  <li key={item.step} className="ctig-card">
                    <div className="ctig-card__top">
                      <h3>
                        Step {item.step}: {item.title}
                      </h3>
                      <span className="ctig-badge ctig-badge--incomplete">{item.level}</span>
                    </div>
                    <p className="ctig-meta">
                      <strong>When to use:</strong> {item.whenToUse}
                    </p>
                    <p style={{ margin: '0.35rem 0', lineHeight: 1.5 }}>{item.action}</p>
                    {url && (
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ctig-link"
                      >
                        {item.sourceLabel} ({url})
                      </a>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {activeTab === 'sources' && (
          <section
            id="ctig-panel-sources"
            role="tabpanel"
            aria-labelledby="ctig-tab-sources"
            className="ctig-panel"
          >
            <div className="ctig-panel__header">
              <h2>Step 5: Official government sources &amp; freshness check</h2>
              <span className="ctig-meta">
                Reference date: {GUIDE_META.referenceDate} • Threshold:{' '}
                {GUIDE_META.freshnessThresholdDays} days
              </span>
            </div>
            <p className="ctig-lead">
              Every link points to an official HTTPS <code>.gov.in</code> or <code>.nic.in</code>{' '}
              domain with its jurisdiction label and last-verified date. Records older than{' '}
              {GUIDE_META.freshnessThresholdDays} days, conflicting notices, and unintegrated live
              records are flagged openly.
            </p>

            <div className="ctig-form-grid">
              <div className="ctig-field">
                <label htmlFor="ctig-filter-tier">Filter by jurisdiction tier</label>
                <select
                  id="ctig-filter-tier"
                  value={sourceTierFilter}
                  onChange={(e) => setSourceTierFilter(e.target.value)}
                >
                  <option value="all">All tiers</option>
                  <option value="central">Central / National</option>
                  <option value="state">State / UT</option>
                  <option value="city">City / Municipal</option>
                </select>
              </div>
              <div className="ctig-field">
                <label htmlFor="ctig-filter-freshness">Filter by verification status</label>
                <select
                  id="ctig-filter-freshness"
                  value={sourceFreshnessFilter}
                  onChange={(e) => setSourceFreshnessFilter(e.target.value)}
                >
                  <option value="all">All statuses</option>
                  <option value="verified">Verified only</option>
                  <option value="needs_review">Outdated, conflicting &amp; unavailable</option>
                </select>
              </div>
            </div>

            {filteredSources.length === 0 ? (
              <EmptyState
                title="No official sources match your filters"
                message="Reset the tier or verification filter to view all authoritative government links."
                actionLabel="Reset filters"
                onAction={() => {
                  setSourceTierFilter('all');
                  setSourceFreshnessFilter('all');
                }}
              />
            ) : (
              <ul className="ctig-list">
                {filteredSources.map((src) => (
                  <li key={src.id} className="ctig-card">
                    <div className="ctig-card__top">
                      <h3>{src.title}</h3>
                      <div className="ctig-badges">
                        <span className="ctig-badge ctig-badge--incomplete">
                          {src.tier.toUpperCase()}
                        </span>
                        <FreshnessBadge freshness={src.freshness} />
                      </div>
                    </div>
                    <p className="ctig-meta">
                      <strong>Authority:</strong> {src.authority} • <strong>Jurisdiction:</strong>{' '}
                      {src.geography}
                    </p>
                    <p className="ctig-meta">
                      <strong>Rule / portal label:</strong> {src.ruleVersion} •{' '}
                      <strong>Last verified:</strong> {src.lastVerifiedAt}
                    </p>
                    <p style={{ margin: '0.35rem 0', lineHeight: 1.5 }}>{src.note}</p>
                    <p className="ctig-field__hint">{src.freshness.reason}</p>
                    {src.safeUrl && (
                      <a
                        href={src.safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ctig-link"
                      >
                        {src.safeUrl}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <footer className="ctig-footer">
          <strong>Privacy &amp; Scope Notice:</strong> All inspection checks and draft generation
          run locally in your browser with zero server uploads. Verify helplines, fee charts,
          contract details, and deadlines directly on your official municipal portal.
        </footer>
      </div>
    </div>
  );
}
