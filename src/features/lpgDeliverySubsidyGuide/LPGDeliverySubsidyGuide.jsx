/**
 * @file LPGDeliverySubsidyGuide.jsx
 * @description Accessible, privacy-safe, source-attributed troubleshooting guide for
 * LPG delivery exceptions, refill booking issues, account validation / e-KYC, and
 * subsidy status checks (#6126).
 *
 * Reuses existing Civic Help Setu design-system primitives (`StandardPageHeader`,
 * `AsyncStateContainer`) and cross-links the existing LPG Connection Transfer &
 * Surrender Guide (`/lpg-connection-transfer-surrender`).
 */

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import StandardPageHeader from '../../components/common/StandardPageHeader';
import { AsyncStateContainer } from '../../components/common/AsyncStatePanel';
import {
  AGENCIES,
  EMERGENCY_SAFETY_GUIDANCE,
  GLOSSARY_TERMS,
  ISSUE_CATEGORIES,
  JURISDICTIONS,
  SOURCE_RECORDS,
  TROUBLESHOOTING_PATHS,
  VERIFICATION_STATUSES,
  VERIFIED_HELPLINES,
  getLocalizedText,
} from './catalog.js';
import {
  addReviewedPublicRecord,
  applyReviewerAction,
  computeJourneyProgress,
  createChronologyEntry,
  filterRecords,
  groupRecordsByJurisdiction,
} from './engine.js';
import { buildSafePrintableSummary, sanitizeExternalUrl } from './privacy.js';
import { clearDraftState, loadDraftState, saveDraftState } from './storage.js';
import './workspace.css';

const STATUS_META = Object.fromEntries(
  VERIFICATION_STATUSES.map((status) => [status.id, status])
);

const DEFAULT_DRAFT = {
  category: 'delivery',
  agency: 'all',
  completedStepIds: [],
  checkedEvidenceIds: [],
  chronology: [],
};

function getInitialOnlineState() {
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') {
    return true;
  }
  return navigator.onLine;
}

