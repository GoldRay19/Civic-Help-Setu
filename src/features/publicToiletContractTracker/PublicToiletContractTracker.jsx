/**
 * @file PublicToiletContractTracker.jsx
 * @description Responsive, accessible, jurisdiction-aware workflow for the
 * Public Toilet Maintenance Contract and Service Quality Complaint Tracker (#7327).
 * Information and local follow-up aid only — no government affiliation or live status.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  COMPLAINT_CATEGORIES,
  FACILITY_OWNERSHIP_OPTIONS,
  GUIDE_META,
  JURISDICTION_PROFILES,
  TIER_OPTIONS,
} from './catalog.js';
import {
  buildEvidenceChecklist,
  buildExportJson,
  buildExportText,
  resolveComplaintRouting,
} from './engine.js';
import { safeHttpUrl } from './privacy.js';
import { clearTrackerState, loadTrackerState, saveTrackerState } from './storage.js';
import {
  ContractDisclosurePanel,
  CorrectionReportPanel,
  EscalationPanel,
  EvidenceChecklistPanel,
  FollowUpHistoryPanel,
  GlossaryPanel,
  ProvenanceBox,
  SourcesPanel,
  StatusBadge,
} from './TrackerPanels.jsx';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'contract',
  'evidence',
  'history',
  'escalation',
  'sources',
  'correction',
  'glossary',
];

function downloadTextFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function PublicToiletContractTracker({ initialViewState = 'ready' }) {
  const savedInitial = useMemo(() => loadTrackerState(), []);

  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('route');
  const [viewState, setViewState] = useState(initialViewState);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );

  const [jurisdictionId, setJurisdictionId] = useState(
    savedInitial?.jurisdictionId || 'national_central'
  );
  const [ownershipId, setOwnershipId] = useState(
    savedInitial?.ownershipId || 'municipal_public'
  );
  const [categoryId, setCategoryId] = useState(
    savedInitial?.categoryId || 'unusable_facility'
  );
  const [tierId, setTierId] = useState(savedInitial?.tierId || 'city');
  const [firstReportedDate, setFirstReportedDate] = useState(
    savedInitial?.firstReportedDate || ''
  );

  const [checkedEvidenceIds, setCheckedEvidenceIds] = useState(
    savedInitial?.checkedEvidenceIds || []
  );
  const [disclosureStates, setDisclosureStates] = useState(
    savedInitial?.disclosureStates || {}
  );
  const [followUpHistory, setFollowUpHistory] = useState(
    savedInitial?.followUpHistory || []
  );

  const [consentGiven, setConsentGiven] = useState(Boolean(savedInitial?.consentGiven));
  const [storageStatus, setStorageStatus] = useState(
    savedInitial?.consentGiven ? 'saved_local' : 'off'
  );
  const [announcement, setAnnouncement] = useState('');

  const tabRefs = useRef([]);
  const copy = useMemo(() => getCopy(lang), [lang]);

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

  const currentSnapshot = useMemo(
    () => ({
      jurisdictionId,
      ownershipId,
      categoryId,
      tierId,
      firstReportedDate,
      checkedEvidenceIds,
      disclosureStates,
      followUpHistory,
    }),
    [
      jurisdictionId,
      ownershipId,
      categoryId,
      tierId,
      firstReportedDate,
      checkedEvidenceIds,
      disclosureStates,
      followUpHistory,
    ]
  );

  useEffect(() => {
    if (!consentGiven) return;
    const result = saveTrackerState(currentSnapshot, { consentGiven: true });
    if (result.saved) {
      setStorageStatus(result.storageMode === 'memory' ? 'saved_memory' : 'saved_local');
    }
  }, [consentGiven, currentSnapshot]);

  const routing = useMemo(
    () =>
      resolveComplaintRouting({
        jurisdictionId,
        ownershipId,
        categoryId,
        tierId,
      }),
    [jurisdictionId, ownershipId, categoryId, tierId]
  );

  const evidenceItems = useMemo(
    () => buildEvidenceChecklist({ categoryId, ownershipId }),
    [categoryId, ownershipId]
  );

  function handleTabKeyDown(e, index) {
    let nextIndex;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = TAB_KEYS.length - 1;
    else return;

    e.preventDefault();
    const nextKey = TAB_KEYS[nextIndex];
    setActiveTab(nextKey);
    const btn = tabRefs.current[nextIndex];
    if (btn && typeof btn.focus === 'function') btn.focus();
  }

  function handleToggleEvidence(id) {
    setCheckedEvidenceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleUpdateDisclosure(fieldId, value) {
    setDisclosureStates((prev) => ({ ...prev, [fieldId]: value }));
  }

  function handleAddFollowUp(entry) {
    setFollowUpHistory((prev) => [entry, ...prev]);
    setAnnouncement('Local follow-up entry recorded.');
  }

  function handleDeleteFollowUp(entryId) {
    setFollowUpHistory((prev) => prev.filter((item) => item.id !== entryId));
    setAnnouncement('Local follow-up entry removed.');
  }

  function handleConsentToggle(checked) {
    setConsentGiven(checked);
    if (!checked) {
      clearTrackerState();
      setStorageStatus('off');
      setAnnouncement('Consent withdrawn and local draft data purged.');
    } else {
      const res = saveTrackerState(currentSnapshot, { consentGiven: true });
      setStorageStatus(res.storageMode === 'memory' ? 'saved_memory' : 'saved_local');
      setAnnouncement('Local browser storage enabled with automatic redaction.');
    }
  }

  function handleWithdrawAndPurge() {
    clearTrackerState();
    setConsentGiven(false);
    setStorageStatus('off');
    setCheckedEvidenceIds([]);
    setDisclosureStates({});
    setFollowUpHistory([]);
    setFirstReportedDate('');
    setAnnouncement('All local tracker data purged from this browser.');
  }

  function handleExportTxt() {
    downloadTextFile(
      'public-toilet-tracker-summary.txt',
      buildExportText(currentSnapshot),
      'text/plain;charset=utf-8'
    );
  }

  function handleExportJson() {
    downloadTextFile(
      'public-toilet-tracker-summary.json',
      buildExportJson(currentSnapshot),
      'application/json;charset=utf-8'
    );
  }

  return (
    <div className="ptct-shell">
      <a href="#ptct-main" className="ptct-skip-link">
        {copy.skipLink}
      </a>

      <div className="ptct-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Public Toilet Contract & Complaint Tracker' },
          ]}
          title={copy.title}
          subtitle={copy.subtitle}
        >
          <div className="ptct-header-controls">
            <label htmlFor="ptct-lang" className="ptct-inline-label">
              {copy.languageLabel}
            </label>
            <select
              id="ptct-lang"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>

            <label htmlFor="ptct-view-state" className="ptct-inline-label">
              {copy.simulateStateLabel}
            </label>
            <select
              id="ptct-view-state"
              value={viewState}
              onChange={(e) => setViewState(e.target.value)}
            >
              <option value="ready">Ready</option>
              <option value="loading">Loading</option>
              <option value="empty">Empty</option>
              <option value="error">Error</option>
            </select>
          </div>
        </StandardPageHeader>

        {!isOnline && (
          <div className="ptct-notice ptct-notice--warning" role="status" aria-live="polite">
            {copy.offlineBanner}
          </div>
        )}

        <div className="ptct-notice ptct-notice--disclaimer" role="note" aria-label={copy.disclaimerHeading}>
          <strong>{copy.disclaimerHeading}:</strong> {copy.disclaimerBody}
        </div>

        <div className="sr-only" aria-live="polite" role="status">
          {announcement}
        </div>

        <main id="ptct-main">
          {viewState === 'loading' && (
            <LoadingState
              title={copy.states.loadingTitle}
              message={copy.states.loadingMessage}
            />
          )}

          {viewState === 'empty' && (
            <EmptyState
              title={copy.states.emptyTitle}
              message={copy.states.emptyMessage}
              actionLabel={copy.states.resetBtn}
              onAction={() => setViewState('ready')}
              provenanceNote={`Reference date: ${GUIDE_META.referenceDate} · Local browser guide only`}
            />
          )}

          {viewState === 'error' && (
            <ErrorState
              title={copy.states.errorTitle}
              message={copy.states.errorMessage}
              errorCode="PTCT_LOCAL_VIEW"
              onRetry={() => setViewState('ready')}
              retryLabel={copy.states.resetBtn}
            />
          )}

          {viewState === 'ready' && (
            <>
              <div
                className="ptct-tablist"
                role="tablist"
                aria-label="Tracker workflow sections"
              >
                {TAB_KEYS.map((key, idx) => {
                  const selected = activeTab === key;
                  return (
                    <button
                      key={key}
                      ref={(el) => {
                        tabRefs.current[idx] = el;
                      }}
                      id={`ptct-tab-${key}`}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-controls={`ptct-tabpanel-${key}`}
                      tabIndex={selected ? 0 : -1}
                      className={`ptct-tab${selected ? ' ptct-tab--active' : ''}`}
                      onClick={() => setActiveTab(key)}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    >
                      {copy.tabs[key]}
                    </button>
                  );
                })}
              </div>

              <div
                id={`ptct-tabpanel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`ptct-tab-${activeTab}`}
              >
                {activeTab === 'route' && (
                  <section className="ptct-panel" aria-labelledby="ptct-route-heading">
                    <div className="ptct-panel__header">
                      <h2 id="ptct-route-heading">City-Level Routing &amp; Responsible Agency</h2>
                      <StatusBadge
                        state={routing.freshness.effectiveState}
                        label={routing.freshness.badge}
                      />
                    </div>

                    <div className="ptct-form-grid">
                      <div className="ptct-field">
                        <label htmlFor="sel-jurisdiction">{copy.controls.jurisdiction}</label>
                        <select
                          id="sel-jurisdiction"
                          value={jurisdictionId}
                          onChange={(e) => setJurisdictionId(e.target.value)}
                        >
                          {JURISDICTION_PROFILES.map((j) => (
                            <option key={j.id} value={j.id}>
                              {j.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="ptct-field">
                        <label htmlFor="sel-ownership">{copy.controls.ownership}</label>
                        <select
                          id="sel-ownership"
                          value={ownershipId}
                          onChange={(e) => setOwnershipId(e.target.value)}
                        >
                          {FACILITY_OWNERSHIP_OPTIONS.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="ptct-field">
                        <label htmlFor="sel-category">{copy.controls.category}</label>
                        <select
                          id="sel-category"
                          value={categoryId}
                          onChange={(e) => setCategoryId(e.target.value)}
                        >
                          {COMPLAINT_CATEGORIES.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="ptct-field">
                        <label htmlFor="sel-tier">{copy.controls.tier}</label>
                        <select
                          id="sel-tier"
                          value={tierId}
                          onChange={(e) => setTierId(e.target.value)}
                        >
                          {TIER_OPTIONS.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {routing.agencyMismatch && (
                      <div className="ptct-notice ptct-notice--error" role="alert">
                        <strong>Agency Mismatch Warning:</strong> {routing.routingSummary}
                      </div>
                    )}

                    {!routing.agencyMismatch && (
                      <div className="ptct-notice ptct-notice--info" role="status">
                        <strong>Routing Guidance:</strong> {routing.routingSummary}
                      </div>
                    )}

                    <ProvenanceBox routing={routing} />

                    <div className="ptct-detail-grid">
                      <div className="ptct-card">
                        <h3>{routing.category.label}</h3>
                        <p>{routing.category.plainExplanation}</p>
                        <p className="ptct-tip">{routing.category.urgencyNote}</p>
                      </div>
                      <div className="ptct-card">
                        <h3>Helpline, Fee &amp; SLA Transparency</h3>
                        <p>
                          <strong>Helpline / Channel:</strong> {routing.jurisdiction.helplineNote}
                        </p>
                        <p>
                          <strong>User Charges:</strong> {routing.jurisdiction.feeDisclosureNote}
                        </p>
                        <p>
                          <strong>Deadlines / SLA:</strong> {routing.jurisdiction.slaNote}
                        </p>
                        <p className="ptct-muted">{routing.jurisdiction.boundaryWarning}</p>
                      </div>
                    </div>

                    {routing.warnings.length > 0 && (
                      <div className="ptct-notice ptct-notice--warning" role="note">
                        <strong>Notes &amp; Limitations:</strong>
                        <ul>
                          {routing.warnings.map((w) => (
                            <li key={w}>{w}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="ptct-card ptct-card--subtle">
                      <h3>Linked Official Sources ({routing.linkedSources.length})</h3>
                      <ul className="ptct-source-compact">
                        {routing.linkedSources.map((src) => {
                          const url = safeHttpUrl(src.sourceUrl);
                          return (
                            <li key={src.id}>
                              <StatusBadge
                                state={src.freshness.effectiveState}
                                label={src.freshness.badge}
                              />{' '}
                              {url ? (
                                <a
                                  href={url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="ptct-link"
                                >
                                  {src.title}
                                </a>
                              ) : (
                                <span>{src.title}</span>
                              )}{' '}
                              <span className="ptct-muted">
                                ({src.geography} · verified {src.lastVerifiedAt})
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </section>
                )}

                {activeTab === 'contract' && (
                  <ContractDisclosurePanel
                    disclosureStates={disclosureStates}
                    onUpdateDisclosure={handleUpdateDisclosure}
                    routing={routing}
                  />
                )}

                {activeTab === 'evidence' && (
                  <EvidenceChecklistPanel
                    items={evidenceItems}
                    checkedIds={checkedEvidenceIds}
                    onToggle={handleToggleEvidence}
                    category={routing.category}
                    ownership={routing.ownership}
                  />
                )}

                {activeTab === 'history' && (
                  <FollowUpHistoryPanel
                    entries={followUpHistory}
                    onAddEntry={handleAddFollowUp}
                    onDeleteEntry={handleDeleteFollowUp}
                    defaultJurisdictionId={jurisdictionId}
                    defaultCategoryId={categoryId}
                    firstReportedDate={firstReportedDate}
                    onChangeFirstReportedDate={setFirstReportedDate}
                  />
                )}

                {activeTab === 'escalation' && <EscalationPanel />}
                {activeTab === 'sources' && <SourcesPanel />}
                {activeTab === 'correction' && <CorrectionReportPanel />}
                {activeTab === 'glossary' && <GlossaryPanel />}
              </div>

              <section className="ptct-panel ptct-storage-panel" aria-labelledby="ptct-storage-heading">
                <h2 id="ptct-storage-heading">{copy.storage.heading}</h2>
                <label className="ptct-checkbox-label">
                  <input
                    type="checkbox"
                    checked={consentGiven}
                    onChange={(e) => handleConsentToggle(e.target.checked)}
                  />
                  <span>{copy.storage.consentLabel}</span>
                </label>
                <p className="ptct-muted">
                  {consentGiven
                    ? `${copy.storage.savedNotice} (${storageStatus === 'saved_memory' ? 'in-memory fallback' : 'localStorage'})`
                    : copy.storage.notSavedNotice}
                </p>
                <div className="ptct-actions-row">
                  <button
                    type="button"
                    className="ptct-btn ptct-btn--secondary"
                    onClick={handleExportTxt}
                  >
                    {copy.storage.exportTxtBtn}
                  </button>
                  <button
                    type="button"
                    className="ptct-btn ptct-btn--secondary"
                    onClick={handleExportJson}
                  >
                    {copy.storage.exportJsonBtn}
                  </button>
                  <button
                    type="button"
                    className="ptct-btn ptct-btn--danger"
                    onClick={handleWithdrawAndPurge}
                  >
                    {copy.storage.withdrawBtn}
                  </button>
                </div>
              </section>
            </>
          )}
        </main>

        <footer className="ptct-footer">
          <p>{GUIDE_META.disclaimer}</p>
          <p className="ptct-muted">
            Reference date: {GUIDE_META.referenceDate} · Issue #{GUIDE_META.issueNumber}
          </p>
        </footer>
      </div>
    </div>
  );
}
