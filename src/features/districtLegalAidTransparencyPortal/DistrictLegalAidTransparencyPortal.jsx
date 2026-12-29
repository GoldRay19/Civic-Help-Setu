/**
 * @file DistrictLegalAidTransparencyPortal.jsx
 * @description State-aware, accessible workflow for free legal aid eligibility
 * navigation, application channels, required declarations, public process
 * milestones, source-freshness transparency, and privacy-conscious reporting of
 * inaccessible services or unexplained delays (#6437).
 *
 * Explicit non-submission & non-verification guarantees:
 * - Does NOT submit applications externally.
 * - Does NOT verify legal, financial, or technical eligibility.
 * - Does NOT provide live LSAMS or court feeds.
 * - Browser storage stays disabled until explicit opt-in consent is granted.
 */

import { useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState } from '../../components/common/AsyncStatePanel.jsx';
import {
  AUTHORITY_TIERS,
  DEPARTMENT_FORUMS,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  PORTAL_META,
  PUBLIC_PROCESS_MILESTONES,
  SERVICE_TYPES,
  SYNTHETIC_TRANSPARENCY_SAMPLES,
} from './catalog.js';
import {
  auditSources,
  buildEligibilityAndDocsGuide,
  buildPlainTextSummary,
  buildPortalJsonExport,
  buildSourcesCsv,
  buildUnsentIssueDraft,
  createMilestoneEntry,
  filterSources,
  filterTransparencySamples,
  resolveAuthorityRoute,
} from './engine.js';
import { clearPortalState, loadPortalState, savePortalState } from './storage.js';
import {
  AuthorityChannelsPanel,
  EligibilityDeclarationsPanel,
  GlossaryPanel,
  MilestonesTransparencyPanel,
  ReportIssuesPanel,
  SourcesHealthPanel,
} from './PortalPanels.jsx';
import './portal.css';

const TABS = [
  { id: 'authority', label: 'Authority & Channels' },
  { id: 'eligibility', label: 'Eligibility & Declarations' },
  { id: 'milestones', label: 'Process Milestones' },
  { id: 'report', label: 'Report Delays / Barriers' },
  { id: 'sources', label: 'Sources & Freshness' },
  { id: 'glossary', label: 'Glossary' },
];

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return true;
}