export default function LPGDeliverySubsidyGuide({
  initialRecords = SOURCE_RECORDS,
  initialLoadState = 'ready',
  onLoadRecords = null,
  asOfDate = undefined,
  lang = 'en',
  initialRole = 'citizen',
}) {
  const [loadState, setLoadState] = useState(initialLoadState);
  const [loadError, setLoadError] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [records, setRecords] = useState(() => initialRecords);
  const [isOnline, setIsOnline] = useState(getInitialOnlineState);

  const [category, setCategory] = useState(DEFAULT_DRAFT.category);
  const [selectedAgency, setSelectedAgency] = useState(DEFAULT_DRAFT.agency);
  const [completedStepIds, setCompletedStepIds] = useState(DEFAULT_DRAFT.completedStepIds);
  const [checkedEvidenceIds, setCheckedEvidenceIds] = useState(DEFAULT_DRAFT.checkedEvidenceIds);
  const [chronology, setChronology] = useState(DEFAULT_DRAFT.chronology);

  const [draftNotice, setDraftNotice] = useState('');
  const [noteDate, setNoteDate] = useState('');
  const [noteText, setNoteText] = useState('');
  const [noteFeedback, setNoteFeedback] = useState('');
  const [copyFeedback, setCopyFeedback] = useState('');
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  // Filters for jurisdiction-separated source explorer
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [guidanceFilter, setGuidanceFilter] = useState('all');
  const [sourceQuery, setSourceQuery] = useState('');
  const [glossaryQuery, setGlossaryQuery] = useState('');

  // Reviewer audit panel (local demonstration — never modifies live authority records)
  const [actorRole, setActorRole] = useState(initialRole);
  const [reviewRecordId, setReviewRecordId] = useState(initialRecords[0]?.id || '');
  const [reviewNextStatus, setReviewNextStatus] = useState('verified');
  const [reviewNote, setReviewNote] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState('');
  const [newRecId, setNewRecId] = useState('');
  const [newRecTitle, setNewRecTitle] = useState('');
  const [newRecAuthority, setNewRecAuthority] = useState('');
  const [newRecJurisdiction, setNewRecJurisdiction] = useState('state');
  const [newRecUrl, setNewRecUrl] = useState('');
  const [newRecSummary, setNewRecSummary] = useState('');

  // Recover redacted draft after client hydration (keeps SSR deterministic)
  useEffect(() => {
    const { draft, recovered, storageMode, error } = loadDraftState();
    if (error) {
      setDraftNotice(error);
      return;
    }
    if (recovered && draft) {
      if (draft.category && TROUBLESHOOTING_PATHS[draft.category]) setCategory(draft.category);
      if (draft.agency) setSelectedAgency(draft.agency);
      if (Array.isArray(draft.completedStepIds)) setCompletedStepIds(draft.completedStepIds);
      if (Array.isArray(draft.checkedEvidenceIds)) setCheckedEvidenceIds(draft.checkedEvidenceIds);
      if (Array.isArray(draft.chronology)) setChronology(draft.chronology);
      setDraftNotice(`Recovered your saved local draft (${storageMode}).`);
    }
  }, []);

  // Track connectivity for offline guidance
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

  const currentPath = TROUBLESHOOTING_PATHS[category] || TROUBLESHOOTING_PATHS.delivery;
  const currentCategoryMeta = ISSUE_CATEGORIES.find((c) => c.id === category) || ISSUE_CATEGORIES[0];
  const currentAgencyMeta = AGENCIES.find((a) => a.id === selectedAgency) || AGENCIES[0];

  const progress = useMemo(
    () => computeJourneyProgress(currentPath, completedStepIds, checkedEvidenceIds),
    [currentPath, completedStepIds, checkedEvidenceIds]
  );

  const filteredSources = useMemo(
    () =>
      filterRecords(records, {
        category: 'all',
        jurisdiction: jurisdictionFilter,
        agency: selectedAgency === 'all' ? 'all' : selectedAgency,
        status: statusFilter,
        guidanceKind: guidanceFilter,
        query: sourceQuery,
        asOfDate,
      }),
    [records, jurisdictionFilter, selectedAgency, statusFilter, guidanceFilter, sourceQuery, asOfDate]
  );

  const groupedSources = useMemo(
    () => groupRecordsByJurisdiction(filteredSources),
    [filteredSources]
  );

  const activeCategorySources = useMemo(
    () =>
      filterRecords(records, {
        category,
        agency: selectedAgency === 'all' ? 'all' : selectedAgency,
        asOfDate,
      }),
    [records, category, selectedAgency, asOfDate]
  );

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    if (!q) return GLOSSARY_TERMS;
    return GLOSSARY_TERMS.filter(
      (item) => item.term.toLowerCase().includes(q) || item.meaning.toLowerCase().includes(q)
    );
  }, [glossaryQuery]);

  const printableSummary = useMemo(() => {
    const completedStepLabels = currentPath.steps
      .filter((step) => completedStepIds.includes(step.id))
      .map((step) => step.title);
    const evidenceWithState = currentPath.evidence.map((ev) => ({
      ...ev,
      checked: checkedEvidenceIds.includes(ev.id),
    }));
    const jurisdictionLabel =
      jurisdictionFilter === 'all'
        ? 'All jurisdictions (kept separated)'
        : JURISDICTIONS.find((j) => j.id === jurisdictionFilter)?.label || jurisdictionFilter;

    return buildSafePrintableSummary({
      categoryLabel: currentCategoryMeta.label,
      agencyLabel: currentAgencyMeta.label,
      jurisdictionLabel,
      completedSteps: completedStepLabels,
      totalSteps: currentPath.steps.length,
      evidenceItems: evidenceWithState,
      chronology,
      officialSources: activeCategorySources,
      generatedAt: asOfDate || new Date().toISOString().slice(0, 10),
    });
  }, [
    currentPath,
    completedStepIds,
    checkedEvidenceIds,
    jurisdictionFilter,
    currentCategoryMeta,
    currentAgencyMeta,
    chronology,
    activeCategorySources,
    asOfDate,
  ]);

  const persistDraft = (overrides = {}) => {
    const payload = {
      category,
      agency: selectedAgency,
      completedStepIds,
      checkedEvidenceIds,
      chronology,
      ...overrides,
    };
    const result = saveDraftState(payload);
    if (result.saved) {
      setDraftNotice(
        result.error || `Draft saved locally (${result.storageMode}). Only redacted notes are stored.`
      );
    } else {
      setDraftNotice(result.error || 'Could not save draft.');
    }
  };

  const handleSelectCategory = (nextCategory) => {
    setCategory(nextCategory);
    persistDraft({ category: nextCategory });
    const label = ISSUE_CATEGORIES.find((c) => c.id === nextCategory)?.label || nextCategory;
    setLiveAnnouncement(`Switched troubleshooting path to ${label}.`);
  };

  const handleToggleStep = (stepId) => {
    const next = completedStepIds.includes(stepId)
      ? completedStepIds.filter((id) => id !== stepId)
      : [...completedStepIds, stepId];
    setCompletedStepIds(next);
    persistDraft({ completedStepIds: next });
  };

  const handleToggleEvidence = (evId) => {
    const next = checkedEvidenceIds.includes(evId)
      ? checkedEvidenceIds.filter((id) => id !== evId)
      : [...checkedEvidenceIds, evId];
    setCheckedEvidenceIds(next);
    persistDraft({ checkedEvidenceIds: next });
  };

  const handleAddNote = (event) => {
    event.preventDefault();
    const result = createChronologyEntry({ date: noteDate, note: noteText, category });
    if (!result.ok) {
      setNoteFeedback(result.error);
      return;
    }
    const nextChronology = [result.entry, ...chronology];
    setChronology(nextChronology);
    setNoteText('');
    setNoteDate('');
    const redactionMsg =
      result.redactedCount > 0
        ? ` Added as a user-entered note. ${result.redactedCount} sensitive item(s) automatically redacted.`
        : ' Added as a user-entered note (NOT official case status).';
    setNoteFeedback(redactionMsg.trim());
    setLiveAnnouncement(redactionMsg.trim());
    persistDraft({ chronology: nextChronology });
  };

  const handleRemoveNote = (noteId) => {
    const nextChronology = chronology.filter((item) => item.id !== noteId);
    setChronology(nextChronology);
    persistDraft({ chronology: nextChronology });
    setLiveAnnouncement('Removed user-entered note from local draft.');
  };

  const handleClearDraft = () => {
    clearDraftState();
    setCompletedStepIds([]);
    setCheckedEvidenceIds([]);
    setChronology([]);
    setSelectedAgency('all');
    setNoteFeedback('');
    setDraftNotice('Local draft cleared.');
    setLiveAnnouncement('Local draft cleared.');
  };

  const handleCopySummary = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(printableSummary);
        setCopyFeedback('Safe redacted summary copied to clipboard.');
        setLiveAnnouncement('Safe redacted summary copied to clipboard.');
      } else {
        setCopyFeedback('Clipboard unavailable in this browser. Select the text box below to copy manually.');
      }
    } catch {
      setCopyFeedback('Could not copy automatically. Select the text box below to copy manually.');
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleRetryLoad = async () => {
    setLoadState('loading');
    setLoadError('');
    setRetryCount((count) => count + 1);
    if (typeof onLoadRecords === 'function') {
      try {
        const fetched = await onLoadRecords();
        if (!Array.isArray(fetched) || fetched.length === 0) {
          setRecords([]);
          setLoadState('empty');
        } else {
          setRecords(fetched);
          setLoadState('ready');
        }
      } catch (err) {
        setLoadError(err?.message || 'Unable to load source records right now.');
        setLoadState('error');
      }
      return;
    }
    setRecords(initialRecords);
    setLoadState(initialRecords.length > 0 ? 'ready' : 'empty');
  };

  const handleResetSourceFilters = () => {
    setJurisdictionFilter('all');
    setStatusFilter('all');
    setGuidanceFilter('all');
    setSelectedAgency('all');
    setSourceQuery('');
  };

  const handleReviewStatusSubmit = (event) => {
    event.preventDefault();
    const res = applyReviewerAction(
      records,
      {
        recordId: reviewRecordId,
        nextStatus: reviewNextStatus,
        reviewerNote: reviewNote,
        timestamp: asOfDate || new Date().toISOString().slice(0, 10),
      },
      { role: actorRole }
    );
    if (!res.ok) {
      setReviewFeedback(res.error);
      setLiveAnnouncement(res.error);
      return;
    }
    setRecords(res.records);
    setReviewNote('');
    const msg = `Updated "${res.record.title}" to ${res.record.verificationStatus} (v${res.record.version}). Local audit entry recorded.`;
    setReviewFeedback(msg);
    setLiveAnnouncement(msg);
  };

  const handleAddRecordSubmit = (event) => {
    event.preventDefault();
    const res = addReviewedPublicRecord(
      records,
      {
        id: newRecId.trim(),
        title: newRecTitle.trim(),
        category,
        issuingAuthority: newRecAuthority.trim(),
        jurisdiction: newRecJurisdiction,
        jurisdictionLabel:
          JURISDICTIONS.find((j) => j.id === newRecJurisdiction)?.label || newRecJurisdiction,
        agencyCode: 'regulator',
        sourceTitle: newRecTitle.trim(),
        sourceUrl: newRecUrl.trim(),
        publicationDate: null,
        effectiveDate: null,
        lastVerifiedAt: asOfDate || new Date().toISOString().slice(0, 10),
        nextReviewDate: null,
        verificationStatus: 'pending_review',
        guidanceKind: 'verified_source',
        summary: newRecSummary.trim(),
        reviewerNotes: 'Submitted via local review check.',
      },
      { role: actorRole },
      { asOfDate: asOfDate || new Date().toISOString().slice(0, 10) }
    );
    if (!res.ok) {
      setReviewFeedback(res.error);
      setLiveAnnouncement(res.error);
      return;
    }
    setRecords(res.records);
    setNewRecId('');
    setNewRecTitle('');
    setNewRecAuthority('');
    setNewRecUrl('');
    setNewRecSummary('');
    setReviewFeedback(`Added validated record "${res.record.id}" locally with audit history.`);
  };

  return (
    <main className="lpg-guide" id="lpg-guide-main">
      <a className="lpg-skip-link" href="#lpg-journey-section">
        Skip to troubleshooting checklist
      </a>

      <div className="lpg-sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      <StandardPageHeader
        eyebrow={getLocalizedText(lang, 'eyebrow')}
        title={getLocalizedText(lang, 'title')}
        subtitle={getLocalizedText(lang, 'subtitle')}
        badgeText="Independent Guide"
        badgeType="warning"
        align="left"
        style={{ marginBottom: '1.25rem' }}
      />

      {/* Safety-first gas leak notice BEFORE any lookup or troubleshooting controls */}
      <section className="lpg-emergency" aria-labelledby="lpg-emergency-heading" role="alert">
        <h2 id="lpg-emergency-heading">{EMERGENCY_SAFETY_GUIDANCE.title}</h2>
        <ul>
          {EMERGENCY_SAFETY_GUIDANCE.actions.map((action) => (
            <li key={action}>{action}</li>
          ))}
        </ul>
        <div className="lpg-emergency__helplines">
          <span className="lpg-helpline-chip">LPG Leak: {EMERGENCY_SAFETY_GUIDANCE.helplinePrimary}</span>
          <span className="lpg-helpline-chip">Emergency: {EMERGENCY_SAFETY_GUIDANCE.helplineEmergency}</span>
        </div>
        <p className="lpg-small" style={{ color: '#7f1d1d', marginTop: '0.5rem' }}>
          {EMERGENCY_SAFETY_GUIDANCE.sourceNote}
        </p>
      </section>

      {!isOnline && (
        <section className="lpg-banner lpg-banner--offline" role="status" aria-live="polite">
          <strong>Offline mode:</strong>
          <p>{getLocalizedText(lang, 'offlineNotice')}</p>
        </section>
      )}

      <section className="lpg-banner" aria-labelledby="lpg-disclaimer-heading">
        <strong id="lpg-disclaimer-heading">{getLocalizedText(lang, 'disclaimerTitle')}</strong>
        <p>{getLocalizedText(lang, 'disclaimerBody')}</p>
        <Link className="lpg-related-link" to="/lpg-connection-transfer-surrender">
          {getLocalizedText(lang, 'relatedLinkLabel')}
        </Link>
      </section>

      <section className="lpg-banner lpg-banner--info" aria-label="Privacy and data minimization notice">
        <strong>Privacy &amp; data minimization</strong>
        <p>{getLocalizedText(lang, 'privacyNotice')}</p>
      </section>

      {/* Step 1: Issue Category Selector */}
      <section className="lpg-card" aria-labelledby="lpg-category-heading">
        <h2 id="lpg-category-heading">1. What kind of LPG issue are you troubleshooting?</h2>
        <p className="lpg-muted">
          Choose one category to separate delivery, booking, account validation (e-KYC), and subsidy problems.
        </p>
        <div className="lpg-category-grid" role="group" aria-label="LPG issue categories">
          {ISSUE_CATEGORIES.map((item) => (
            <button
              key={item.id}
              type="button"
              className="lpg-category-btn"
              aria-pressed={category === item.id}
              onClick={() => handleSelectCategory(item.id)}
            >
              <span className="lpg-category-btn__label">{item.label}</span>
              <span className="lpg-category-btn__desc">{item.summary}</span>
            </button>
          ))}
        </div>

        <div className="lpg-field" style={{ maxWidth: '340px', marginTop: '1rem', marginBottom: 0 }}>
          <label htmlFor="lpg-agency-select">Oil marketing company (agency scope)</label>
          <select
            id="lpg-agency-select"
            value={selectedAgency}
            onChange={(event) => {
              const nextAgency = event.target.value;
              setSelectedAgency(nextAgency);
              persistDraft({ agency: nextAgency });
            }}
          >
            {AGENCIES.map((agency) => (
              <option key={agency.id} value={agency.id}>
                {agency.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Step 2: Guided Citizen Journey */}
      <section className="lpg-card" id="lpg-journey-section" aria-labelledby="lpg-journey-heading">
        <h2 id="lpg-journey-heading">2. {currentPath.title}</h2>
        <p className="lpg-muted">{currentPath.intro}</p>

        <div className="lpg-banner lpg-banner--info">
          <strong>Official next step:</strong>
          <p>{currentPath.officialNextStep}</p>
        </div>

        <div className="lpg-progress">
          <div className="lpg-progress__meta">
            <span>
              Checklist progress: {progress.completedSteps}/{progress.totalSteps} steps ({progress.stepPercent}%)
            </span>
            <span>
              Evidence ready: {progress.requiredEvidenceDone}/{progress.requiredEvidenceTotal} required ·{' '}
              {progress.optionalEvidenceDone}/{progress.optionalEvidenceTotal} optional
            </span>
          </div>
          <div
            className="lpg-progress__track"
            role="progressbar"
            aria-label="Troubleshooting step completion"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.stepPercent}
          >
            <div className="lpg-progress__fill" style={{ width: `${progress.stepPercent}%` }} />
          </div>
          {progress.nextStep && (
            <p className="lpg-small" style={{ marginTop: '0.45rem', marginBottom: 0 }}>
              <strong>Next recommended check:</strong> {progress.nextStep.title}
            </p>
          )}
        </div>

        <div className="lpg-grid-2">
          <div>
            <h3>Plain-language steps</h3>
            <ul className="lpg-checklist">
              {currentPath.steps.map((step, index) => {
                const checked = completedStepIds.includes(step.id);
                return (
                  <li key={step.id} className="lpg-checklist__item">
                    <label className="lpg-checklist__label">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleStep(step.id)}
                      />
                      <span>
                        <strong>
                          Step {index + 1}: {step.title}
                        </strong>
                        <br />
                        <span className="lpg-small">{step.detail}</span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <h3>Evidence checklist (required vs optional)</h3>
            <p className="lpg-small">
              Keep documents offline for the authorised distributor or official app. Do not upload originals here.
            </p>
            <ul className="lpg-checklist">
              {currentPath.evidence.map((ev) => {
                const checked = checkedEvidenceIds.includes(ev.id);
                return (
                  <li key={ev.id} className="lpg-checklist__item">
                    <label className="lpg-checklist__label">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleEvidence(ev.id)}
                      />
                      <span>
                        <span
                          className={`lpg-badge ${ev.required ? 'lpg-badge--required' : 'lpg-badge--optional'}`}
                        >
                          {ev.required ? 'Required' : 'Optional'}
                        </span>{' '}
                        {ev.label}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <div className="lpg-actions lpg-no-print">
          <button type="button" className="lpg-btn lpg-btn--secondary" onClick={handleClearDraft}>
            Clear saved local draft
          </button>
          {draftNotice && (
            <span className="lpg-status-line" role="status">
              {draftNotice}
            </span>
          )}
        </div>
      </section>

      {/* Step 3: User-entered Evidence Chronology */}
      <section className="lpg-card" aria-labelledby="lpg-chronology-heading">
        <div className="lpg-badges">
          <span className="lpg-badge lpg-badge--user">{getLocalizedText(lang, 'userNoteBadge')}</span>
        </div>
        <h2 id="lpg-chronology-heading">3. Personal evidence chronology (local draft only)</h2>
        <p className="lpg-muted">
          Notes you add here stay in your local browser draft and are never sent to any government office or oil company.
          They are personal notes — never official case status.
        </p>

        <form onSubmit={handleAddNote} className="lpg-no-print">
          <div className="lpg-grid-2">
            <div className="lpg-field">
              <label htmlFor="lpg-note-date">Event date (optional)</label>
              <input
                id="lpg-note-date"
                type="date"
                value={noteDate}
                onChange={(event) => setNoteDate(event.target.value)}
              />
            </div>
            <div className="lpg-field">
              <label htmlFor="lpg-note-text">Non-sensitive note</label>
              <textarea
                id="lpg-note-text"
                maxLength={600}
                value={noteText}
                onChange={(event) => setNoteText(event.target.value)}
                placeholder="Example: Distributor said delivery delayed due to vehicle issue. Do NOT enter OTPs, Aadhaar, LPG ID, phone, or bank details."
              />
            </div>
          </div>
          <div className="lpg-actions">
            <button type="submit" className="lpg-btn">
              Add user-entered note
            </button>
            {noteFeedback && (
              <span className="lpg-status-line" role="status">
                {noteFeedback}
              </span>
            )}
          </div>
        </form>

        {chronology.length === 0 ? (
          <p className="lpg-small" style={{ marginTop: '0.75rem' }}>
            No user-entered notes added yet.
          </p>
        ) : (
          <ul className="lpg-note-list">
            {chronology.map((entry) => (
              <li key={entry.id} className="lpg-note-item">
                <div className="lpg-badges">
                  <span className="lpg-badge lpg-badge--user">User-entered note — NOT official status</span>
                  <span className="lpg-badge lpg-badge--unverified">
                    {entry.date || 'Date not set'}
                  </span>
                </div>
                <p style={{ margin: '0.35rem 0' }}>{entry.note}</p>
                <button
                  type="button"
                  className="lpg-btn lpg-btn--danger lpg-no-print"
                  style={{ minHeight: '36px', padding: '0.3rem 0.7rem', fontSize: '0.84rem' }}
                  onClick={() => handleRemoveNote(entry.id)}
                >
                  Remove note
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Step 4: Printable & Copyable Summary */}
      <section className="lpg-card" aria-labelledby="lpg-summary-heading">
        <h2 id="lpg-summary-heading">4. Printable redacted summary</h2>
        <p className="lpg-muted">
          Use this privacy-safe checklist when visiting your distributor or calling an official helpline.
        </p>
        <div className="lpg-summary-box" role="region" aria-label="Printable redacted summary text">
          {printableSummary}
        </div>
        <div className="lpg-actions lpg-no-print">
          <button type="button" className="lpg-btn" onClick={handlePrint}>
            Print summary
          </button>
          <button type="button" className="lpg-btn lpg-btn--secondary" onClick={handleCopySummary}>
            Copy safe summary
          </button>
          {copyFeedback && (
            <span className="lpg-status-line" role="status">
              {copyFeedback}
            </span>
          )}
        </div>
      </section>

      {/* Step 5: Published Official Helplines */}
      <section className="lpg-card" aria-labelledby="lpg-helplines-heading">
        <h2 id="lpg-helplines-heading">5. Published central LPG &amp; PMUY helplines</h2>
        <p className="lpg-muted">
          Only helplines read from verified repository sources are listed. Agency-specific complaint numbers vary by OMC and should be checked directly in your official app/portal.
        </p>
        <ul className="lpg-checklist">
          {VERIFIED_HELPLINES.map((hl) => {
            const safeUrl = sanitizeExternalUrl(hl.sourceUrl);
            const meta = STATUS_META[hl.verificationStatus] || STATUS_META.pending_review;
            return (
              <li key={`${hl.number}-${hl.label}`} className="lpg-checklist__item">
                <div className="lpg-badges">
                  <span className={`lpg-badge lpg-badge--${meta.tone}`}>{meta.label}</span>
                  <span className="lpg-badge lpg-badge--jurisdiction">National</span>
                </div>
                <strong>{hl.number}</strong> — {hl.label}
                <div className="lpg-small">
                  Authority: {hl.issuingAuthority} · Last verified: {hl.lastVerifiedAt}
                  {safeUrl && (
                    <>
                      {' '}
                      ·{' '}
                      <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                        Open source page
                      </a>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Step 6: Jurisdiction-Separated Source & Provenance Explorer */}
      <section className="lpg-card" aria-labelledby="lpg-sources-heading">
        <h2 id="lpg-sources-heading">6. Source provenance &amp; jurisdiction-separated rules</h2>
        <p className="lpg-muted">
          National, state, district, municipal, and agency-specific (OMC) rules are kept strictly separate.
          Superseded, conflicting, incomplete, unavailable, and stale records are flagged instead of hidden.
        </p>

        <div className="lpg-filters lpg-no-print">
          <div className="lpg-field">
            <label htmlFor="lpg-filter-jurisdiction">Jurisdiction level</label>
            <select
              id="lpg-filter-jurisdiction"
              value={jurisdictionFilter}
              onChange={(event) => setJurisdictionFilter(event.target.value)}
            >
              <option value="all">All jurisdictions</option>
              {JURISDICTIONS.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.label}
                </option>
              ))}
            </select>
          </div>
          <div className="lpg-field">
            <label htmlFor="lpg-filter-status">Verification status</label>
            <select
              id="lpg-filter-status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="all">All statuses</option>
              {VERIFICATION_STATUSES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div className="lpg-field">
            <label htmlFor="lpg-filter-guidance">Source type</label>
            <select
              id="lpg-filter-guidance"
              value={guidanceFilter}
              onChange={(event) => setGuidanceFilter(event.target.value)}
            >
              <option value="all">Sources &amp; general guidance</option>
              <option value="verified_source">Published source records only</option>
              <option value="general_guidance">General guidance only</option>
            </select>
          </div>
          <div className="lpg-field">
            <label htmlFor="lpg-filter-query">Search records</label>
            <input
              id="lpg-filter-query"
              type="search"
              value={sourceQuery}
              onChange={(event) => setSourceQuery(event.target.value)}
              placeholder="e.g., NPCI, e-KYC, Indane"
            />
          </div>
        </div>

        <AsyncStateContainer
          status={loadState === 'ready' && groupedSources.length === 0 ? 'empty' : loadState}
          loadingProps={{
            title: 'Loading LPG source records',
            message: 'Checking jurisdiction labels and verification timestamps...',
          }}
          emptyProps={{
            title: 'No matching source records',
            message: 'No records match your current filters. Reset filters to inspect all national, state, district, municipal, and agency records.',
            actionLabel: 'Reset source filters',
            onAction: handleResetSourceFilters,
          }}
          errorProps={{
            title: 'Unable to load LPG source records',
            message: loadError || 'Source data could not be loaded right now.',
            onRetry: handleRetryLoad,
            retryCount,
            fallbackContent: (
              <p className="lpg-small">
                Your local checklist and emergency gas-leak helpline (1906 / 112) remain usable.
              </p>
            ),
          }}
        >
          {groupedSources.map((group) => (
            <div key={group.id} className="lpg-jurisdiction-group">
              <h3>{group.label}</h3>
              {group.records.map((rec) => {
                const statusMeta =
                  STATUS_META[rec.freshness.effectiveStatus] || STATUS_META.unverified;
                const safeUrl = sanitizeExternalUrl(rec.sourceUrl);
                return (
                  <article key={rec.id} className="lpg-record">
                    <div className="lpg-badges">
                      <span className={`lpg-badge lpg-badge--${statusMeta.tone}`}>
                        {statusMeta.label}
                      </span>
                      <span className="lpg-badge lpg-badge--jurisdiction">
                        {rec.jurisdictionLabel || rec.jurisdiction}
                      </span>
                      <span className="lpg-badge lpg-badge--unverified">
                        {rec.guidanceKind === 'general_guidance'
                          ? getLocalizedText(lang, 'generalGuidanceBadge')
                          : getLocalizedText(lang, 'officialSourceBadge')}
                      </span>
                      <span className="lpg-badge lpg-badge--optional">v{rec.version || 1}</span>
                    </div>

                    <h3>{rec.title}</h3>
                    <p style={{ margin: '0.35rem 0' }}>{rec.summary}</p>

                    {rec.conflictNote && (
                      <p className="lpg-error-text" style={{ margin: '0.35rem 0' }}>
                        Conflict flagged: {rec.conflictNote}
                      </p>
                    )}

                    <div className="lpg-record__meta">
                      <span>
                        <strong>Issuing authority:</strong> {rec.issuingAuthority}
                      </span>
                      <span>
                        <strong>Publication / effective:</strong>{' '}
                        {rec.publicationDate || rec.effectiveDate || 'Not printed / unavailable'}
                      </span>
                      <span>
                        <strong>Last verified:</strong> {rec.lastVerifiedAt || 'Not verified'}
                      </span>
                      <span>
                        <strong>Freshness check:</strong> {rec.freshness.reason}
                      </span>
                    </div>

                    <div className="lpg-small">
                      <strong>Source:</strong>{' '}
                      {safeUrl ? (
                        <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                          {rec.sourceTitle || safeUrl}
                        </a>
                      ) : (
                        <span>{rec.sourceTitle || 'Source URL unavailable / not yet verified'}</span>
                      )}
                    </div>

                    {rec.reviewerNotes && (
                      <p className="lpg-small" style={{ marginTop: '0.4rem' }}>
                        <strong>Reviewer note:</strong> {rec.reviewerNotes}
                      </p>
                    )}

                    {Array.isArray(rec.amendmentHistory) && rec.amendmentHistory.length > 0 && (
                      <details className="lpg-details">
                        <summary>Version &amp; amendment history ({rec.amendmentHistory.length})</summary>
                        <ul className="lpg-history-list">
                          {rec.amendmentHistory.map((h, idx) => (
                            <li key={`${rec.id}-h-${idx}`}>
                              <strong>v{h.version}</strong> ({h.at}, {h.actorRole}) — {h.action}:{' '}
                              {h.previousStatus || 'new'} → {h.nextStatus}. {h.note}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </article>
                );
              })}
            </div>
          ))}
        </AsyncStateContainer>
      </section>

      {/* Step 7: Permission-Gated Reviewer Audit Panel */}
      <section className="lpg-card lpg-no-print" aria-labelledby="lpg-reviewer-heading">
        <h2 id="lpg-reviewer-heading">7. Record review &amp; audit controls (role-gated demo)</h2>
        <p className="lpg-muted">
          Citizens view public records read-only. Reviewer/maintainer controls enforce permission checks,
          validation, duplicate detection, note redaction, and auditable version history locally in this browser session
          (nothing is pushed to any live government database).
        </p>

        <div className="lpg-field" style={{ maxWidth: '280px' }}>
          <label htmlFor="lpg-role-select">Active view role</label>
          <select
            id="lpg-role-select"
            value={actorRole}
            onChange={(event) => {
              setActorRole(event.target.value);
              setReviewFeedback('');
            }}
          >
            <option value="citizen">Citizen (read-only public records)</option>
            <option value="reviewer">Reviewer (local audit demo)</option>
            <option value="maintainer">Maintainer (local audit demo)</option>
          </select>
        </div>

        <details className="lpg-details">
          <summary>Review an existing source record or test duplicate/validation checks</summary>
          <div style={{ marginTop: '0.75rem' }}>
            <form onSubmit={handleReviewStatusSubmit}>
              <div className="lpg-grid-2">
                <div className="lpg-field">
                  <label htmlFor="lpg-review-record">Record to review</label>
                  <select
                    id="lpg-review-record"
                    value={reviewRecordId}
                    onChange={(event) => setReviewRecordId(event.target.value)}
                  >
                    {records.map((rec) => (
                      <option key={rec.id} value={rec.id}>
                        {rec.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="lpg-field">
                  <label htmlFor="lpg-review-status">New verification status</label>
                  <select
                    id="lpg-review-status"
                    value={reviewNextStatus}
                    onChange={(event) => setReviewNextStatus(event.target.value)}
                  >
                    {VERIFICATION_STATUSES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="lpg-field">
                <label htmlFor="lpg-review-note">Reviewer note (required, auto-redacted)</label>
                <input
                  id="lpg-review-note"
                  value={reviewNote}
                  onChange={(event) => setReviewNote(event.target.value)}
                  placeholder="Explain source check or reason for status change"
                />
              </div>
              <button type="submit" className="lpg-btn">
                Record review decision
              </button>
            </form>

            <hr style={{ margin: '1rem 0', borderColor: '#cbd5e1' }} />

            <form onSubmit={handleAddRecordSubmit}>
              <h3>Add validated public source record (duplicate-checked)</h3>
              <div className="lpg-grid-2">
                <div className="lpg-field">
                  <label htmlFor="lpg-new-id">Record ID</label>
                  <input
                    id="lpg-new-id"
                    value={newRecId}
                    onChange={(event) => setNewRecId(event.target.value)}
                    placeholder="e.g., src-state-mh-lpg-circular"
                  />
                </div>
                <div className="lpg-field">
                  <label htmlFor="lpg-new-title">Title</label>
                  <input
                    id="lpg-new-title"
                    value={newRecTitle}
                    onChange={(event) => setNewRecTitle(event.target.value)}
                  />
                </div>
                <div className="lpg-field">
                  <label htmlFor="lpg-new-authority">Issuing authority</label>
                  <input
                    id="lpg-new-authority"
                    value={newRecAuthority}
                    onChange={(event) => setNewRecAuthority(event.target.value)}
                  />
                </div>
                <div className="lpg-field">
                  <label htmlFor="lpg-new-jurisdiction">Jurisdiction</label>
                  <select
                    id="lpg-new-jurisdiction"
                    value={newRecJurisdiction}
                    onChange={(event) => setNewRecJurisdiction(event.target.value)}
                  >
                    {JURISDICTIONS.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="lpg-field">
                  <label htmlFor="lpg-new-url">Official HTTPS source URL</label>
                  <input
                    id="lpg-new-url"
                    type="url"
                    value={newRecUrl}
                    onChange={(event) => setNewRecUrl(event.target.value)}
                    placeholder="https://..."
                  />
                </div>
                <div className="lpg-field">
                  <label htmlFor="lpg-new-summary">Plain-language summary</label>
                  <input
                    id="lpg-new-summary"
                    value={newRecSummary}
                    onChange={(event) => setNewRecSummary(event.target.value)}
                  />
                </div>
              </div>
              <button type="submit" className="lpg-btn lpg-btn--secondary">
                Validate &amp; add record
              </button>
            </form>

            {reviewFeedback && (
              <p className="lpg-status-line" role="status">
                {reviewFeedback}
              </p>
            )}
          </div>
        </details>
      </section>

      {/* Step 8: Plain-language Glossary */}
      <section className="lpg-card" aria-labelledby="lpg-glossary-heading">
        <h2 id="lpg-glossary-heading">8. Plain-language guide to official LPG terms</h2>
        <div className="lpg-field lpg-no-print" style={{ maxWidth: '360px' }}>
          <label htmlFor="lpg-glossary-search">Filter terms</label>
          <input
            id="lpg-glossary-search"
            type="search"
            value={glossaryQuery}
            onChange={(event) => setGlossaryQuery(event.target.value)}
            placeholder="e.g., NPCI, DAC, PAHAL"
          />
        </div>
        {filteredGlossary.length === 0 ? (
          <p className="lpg-small">No glossary terms match your search.</p>
        ) : (
          <dl className="lpg-glossary-grid">
            {filteredGlossary.map((item) => (
              <div key={item.term} className="lpg-glossary-item">
                <dt>{item.term}</dt>
                <dd>{item.meaning}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    </main>
  );
}
