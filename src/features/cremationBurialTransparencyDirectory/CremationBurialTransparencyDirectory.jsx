/**
 * @file CremationBurialTransparencyDirectory.jsx
 * @description Main responsive, keyboard-accessible workflow for the Cremation
 * and Burial Ground Service Transparency Directory (#7326).
 *
 * Reuses repository `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`,
 * `EmptyState`, `ErrorState`). Auto-discovered via
 * `src/learn/routes/cremation-burial-transparency-directory.js`.
 */

import { useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CORRECTION_TYPES,
  FRESHNESS_STATES,
  GUIDE_META,
  JURISDICTION_PROFILES,
  OWNERSHIP_TYPES,
  SERVICE_MODES,
} from './catalog.js';
import { TRANSLATIONS } from './translations.js';
import {
  auditSourceCatalog,
  buildCorrectionDraft,
  buildEvidenceChecklist,
  buildJsonExport,
  buildTextExport,
  createFollowUpEntry,
  filterFacilities,
  resolveComplaintRoute,
} from './engine.js';
import { clearLocalLog, loadLocalLog, saveLocalLog } from './storage.js';
import {
  CorrectionReportPanel,
  EscalationPanel,
  EvidenceChecklistPanel,
  FacilityCard,
  FollowUpHistoryPanel,
  GlossaryPanel,
  SourcesPanel,
} from './DirectoryPanels.jsx';
import './workspace.css';

const TAB_KEYS = ['directory', 'routing', 'checklist', 'sources', 'correction', 'followup', 'glossary'];

function downloadTextFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function CremationBurialTransparencyDirectory() {
  const initialLocal = useMemo(() => loadLocalLog(), []);
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('directory');
  const [viewState, setViewState] = useState('ready');
  const [tierFilter, setTierFilter] = useState('all');

  const [filters, setFilters] = useState({
    jurisdictionId: 'all',
    ownershipType: 'all',
    serviceMode: 'all',
    status: 'all',
    query: '',
    verifiedAccessibleOnly: false,
  });

  const [routingState, setRoutingState] = useState({
    jurisdictionId: 'national_generic',
    ownershipType: 'municipal_corporation',
    issueType: 'overcharging_fee_mismatch',
    insideCantonment: false,
    bplWaiver: false,
    unnaturalDeath: false,
  });

  const [checkedDocIds, setCheckedDocIds] = useState([]);

  const [correctionForm, setCorrectionForm] = useState({
    facilityLabel: '',
    correctionType: CORRECTION_TYPES[0].id,
    proofUrl: '',
    details: '',
  });
  const [correctionErrors, setCorrectionErrors] = useState({});
  const [generatedDraft, setGeneratedDraft] = useState(null);
  const [correctionRedacted, setCorrectionRedacted] = useState([]);
  const [copiedDraft, setCopiedDraft] = useState(false);

  const [consentGiven, setConsentGiven] = useState(initialLocal.consentGiven);
  const [storageMode, setStorageMode] = useState(initialLocal.storageMode);
  const [entries, setEntries] = useState(initialLocal.entries);
  const [followUpForm, setFollowUpForm] = useState({
    date: GUIDE_META.referenceDate,
    facilityLabel: '',
    category: 'overcharging_fee_mismatch',
    note: '',
  });
  const [followUpErrors, setFollowUpErrors] = useState({});
  const [followUpStatus, setFollowUpStatus] = useState(null);

  const tabRefs = useRef({});
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  const filteredFacilities = useMemo(() => filterFacilities(filters), [filters]);
  const sourceAudit = useMemo(() => auditSourceCatalog(), []);
  const routeResult = useMemo(() => resolveComplaintRoute(routingState), [routingState]);
  const checklistItems = useMemo(
    () =>
      buildEvidenceChecklist({
        issueType: routingState.issueType,
        unnaturalDeath: routingState.unnaturalDeath,
        bplWaiver: routingState.bplWaiver,
        isEscalation: entries.length > 0,
      }),
    [routingState.issueType, routingState.unnaturalDeath, routingState.bplWaiver, entries.length],
  );

  const handleTabKeyDown = (event, idx) => {
    let nextIdx;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TAB_KEYS.length - 1;
    else return;
    event.preventDefault();
    const nextKey = TAB_KEYS[nextIdx];
    setActiveTab(nextKey);
    tabRefs.current[nextKey]?.focus();
  };

  const resetFilters = () => {
    setFilters({
      jurisdictionId: 'all',
      ownershipType: 'all',
      serviceMode: 'all',
      status: 'all',
      query: '',
      verifiedAccessibleOnly: false,
    });
    setViewState('ready');
  };

  const handleRouteFromFacility = (facility) => {
    setRoutingState((prev) => ({
      ...prev,
      jurisdictionId: facility.jurisdictionId,
      ownershipType: facility.ownershipType,
      insideCantonment: facility.ownershipType === 'cantonment_board',
    }));
    setActiveTab('routing');
  };

  const handleFlagFromFacility = (facility) => {
    setCorrectionForm((prev) => ({
      ...prev,
      facilityLabel: facility.name,
    }));
    setGeneratedDraft(null);
    setCorrectionErrors({});
    setActiveTab('correction');
  };

  const handleToggleChecklist = (docId) => {
    setCheckedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId],
    );
  };

  const handleCorrectionSubmit = (event) => {
    event.preventDefault();
    setCopiedDraft(false);
    const result = buildCorrectionDraft(correctionForm);
    if (!result.ok) {
      setCorrectionErrors(result.errors);
      setGeneratedDraft(null);
      setCorrectionRedacted(result.redactedFields || []);
      return;
    }
    setCorrectionErrors({});
    setGeneratedDraft(result.draft);
    setCorrectionRedacted(result.redactedFields || []);
  };

  const handleCopyDraft = async () => {
    if (!generatedDraft?.plainText) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(generatedDraft.plainText);
      }
      setCopiedDraft(true);
    } catch {
      setCopiedDraft(false);
    }
  };

  const handleToggleConsent = (nextConsent) => {
    setConsentGiven(nextConsent);
    if (!nextConsent) {
      clearLocalLog();
      setEntries([]);
      setStorageMode('none');
      setFollowUpStatus({
        type: 'success',
        text: 'Consent withdrawn. Saved local entries were cleared from this browser.',
      });
      return;
    }
    const saved = saveLocalLog(entries, { consentGiven: true });
    setStorageMode(saved.storageMode);
    setFollowUpStatus({
      type: 'success',
      text: 'Local browser consent enabled. Entries stay on this device only.',
    });
  };

  const handleClearLog = () => {
    clearLocalLog();
    setEntries([]);
    setFollowUpStatus({
      type: 'success',
      text: 'Local follow-up log cleared.',
    });
  };

  const handleFollowUpSubmit = (event) => {
    event.preventDefault();
    if (!consentGiven) {
      setFollowUpStatus({ type: 'error', text: t.followup.consentRequiredMsg });
      return;
    }
    const result = createFollowUpEntry(followUpForm);
    if (!result.ok) {
      setFollowUpErrors(result.errors);
      setFollowUpStatus({
        type: 'error',
        text: 'Please correct the highlighted follow-up fields.',
      });
      return;
    }
    const nextEntries = [result.entry, ...entries];
    const saved = saveLocalLog(nextEntries, { consentGiven: true });
    setEntries(nextEntries);
    setStorageMode(saved.storageMode);
    setFollowUpErrors({});
    setFollowUpForm((prev) => ({ ...prev, note: '' }));
    setFollowUpStatus({
      type: 'success',
      text:
        result.redactedFields.length > 0
          ? `${t.followup.savedSuccess} (Redacted: ${result.redactedFields.join(', ')})`
          : t.followup.savedSuccess,
    });
  };

  const effectiveDirectoryState =
    viewState !== 'ready'
      ? viewState
      : filteredFacilities.length === 0
        ? 'empty'
        : 'ready';

  return (
    <main className="cbtd-root">
      <StandardPageHeader
        eyebrow={t.eyebrow}
        badgeText={t.badge}
        badgeType="warning"
        title={t.title}
        subtitle={t.subtitle}
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Cremation & Burial Transparency Directory' },
        ]}
      >
        <button
          type="button"
          className="cbtd-btn cbtd-btn--secondary"
          onClick={() => setLang((prev) => (prev === 'en' ? 'hi' : 'en'))}
        >
          {t.languageToggle}
        </button>
      </StandardPageHeader>

      <div className="cbtd-banner cbtd-banner--warn" role="note">
        <p>
          <strong>No Live Status:</strong> {t.noLiveBanner}
        </p>
        <p className="cbtd-muted">
          {lang === 'hi' ? GUIDE_META.disclaimerHi : GUIDE_META.disclaimer}
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Transparency directory sections"
        className="cbtd-tablist"
      >
        {TAB_KEYS.map((key, idx) => (
          <button
            key={key}
            ref={(el) => {
              tabRefs.current[key] = el;
            }}
            id={`cbtd-tab-${key}`}
            type="button"
            role="tab"
            aria-selected={activeTab === key}
            aria-controls={`cbtd-panel-${key}`}
            tabIndex={activeTab === key ? 0 : -1}
            className={`cbtd-tab${activeTab === key ? ' cbtd-tab--active' : ''}`}
            onClick={() => setActiveTab(key)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {t.tabs[key]}
          </button>
        ))}
      </div>

      <div
        id={`cbtd-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`cbtd-tab-${activeTab}`}
        className="cbtd-tabpanel"
      >
        {activeTab === 'directory' && (
          <section aria-labelledby="cbtd-directory-heading" className="cbtd-panel">
            <h2 id="cbtd-directory-heading" className="cbtd-section-title">
              {t.tabs.directory}
            </h2>

            <div className="cbtd-form-grid">
              <div className="cbtd-field">
                <label htmlFor="flt-jurisdiction">{t.filters.jurisdiction}</label>
                <select
                  id="flt-jurisdiction"
                  value={filters.jurisdictionId}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, jurisdictionId: e.target.value }))
                  }
                >
                  <option value="all">{t.filters.all}</option>
                  {JURISDICTION_PROFILES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {lang === 'hi' ? item.labelHi : item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="cbtd-field">
                <label htmlFor="flt-ownership">{t.filters.ownership}</label>
                <select
                  id="flt-ownership"
                  value={filters.ownershipType}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, ownershipType: e.target.value }))
                  }
                >
                  <option value="all">{t.filters.all}</option>
                  {OWNERSHIP_TYPES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {lang === 'hi' ? item.labelHi : item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="cbtd-field">
                <label htmlFor="flt-service">{t.filters.serviceMode}</label>
                <select
                  id="flt-service"
                  value={filters.serviceMode}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, serviceMode: e.target.value }))
                  }
                >
                  <option value="all">{t.filters.all}</option>
                  {SERVICE_MODES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {lang === 'hi' ? item.labelHi : item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="cbtd-field">
                <label htmlFor="flt-status">{t.filters.status}</label>
                <select
                  id="flt-status"
                  value={filters.status}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, status: e.target.value }))
                  }
                >
                  <option value="all">{t.filters.all}</option>
                  {FRESHNESS_STATES.map((state) => (
                    <option key={state} value={state}>
                      [{state.toUpperCase()}]
                    </option>
                  ))}
                </select>
              </div>

              <div className="cbtd-field">
                <label htmlFor="flt-search">{t.filters.search}</label>
                <input
                  id="flt-search"
                  type="search"
                  placeholder={t.filters.searchPlaceholder}
                  value={filters.query}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, query: e.target.value }))
                  }
                />
              </div>

              <div className="cbtd-field">
                <label htmlFor="flt-view-state">{t.viewState.label}</label>
                <select
                  id="flt-view-state"
                  value={viewState}
                  onChange={(e) => setViewState(e.target.value)}
                >
                  <option value="ready">{t.viewState.ready}</option>
                  <option value="loading">{t.viewState.loading}</option>
                  <option value="empty">{t.viewState.empty}</option>
                  <option value="error">{t.viewState.error}</option>
                </select>
              </div>
            </div>

            <div className="cbtd-toolbar">
              <label className="cbtd-check">
                <input
                  type="checkbox"
                  checked={filters.verifiedAccessibleOnly}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      verifiedAccessibleOnly: e.target.checked,
                    }))
                  }
                />
                <span>{t.filters.accessibleOnly}</span>
              </label>

              <div className="cbtd-toolbar__right">
                <span className="cbtd-muted" role="status" aria-live="polite">
                  <strong>{filteredFacilities.length}</strong> {t.directory.countLabel}
                </span>
                <button
                  type="button"
                  className="cbtd-btn cbtd-btn--secondary"
                  onClick={resetFilters}
                >
                  {t.filters.reset}
                </button>
              </div>
            </div>

            {effectiveDirectoryState === 'loading' && (
              <LoadingState
                title={t.directory.loadingTitle}
                message={t.directory.loadingMessage}
              />
            )}

            {effectiveDirectoryState === 'empty' && (
              <EmptyState
                title={t.directory.emptyTitle}
                message={t.directory.emptyMessage}
                actionLabel={t.filters.reset}
                onAction={resetFilters}
              />
            )}

            {effectiveDirectoryState === 'error' && (
              <ErrorState
                title={t.directory.errorTitle}
                message={t.directory.errorMessage}
                errorCode="PREVIEW_ERR"
                retryLabel={t.directory.retryLabel}
                onRetry={() => setViewState('ready')}
              />
            )}

            {effectiveDirectoryState === 'ready' && (
              <div className="cbtd-card-list">
                {filteredFacilities.map((facility) => (
                  <FacilityCard
                    key={facility.id}
                    facility={facility}
                    t={t}
                    lang={lang}
                    onRouteComplaint={handleRouteFromFacility}
                    onFlagCorrection={handleFlagFromFacility}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'routing' && (
          <EscalationPanel
            routeResult={routeResult}
            jurisdictions={JURISDICTION_PROFILES}
            routingState={routingState}
            onChangeRouting={(patch) => setRoutingState((prev) => ({ ...prev, ...patch }))}
            t={t}
            lang={lang}
          />
        )}

        {activeTab === 'checklist' && (
          <EvidenceChecklistPanel
            items={checklistItems}
            checkedIds={checkedDocIds}
            onToggleItem={handleToggleChecklist}
            onPrint={() => {
              if (typeof window !== 'undefined' && window.print) window.print();
            }}
            t={t}
            lang={lang}
          />
        )}

        {activeTab === 'sources' && (
          <SourcesPanel
            audit={sourceAudit}
            tierFilter={tierFilter}
            onChangeTier={setTierFilter}
            t={t}
            lang={lang}
          />
        )}

        {activeTab === 'correction' && (
          <CorrectionReportPanel
            form={correctionForm}
            errors={correctionErrors}
            generatedDraft={generatedDraft}
            redactedFields={correctionRedacted}
            copied={copiedDraft}
            onChange={(patch) => setCorrectionForm((prev) => ({ ...prev, ...patch }))}
            onSubmit={handleCorrectionSubmit}
            onCopy={handleCopyDraft}
            t={t}
            lang={lang}
          />
        )}

        {activeTab === 'followup' && (
          <FollowUpHistoryPanel
            consentGiven={consentGiven}
            storageMode={storageMode}
            entries={entries}
            form={followUpForm}
            errors={followUpErrors}
            statusMessage={followUpStatus}
            onToggleConsent={handleToggleConsent}
            onClear={handleClearLog}
            onChangeForm={(patch) => setFollowUpForm((prev) => ({ ...prev, ...patch }))}
            onSubmit={handleFollowUpSubmit}
            onExportTxt={() =>
              downloadTextFile(
                'cremation-burial-followup-redacted.txt',
                buildTextExport(entries),
                'text/plain;charset=utf-8',
              )
            }
            onExportJson={() =>
              downloadTextFile(
                'cremation-burial-followup-redacted.json',
                buildJsonExport(entries),
                'application/json;charset=utf-8',
              )
            }
            t={t}
            lang={lang}
          />
        )}

        {activeTab === 'glossary' && <GlossaryPanel t={t} lang={lang} />}
      </div>
    </main>
  );
}