export default function DistrictLegalAidTransparencyPortal() {
  // Lazy initializer avoids setState inside useEffect while recovering cleanly from corrupt storage.
  const [initialLoad] = useState(() => loadPortalState());
  const saved = initialLoad.state;

  const [activeTab, setActiveTab] = useState('authority');
  const [jurisdictionId, setJurisdictionId] = useState(saved?.selectedJurisdictionId || 'all_india');
  const [customState, setCustomState] = useState(saved?.customState || '');
  const [customDistrict, setCustomDistrict] = useState(saved?.customDistrict || '');
  const [selectedDepartmentId, setSelectedDepartmentId] = useState(
    saved?.selectedDepartmentId || 'district_civil_court',
  );
  const [selectedServiceId, setSelectedServiceId] = useState(saved?.selectedServiceId || 'advice_notice');
  const [selectedTier, setSelectedTier] = useState(saved?.selectedTier || 'district');
  const [selectedCategoryId, setSelectedCategoryId] = useState(saved?.selectedCategoryId || 'unsure');
  const [checkedDocs, setCheckedDocs] = useState(saved?.checkedDocs || []);
  const [checkedDeclarations, setCheckedDeclarations] = useState(saved?.checkedDeclarations || []);
  const [milestoneNotes, setMilestoneNotes] = useState(saved?.milestoneNotes || []);
  const [reportDrafts, setReportDrafts] = useState(saved?.savedReportDrafts || []);
  const [consentGranted, setConsentGranted] = useState(Boolean(saved?.consentGranted));
  const [showDemoSamples, setShowDemoSamples] = useState(true);

  const [sourceFilters, setSourceFilters] = useState({ category: 'all', status: 'all', query: '' });
  const [simulatedError, setSimulatedError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const [noteForm, setNoteForm] = useState({
    milestoneId: PUBLIC_PROCESS_MILESTONES[2].id,
    classification: 'observation',
    localRef: '',
    recordedDate: '',
    note: '',
  });
  const [noteError, setNoteError] = useState('');

  const [reportForm, setReportForm] = useState({
    issueType: '',
    authorityLevel: 'district',
    stateOrUt: 'All India (Central Baseline)',
    district: '',
    observedDate: '',
    localRef: '',
    summary: '',
  });
  const [reportErrors, setReportErrors] = useState({});

  const [statusMessage, setStatusMessage] = useState(
    initialLoad.recoveredFromCorruption
      ? 'Recovered safely after clearing an unreadable local draft.'
      : '',
  );

  const tabRefs = useRef({});

  const persistIfConsented = (nextPartial = {}) => {
    const nextConsent = nextPartial.consentGranted ?? consentGranted;
    if (!nextConsent) return;
    savePortalState({
      consentGranted: true,
      selectedJurisdictionId: nextPartial.jurisdictionId ?? jurisdictionId,
      customState: nextPartial.customState ?? customState,
      customDistrict: nextPartial.customDistrict ?? customDistrict,
      selectedDepartmentId: nextPartial.selectedDepartmentId ?? selectedDepartmentId,
      selectedServiceId: nextPartial.selectedServiceId ?? selectedServiceId,
      selectedTier: nextPartial.selectedTier ?? selectedTier,
      selectedCategoryId: nextPartial.selectedCategoryId ?? selectedCategoryId,
      checkedDocs: nextPartial.checkedDocs ?? checkedDocs,
      checkedDeclarations: nextPartial.checkedDeclarations ?? checkedDeclarations,
      milestoneNotes: nextPartial.milestoneNotes ?? milestoneNotes,
      savedReportDrafts: nextPartial.reportDrafts ?? reportDrafts,
    });
  };

  const route = useMemo(
    () =>
      resolveAuthorityRoute({
        jurisdictionId,
        customState,
        customDistrict,
        tier: selectedTier,
        departmentId: selectedDepartmentId,
        serviceId: selectedServiceId,
        sources: OFFICIAL_SOURCES,
      }),
    [jurisdictionId, customState, customDistrict, selectedTier, selectedDepartmentId, selectedServiceId],
  );

  const guide = useMemo(
    () =>
      buildEligibilityAndDocsGuide({
        categoryId: selectedCategoryId,
        serviceId: selectedServiceId,
        jurisdictionId,
      }),
    [selectedCategoryId, selectedServiceId, jurisdictionId],
  );

  const sourceAudit = useMemo(() => auditSources(OFFICIAL_SOURCES), []);
  const filteredSources = useMemo(
    () => filterSources(OFFICIAL_SOURCES, sourceFilters),
    [sourceFilters],
  );

  const visibleSamples = useMemo(
    () =>
      filterTransparencySamples(SYNTHETIC_TRANSPARENCY_SAMPLES, {
        showDemoSamples,
        jurisdictionId,
        tier: 'all',
        serviceId: 'all',
        sources: OFFICIAL_SOURCES,
      }),
    [showDemoSamples, jurisdictionId],
  );

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;
    event.preventDefault();
    const targetTab = TABS[nextIndex];
    setActiveTab(targetTab.id);
    tabRefs.current[targetTab.id]?.focus();
  };

  const handleJurisdictionChange = (nextId) => {
    setJurisdictionId(nextId);
    const prof = JURISDICTION_PROFILES.find((p) => p.id === nextId);
    setReportForm((prev) => ({
      ...prev,
      stateOrUt: nextId === 'custom' ? customState : prof?.stateName || '',
    }));
    persistIfConsented({ jurisdictionId: nextId });
  };

  const handleToggleConsent = (checked) => {
    setConsentGranted(checked);
    if (!checked) {
      clearPortalState();
      setStatusMessage('Local storage disabled and any saved browser drafts have been deleted.');
    } else {
      persistIfConsented({ consentGranted: true });
      setStatusMessage('Opt-in local saving enabled. Drafts stay in this browser and are PII-scrubbed.');
    }
  };

  const handleClearSaved = () => {
    clearPortalState();
    setConsentGranted(false);
    setCheckedDocs([]);
    setCheckedDeclarations([]);
    setMilestoneNotes([]);
    setReportDrafts([]);
    setCustomState('');
    setCustomDistrict('');
    setStatusMessage('Cleared all local notes, checklists, drafts, and saved browser data.');
  };

  const handleToggleDeclaration = (id) => {
    setCheckedDeclarations((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      persistIfConsented({ checkedDeclarations: next });
      return next;
    });
  };

  const handleToggleDoc = (id) => {
    setCheckedDocs((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      persistIfConsented({ checkedDocs: next });
      return next;
    });
  };

  const handleAddMilestoneNote = (event) => {
    event.preventDefault();
    const result = createMilestoneEntry(noteForm);
    if (!result.ok) {
      setNoteError(result.error);
      return;
    }
    setNoteError('');
    const nextNotes = [result.entry, ...milestoneNotes];
    setMilestoneNotes(nextNotes);
    setNoteForm((prev) => ({ ...prev, localRef: '', note: '' }));
    setStatusMessage('Added privacy-masked follow-up note locally (not sent anywhere).');
    persistIfConsented({ milestoneNotes: nextNotes });
  };

  const handleDeleteMilestoneNote = (id) => {
    const nextNotes = milestoneNotes.filter((n) => n.id !== id);
    setMilestoneNotes(nextNotes);
    persistIfConsented({ milestoneNotes: nextNotes });
  };

  const handleSubmitReportDraft = (event) => {
    event.preventDefault();
    const result = buildUnsentIssueDraft(reportForm);
    if (!result.ok) {
      setReportErrors(result.errors);
      return;
    }
    setReportErrors({});
    const nextDrafts = [result.draft, ...reportDrafts];
    setReportDrafts(nextDrafts);
    setReportForm((prev) => ({ ...prev, localRef: '', summary: '' }));
    setStatusMessage('Generated scrubbed unsent report draft locally. Submit externally via official channels.');
    persistIfConsented({ reportDrafts: nextDrafts });
  };

  const handleRemoveDraft = (id) => {
    const nextDrafts = reportDrafts.filter((d) => d.id !== id);
    setReportDrafts(nextDrafts);
    persistIfConsented({ reportDrafts: nextDrafts });
  };

  const handleExport = (kind) => {
    if (kind === 'txt') {
      const text = buildPlainTextSummary({ route, guide, milestoneNotes, reportDrafts });
      const ok = triggerDownload('legal-aid-preparation-summary.txt', text, 'text/plain;charset=utf-8');
      setStatusMessage(ok ? 'Downloaded plain-text summary.' : 'Plain-text summary prepared.');
      return;
    }
    if (kind === 'csv') {
      const csv = buildSourcesCsv(OFFICIAL_SOURCES);
      const ok = triggerDownload('legal-aid-official-sources.csv', csv, 'text/csv;charset=utf-8');
      setStatusMessage(ok ? 'Downloaded formula-safe sources CSV.' : 'Sources CSV prepared.');
      return;
    }
    if (kind === 'json') {
      const json = buildPortalJsonExport({ route, sources: OFFICIAL_SOURCES, reportDrafts });
      const ok = triggerDownload('legal-aid-transparency-export.json', json, 'application/json;charset=utf-8');
      setStatusMessage(ok ? 'Downloaded privacy-safe JSON export.' : 'JSON export prepared.');
    }
  };

  const handleCopySummary = async () => {
    const text = buildPlainTextSummary({ route, guide, milestoneNotes, reportDrafts });
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setStatusMessage('Copied privacy-scrubbed summary to clipboard.');
      } else {
        setStatusMessage('Clipboard unavailable in this browser; use Download TXT instead.');
      }
    } catch {
      setStatusMessage('Could not access clipboard; use Download TXT instead.');
    }
  };

  const handleRetrySources = () => {
    setRetryCount((c) => c + 1);
    setSimulatedError(false);
    setStatusMessage('Returned to verified local snapshot with source-health warnings.');
  };

  return (
    <div className="dlatp-root">
      <a href="#dlatp-main" className="dlatp-skip-link">
        Skip to main content
      </a>

      <StandardPageHeader
        eyebrow="Access to Justice • Issue #6437"
        badgeText="Informational Guide Only"
        badgeType="warning"
        align="left"
        maxWidth="840px"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: PORTAL_META.shortTitle },
        ]}
        title={PORTAL_META.title}
        subtitle="State-aware guide to free legal aid eligibility categories, official application channels, required declarations, public process milestones, and reporting inaccessible services or unexplained delays."
      />

      <div className="dlatp-banner-stack" role="region" aria-label="Scope and safety notices">
        <div className="dlatp-banner dlatp-banner--boundary">
          <strong>Non-government &amp; non-submission notice:</strong> {PORTAL_META.nonGovernmentNotice}{' '}
          {PORTAL_META.nonSubmissionNotice}
        </div>
        <div className="dlatp-banner dlatp-banner--privacy">
          <strong>Privacy reminder &amp; helplines:</strong> {PORTAL_META.privacyNotice}{' '}
          {PORTAL_META.helplineReference}
        </div>
      </div>

      <main id="dlatp-main">
        {/* Jurisdiction, Department & Service Controls */}
        <section className="dlatp-card" aria-labelledby="dlatp-filters-heading">
          <h2 id="dlatp-filters-heading">Tailor to Your State, District, Forum &amp; Service</h2>
          <div className="dlatp-grid-3">
            <div className="dlatp-field">
              <label htmlFor="dlatp-jurisdiction">State / UT profile</label>
              <select
                id="dlatp-jurisdiction"
                value={jurisdictionId}
                onChange={(e) => handleJurisdictionChange(e.target.value)}
              >
                {JURISDICTION_PROFILES.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="dlatp-field">
              <label htmlFor="dlatp-tier">Authority tier</label>
              <select
                id="dlatp-tier"
                value={selectedTier}
                onChange={(e) => {
                  setSelectedTier(e.target.value);
                  persistIfConsented({ selectedTier: e.target.value });
                }}
              >
                {AUTHORITY_TIERS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="dlatp-field">
              <label htmlFor="dlatp-department">Department / Court forum</label>
              <select
                id="dlatp-department"
                value={selectedDepartmentId}
                onChange={(e) => {
                  setSelectedDepartmentId(e.target.value);
                  persistIfConsented({ selectedDepartmentId: e.target.value });
                }}
              >
                {DEPARTMENT_FORUMS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="dlatp-field">
              <label htmlFor="dlatp-service">Service type</label>
              <select
                id="dlatp-service"
                value={selectedServiceId}
                onChange={(e) => {
                  setSelectedServiceId(e.target.value);
                  persistIfConsented({ selectedServiceId: e.target.value });
                }}
              >
                {SERVICE_TYPES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            {jurisdictionId === 'custom' && (
              <div className="dlatp-field">
                <label htmlFor="dlatp-custom-state">Enter your State / UT name</label>
                <input
                  id="dlatp-custom-state"
                  type="text"
                  maxLength={80}
                  placeholder="e.g. Rajasthan"
                  value={customState}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomState(val);
                    setReportForm((prev) => ({ ...prev, stateOrUt: val }));
                    persistIfConsented({ customState: val });
                  }}
                />
              </div>
            )}

            <div className="dlatp-field">
              <label htmlFor="dlatp-custom-district">District / Taluk (optional, no locality hard-coded)</label>
              <input
                id="dlatp-custom-district"
                type="text"
                maxLength={80}
                placeholder="e.g. Nagpur, Mysuru, Madurai"
                value={customDistrict}
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomDistrict(val);
                  setReportForm((prev) => ({ ...prev, district: val }));
                  persistIfConsented({ customDistrict: val });
                }}
              />
            </div>
          </div>
        </section>

        {/* Keyboard-accessible Tab Navigation */}
        <div role="tablist" aria-label="Legal aid portal sections" className="dlatp-tablist">
          {TABS.map((tab, index) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                id={`dlatp-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={`dlatp-panel-${tab.id}`}
                tabIndex={isActive ? 0 : -1}
                className="dlatp-tab"
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Active Tab Panel */}
        <div
          id={`dlatp-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`dlatp-tab-${activeTab}`}
        >
          {activeTab === 'authority' && <AuthorityChannelsPanel route={route} />}

          {activeTab === 'eligibility' && (
            <EligibilityDeclarationsPanel
              guide={guide}
              selectedCategoryId={selectedCategoryId}
              onSelectCategory={(val) => {
                setSelectedCategoryId(val);
                persistIfConsented({ selectedCategoryId: val });
              }}
              checkedDeclarations={checkedDeclarations}
              onToggleDeclaration={handleToggleDeclaration}
              checkedDocs={checkedDocs}
              onToggleDoc={handleToggleDoc}
            />
          )}

          {activeTab === 'milestones' && (
            <MilestonesTransparencyPanel
              samples={visibleSamples}
              showDemoSamples={showDemoSamples}
              onToggleDemoSamples={setShowDemoSamples}
              milestoneNotes={milestoneNotes}
              noteForm={noteForm}
              noteError={noteError}
              onChangeNoteForm={(patch) => setNoteForm((prev) => ({ ...prev, ...patch }))}
              onAddMilestoneNote={handleAddMilestoneNote}
              onDeleteMilestoneNote={handleDeleteMilestoneNote}
            />
          )}

          {activeTab === 'report' && (
            <ReportIssuesPanel
              form={reportForm}
              errors={reportErrors}
              drafts={reportDrafts}
              onChangeForm={(patch) => setReportForm((prev) => ({ ...prev, ...patch }))}
              onSubmitDraft={handleSubmitReportDraft}
              onRemoveDraft={handleRemoveDraft}
            />
          )}

          {activeTab === 'sources' &&
            (simulatedError ? (
              <ErrorState
                title="Live official source feed unavailable"
                errorCode="SOURCE_UNAVAILABLE"
                message="Official portals are not fetched live inside this browser tool. Verify time-sensitive deadlines directly on nalsa.gov.in or your SLSA portal."
                onRetry={handleRetrySources}
                retryLabel="Restore Verified Local Snapshot"
                retryCount={retryCount}
                fallbackContent={
                  <p className="dlatp-field-hint" style={{ marginTop: '0.75rem' }}>
                    Fallback: NALSA national directory (https://nalsa.gov.in/directory/) or helpline 15100.
                  </p>
                }
              />
            ) : (
              <SourcesHealthPanel
                audit={sourceAudit}
                filteredSources={filteredSources}
                sourceFilters={sourceFilters}
                onChangeSourceFilters={(patch) => setSourceFilters((prev) => ({ ...prev, ...patch }))}
                onResetSourceFilters={() => setSourceFilters({ category: 'all', status: 'all', query: '' })}
                onSimulateUnavailable={() => setSimulatedError(true)}
              />
            ))}

          {activeTab === 'glossary' && <GlossaryPanel />}
        </div>

        {/* Privacy-safe Local Persistence & Export Controls */}
        <section className="dlatp-card dlatp-footer-controls dlatp-no-print" aria-labelledby="dlatp-save-heading">
          <h2 id="dlatp-save-heading">Local Privacy Controls &amp; Export</h2>
          <label className="dlatp-check-row">
            <input
              type="checkbox"
              checked={consentGranted}
              onChange={(e) => handleToggleConsent(e.target.checked)}
            />
            <span>
              <strong>Save checklists and scrubbed drafts in this browser</strong> (off by default; zero writes before
              opt-in; unchecking immediately deletes stored data).
            </span>
          </label>
          <div className="dlatp-btn-row">
            <button type="button" className="dlatp-btn" onClick={handleCopySummary}>
              Copy TXT Summary
            </button>
            <button type="button" className="dlatp-btn" onClick={() => handleExport('txt')}>
              Download TXT
            </button>
            <button type="button" className="dlatp-btn" onClick={() => handleExport('csv')}>
              Download Sources CSV
            </button>
            <button type="button" className="dlatp-btn" onClick={() => handleExport('json')}>
              Download JSON
            </button>
            <button type="button" className="dlatp-btn" onClick={() => window.print()}>
              Print Guide
            </button>
            <button type="button" className="dlatp-btn dlatp-btn--danger" onClick={handleClearSaved}>
              Delete All Local Data
            </button>
          </div>
          {statusMessage && (
            <p className="dlatp-status-msg" role="status" aria-live="polite">
              {statusMessage}
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
