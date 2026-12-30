import { useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  JURISDICTIONS,
  NAVIGATOR_META,
  OFFICIAL_SOURCES,
  PATHWAYS,
} from './catalog.js';
import {
  buildLocalSummaryText,
  filterSources,
  resolveNavigatorGuidance,
  summarizeSourceHealth,
} from './engine.js';
import { inspectSensitiveInput } from './privacy.js';
import { clearLocalPrep, loadLocalPrep, saveLocalPrep } from './storage.js';
import {
  AppealAndCorrectionPanel,
  GlossaryPanel,
  OfficialLink,
  OverlapAndChangesPanel,
  SourceMetaLine,
  SourcesPanel,
  StagesPanel,
  StatusBadge,
} from './NavigatorPanels.jsx';
import './workspace.css';

const TABS = [
  { id: 'guidance', label: 'Guidance & Authority' },
  { id: 'stages', label: 'Application Stages' },
  { id: 'overlaps', label: 'Changed Rules & Overlaps' },
  { id: 'sources', label: 'Official Sources' },
  { id: 'appeals', label: 'Appeals & Corrections' },
  { id: 'glossary', label: 'Glossary' },
];

const DEFAULT_SOURCE_FILTERS = {
  query: '',
  jurisdictionId: 'all',
  freshness: 'all',
};

export default function DisasterReliefCampNavigator({
  initialSources = OFFICIAL_SOURCES,
  referenceDate = NAVIGATOR_META.referenceDate,
  initialViewMode = 'live',
}) {
  const saved = useMemo(() => loadLocalPrep(), []);
  const [activeTab, setActiveTab] = useState('guidance');
  const [viewMode, setViewMode] = useState(initialViewMode); // live | loading | empty | stale | error | unavailable
  const [retryCount, setRetryCount] = useState(0);
  const [jurisdictionId, setJurisdictionId] = useState(
    saved?.jurisdictionId || 'national_baseline',
  );
  const [selectedPathways, setSelectedPathways] = useState(
    Array.isArray(saved?.selectedPathways)
      ? saved.selectedPathways
      : ['camp_registration', 'temporary_assistance'],
  );
  const [includeExternalAid, setIncludeExternalAid] = useState(
    Boolean(saved?.includeExternalAid),
  );
  const [localNote, setLocalNote] = useState(saved?.localNote || '');
  const [storageConsent, setStorageConsent] = useState(Boolean(saved?.consent));
  const [storageStatus, setStorageStatus] = useState('');
  const [summaryPreview, setSummaryPreview] = useState('');
  const [sourceFilters, setSourceFilters] = useState(DEFAULT_SOURCE_FILTERS);
  const tabRefs = useRef([]);

  const health = useMemo(
    () => summarizeSourceHealth(initialSources, referenceDate),
    [initialSources, referenceDate],
  );

  const guidance = useMemo(
    () =>
      resolveNavigatorGuidance({
        jurisdictionId,
        pathwayIds: viewMode === 'empty' ? [] : selectedPathways,
        includeExternalAid,
        sources: initialSources,
        referenceDate,
      }),
    [jurisdictionId, selectedPathways, includeExternalAid, initialSources, referenceDate, viewMode],
  );

  const filteredSources = useMemo(
    () => filterSources(initialSources, sourceFilters, referenceDate),
    [initialSources, sourceFilters, referenceDate],
  );

  const noteSensitivity = inspectSensitiveInput(localNote);

  function togglePathway(id) {
    setSelectedPathways((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex >= 0) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  function handleSaveLocal() {
    const res = saveLocalPrep(
      { jurisdictionId, selectedPathways, includeExternalAid, localNote },
      { consent: storageConsent },
    );
    if (res.saved) {
      setStorageStatus('Saved redacted preparation choices locally in this browser.');
    } else {
      setStorageStatus('Enable consent above before saving anything locally.');
    }
  }

  function handleClearLocal() {
    clearLocalPrep();
    setStorageConsent(false);
    setLocalNote('');
    setSummaryPreview('');
    setStorageStatus('Local saved data cleared.');
  }

  function handleRetry() {
    setRetryCount((c) => c + 1);
    setViewMode('live');
  }

  const effectiveState =
    viewMode === 'live' ? guidance.status : viewMode;

  return (
    <div className="drcn-root">
      <div className="drcn-container">
        <StandardPageHeader
          eyebrow="Public Guidance · Disaster Relief"
          badgeText="Non-determination guide"
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Disaster relief camp registration navigator' },
          ]}
          title="Disaster relief camp registration and entitlement status navigator"
          subtitle="Understand administering authorities, confirmed-only document rules, application stages, overlapping schemes, and official appeal portals — without submitting personal data or predicting eligibility."
        />

        <div className="drcn-callout drcn-callout--danger" role="note">
          <strong>Emergency life-safety notice:</strong> {NAVIGATOR_META.emergencyNotice}{' '}
          <OfficialLink url="https://sachet.ndma.gov.in/" label="NDMA SACHET Alerts" />
        </div>

        <div className="drcn-callout drcn-callout--warning" role="note">
          <strong>No entitlement determination & data minimization:</strong>{' '}
          {NAVIGATOR_META.nonDeterminationNotice} {NAVIGATOR_META.privacyNotice}
        </div>

        <section
          className="drcn-summary-strip"
          aria-label="Official source freshness summary"
        >
          <div className="drcn-stat-card">
            <span className="drcn-stat-value">{health.total}</span>
            <span className="drcn-stat-label">Cataloged official sources</span>
          </div>
          <div className="drcn-stat-card">
            <span className="drcn-stat-value">{health.verified}</span>
            <span className="drcn-stat-label">Verified (&lt;=180 days)</span>
          </div>
          <div className="drcn-stat-card">
            <span className="drcn-stat-value">
              {health.stale + health.superseded + health.conflict}
            </span>
            <span className="drcn-stat-label">Stale, changed, or conflicting</span>
          </div>
          <div className="drcn-stat-card">
            <span className="drcn-stat-value">{NAVIGATOR_META.referenceDate}</span>
            <span className="drcn-stat-label">Snapshot reference date</span>
          </div>
        </section>

        <div className="drcn-toolbar">
          <div className="drcn-field drcn-toolbar-field">
            <label htmlFor="drcn-state-preview">View state (includes failure previews)</label>
            <select
              id="drcn-state-preview"
              value={viewMode}
              onChange={(e) => setViewMode(e.target.value)}
            >
              <option value="live">Live catalog guidance</option>
              <option value="loading">Loading state</option>
              <option value="empty">Empty state</option>
              <option value="stale">Stale-data state</option>
              <option value="error">Error state</option>
              <option value="unavailable">Unavailable-source state</option>
            </select>
          </div>
        </div>

        <div
          className="drcn-tablist"
          role="tablist"
          aria-label="Navigator sections"
        >
          {TABS.map((tab, index) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`drcn-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={`drcn-panel-${tab.id}`}
                tabIndex={isActive ? 0 : -1}
                className={`drcn-tab${isActive ? ' is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {viewMode === 'loading' ? (
          <LoadingState
            title="Loading official guidance snapshot"
            message="Checking cataloged rules, source freshness, and authority links..."
          />
        ) : viewMode === 'error' ? (
          <ErrorState
            title="Could not load relief rule guidance"
            message="The local catalog snapshot could not be read. Retry or check official government portals directly."
            errorCode="CATALOG_READ_ERROR"
            onRetry={handleRetry}
            retryCount={retryCount}
            fallbackContent={
              <p className="drcn-meta drcn-mt">
                Official fallback:{' '}
                <OfficialLink url="https://ndmindia.mha.gov.in/" label="MHA NDMIndia" />{' '}
                ·{' '}
                <OfficialLink
                  url="https://www.india.gov.in/official-website-states-and-union-territories"
                  label="States & UTs Directory"
                />
              </p>
            }
          />
        ) : (
          <>
            {effectiveState === 'stale' && (
              <div className="drcn-callout drcn-callout--warning" role="status">
                <strong>Stale or changed rules detected:</strong> At least one
                reference for this view is older than {NAVIGATOR_META.staleAfterDays} days,
                superseded, or differs between authorities. Confirm active circulars before preparing documents.
              </div>
            )}

            {effectiveState === 'unavailable' && (
              <div className="drcn-callout drcn-callout--danger" role="alert">
                <strong>Official source unavailable here:</strong> No state-specific
                rule or live camp/application status feed is connected in this catalog. Use the{' '}
                <OfficialLink
                  url="https://www.india.gov.in/official-website-states-and-union-territories"
                  label="National Portal States & UTs Directory"
                />{' '}
                or contact your District Collector / DDMA directly.
              </div>
            )}

            <div
              id={`drcn-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`drcn-tab-${activeTab}`}
              tabIndex={0}
            >
              {activeTab === 'guidance' && (
                <div className="drcn-panel">
                  <h2 className="drcn-section-title">Select jurisdiction & assistance pathways</h2>
                  <div className="drcn-filter-grid">
                    <div className="drcn-field">
                      <label htmlFor="drcn-jurisdiction">State / UT jurisdiction</label>
                      <select
                        id="drcn-jurisdiction"
                        value={jurisdictionId}
                        onChange={(e) => setJurisdictionId(e.target.value)}
                      >
                        {JURISDICTIONS.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <fieldset className="drcn-fieldset drcn-mt">
                    <legend>What official information are you checking?</legend>
                    <div className="drcn-check-grid">
                      {PATHWAYS.map((pathway) => (
                        <label key={pathway.id} className="drcn-check-card">
                          <input
                            type="checkbox"
                            checked={selectedPathways.includes(pathway.id)}
                            onChange={() => togglePathway(pathway.id)}
                          />
                          <span>
                            <strong>{pathway.title}</strong>
                            <span className="drcn-check-desc">{pathway.summary}</span>
                          </span>
                        </label>
                      ))}
                      <label className="drcn-check-card">
                        <input
                          type="checkbox"
                          checked={includeExternalAid}
                          onChange={(e) => setIncludeExternalAid(e.target.checked)}
                        />
                        <span>
                          <strong>Insurance or separate sector scheme</strong>
                          <span className="drcn-check-desc">
                            Check whether overlap warnings apply alongside government relief.
                          </span>
                        </span>
                      </label>
                    </div>
                  </fieldset>

                  {effectiveState === 'empty' ? (
                    <div className="drcn-mt">
                      <EmptyState
                        title="No assistance pathway selected"
                        message="Select one or more pathways above to view administering authorities, document rule status, and application stages."
                        actionLabel="Show camp registration & temporary assistance"
                        onAction={() => {
                          setViewMode('live');
                          setSelectedPathways(['camp_registration', 'temporary_assistance']);
                        }}
                        compact
                      />
                    </div>
                  ) : (
                    <>
                      <section className="drcn-subsection" aria-labelledby="drcn-auth-heading">
                        <h3 id="drcn-auth-heading">
                          Administering authority chain — {guidance.jurisdiction.name}
                        </h3>
                        <ol className="drcn-authority-list">
                          {guidance.jurisdiction.authorityChain.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ol>
                      </section>

                      <section className="drcn-subsection" aria-labelledby="drcn-docs-heading">
                        <h3 id="drcn-docs-heading">Required documents (strict official-rule rule)</h3>
                        <p className="drcn-meta">
                          {guidance.jurisdiction.documentRuleNote}
                        </p>

                        <h4>Confirmed by cited official guidance</h4>
                        {guidance.confirmedDocuments.length === 0 ? (
                          <p className="drcn-callout drcn-callout--info">
                            No document requirement is confirmed in this catalog for{' '}
                            {guidance.jurisdiction.name}. Do not rely on unofficial lists — verify directly with the competent office.
                          </p>
                        ) : (
                          <ul className="drcn-list">
                            {guidance.confirmedDocuments.map((doc) => (
                              <li key={doc.id} className="drcn-card">
                                <strong>{doc.title}</strong>
                                <p>{doc.detail}</p>
                                <SourceMetaLine source={doc.source} />
                              </li>
                            ))}
                          </ul>
                        )}

                        <h4 className="drcn-mt">Not universally confirmed — verify with administering office</h4>
                        <ul className="drcn-list">
                          {guidance.unconfirmedDocuments.map((doc) => (
                            <li key={doc.id} className="drcn-card drcn-card--warning">
                              <strong>{doc.title}</strong>
                              <p>{doc.detail}</p>
                              <SourceMetaLine source={doc.source} />
                            </li>
                          ))}
                        </ul>
                      </section>

                      {guidance.ruleChanges.length > 0 && (
                        <div className="drcn-callout drcn-callout--warning" role="status">
                          <strong>Changed-rule warning:</strong>{' '}
                          {guidance.ruleChanges[0].title}. Open the{' '}
                          <button
                            type="button"
                            className="drcn-link-btn"
                            onClick={() => setActiveTab('overlaps')}
                          >
                            Changed Rules & Overlaps
                          </button>{' '}
                          tab for details.
                        </div>
                      )}

                      {guidance.overlaps.length > 0 && (
                        <div className="drcn-callout drcn-callout--info" role="status">
                          <strong>
                            {guidance.overlaps.length} overlapping scheme{' '}
                            {guidance.overlaps.length === 1 ? 'note' : 'notes'} detected:
                          </strong>{' '}
                          Keep separate records and confirm disclosure rules. Open{' '}
                          <button
                            type="button"
                            className="drcn-link-btn"
                            onClick={() => setActiveTab('overlaps')}
                          >
                            Changed Rules & Overlaps
                          </button>{' '}
                          to review.
                        </div>
                      )}

                      <section className="drcn-subsection" aria-labelledby="drcn-src-heading">
                        <h3 id="drcn-src-heading">Sources cited for this view</h3>
                        <ul className="drcn-list">
                          {guidance.sources.map((src) => (
                            <li key={src.id} className="drcn-card">
                              <div className="drcn-card-head">
                                <strong>{src.title}</strong>
                                <StatusBadge status={src.freshness.status} />
                              </div>
                              <SourceMetaLine source={src} />
                            </li>
                          ))}
                        </ul>
                      </section>

                      <section className="drcn-subsection" aria-labelledby="drcn-local-heading">
                        <h3 id="drcn-local-heading">Optional offline reminder (minimized & redacted)</h3>
                        <div className="drcn-field">
                          <label htmlFor="drcn-local-note">
                            Private checklist reminder (no IDs, bank details, phone numbers, or document copies)
                          </label>
                          <textarea
                            id="drcn-local-note"
                            rows={2}
                            value={localNote}
                            onChange={(e) => setLocalNote(e.target.value)}
                            placeholder="Example: Ask Tehsildar office for latest flood circular copy"
                          />
                        </div>
                        {noteSensitivity.hasSensitiveData && (
                          <p className="drcn-callout drcn-callout--warning" role="status">
                            <strong>Sensitive pattern detected:</strong> Aadhaar, PAN, bank, IFSC, UPI, phone, email, OTP, or reference numbers are automatically redacted from summaries and local saves.
                          </p>
                        )}
                        <label className="drcn-consent">
                          <input
                            type="checkbox"
                            checked={storageConsent}
                            onChange={(e) => setStorageConsent(e.target.checked)}
                          />
                          <span>Save my redacted selections in this browser only.</span>
                        </label>
                        <div className="drcn-actions">
                          <button
                            type="button"
                            className="drcn-btn drcn-btn--primary"
                            onClick={() => setSummaryPreview(buildLocalSummaryText(guidance, localNote))}
                          >
                            Preview redacted summary
                          </button>
                          <button
                            type="button"
                            className="drcn-btn"
                            onClick={handleSaveLocal}
                          >
                            Save locally
                          </button>
                          <button
                            type="button"
                            className="drcn-btn"
                            onClick={handleClearLocal}
                          >
                            Clear local data
                          </button>
                        </div>
                        {storageStatus && (
                          <p className="drcn-meta" role="status">
                            {storageStatus}
                          </p>
                        )}
                        {summaryPreview && (
                          <pre className="drcn-pre drcn-mt">{summaryPreview}</pre>
                        )}
                      </section>
                    </>
                  )}
                </div>
              )}

              {activeTab === 'stages' && <StagesPanel stages={guidance.stages} />}

              {activeTab === 'overlaps' && (
                <OverlapAndChangesPanel
                  ruleChanges={guidance.ruleChanges}
                  overlaps={guidance.overlaps}
                />
              )}

              {activeTab === 'sources' && (
                <SourcesPanel
                  sources={filteredSources}
                  jurisdictions={JURISDICTIONS}
                  filters={sourceFilters}
                  onFilterChange={(patch) =>
                    setSourceFilters((prev) => ({ ...prev, ...patch }))
                  }
                  onResetFilters={() => setSourceFilters(DEFAULT_SOURCE_FILTERS)}
                />
              )}

              {activeTab === 'appeals' && (
                <AppealAndCorrectionPanel
                  jurisdiction={guidance.jurisdiction}
                  appealSources={guidance.appealSources}
                />
              )}

              {activeTab === 'glossary' && <GlossaryPanel />}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
