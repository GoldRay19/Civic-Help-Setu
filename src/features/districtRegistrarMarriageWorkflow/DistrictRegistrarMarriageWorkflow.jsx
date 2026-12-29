/**
 * @file DistrictRegistrarMarriageWorkflow.jsx
 * @description Main responsive, WCAG-accessible workspace for Issue #6474:
 * District Registrar Marriage Certificate Correction and Delayed Registration Workflow.
 */

import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  ALLOWED_OFFICIAL_HOSTS,
  CORRECTION_TYPES,
  CROSS_LINKS,
  DEFAULT_REFERENCE_DATE,
  LEGAL_FRAMEWORKS,
  NON_IMPERSONATION_NOTICE,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
  WORKFLOW_TYPES,
} from './catalog.js';
import {
  buildWorkflowPlan,
  filterOfficialSources,
  getDocumentsForWorkflow,
  summarizeSourceHealth,
} from './engine.js';
import { safeHttpsUrl } from './privacy.js';
import { clearTrackerState, loadTrackerState, saveTrackerState } from './storage.js';
import { getCopy, MARRIAGE_GLOSSARY, SUPPORTED_LOCALES } from './translations.js';
import PreparationTrackerPanel from './PreparationTrackerPanel.jsx';
import './workspace.css';

const TAB_KEYS = ['planner', 'sources', 'documents', 'tracker', 'glossary'];

function badgeClassForStatus(status) {
  if (status === 'verified') return 'drmw-badge drmw-badge--verified';
  if (status === 'unavailable' || status === 'conflicting') {
    return 'drmw-badge drmw-badge--unavailable';
  }
  return 'drmw-badge drmw-badge--stale';
}

export default function DistrictRegistrarMarriageWorkflow({
  initialTab = 'planner',
  initialLoadState = 'ready',
  asOfDate = DEFAULT_REFERENCE_DATE,
  simulateLoadError = false,
}) {
  const [locale, setLocale] = useState('en');
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'planner',
  );
  const [loadState, setLoadState] = useState(simulateLoadError ? 'error' : initialLoadState);
  const [retryCount, setRetryCount] = useState(0);
  const [lowBandwidth, setLowBandwidth] = useState(false);

  const [stateCode, setStateCode] = useState('DL');
  const [districtId, setDistrictId] = useState('dl-central');
  const [frameworkId, setFrameworkId] = useState('hindu_marriage_act');
  const [workflowType, setWorkflowType] = useState('correction');
  const [correctionType, setCorrectionType] = useState('clerical');

  const [sourceQuery, setSourceQuery] = useState('');
  const [sourceStateFilter, setSourceStateFilter] = useState('ALL');
  const [sourceStatusFilter, setSourceStatusFilter] = useState('all');

  const [storageState, setStorageState] = useState(() => loadTrackerState());
  const tabRefs = useRef([]);
  const copy = getCopy(locale);

  const activeState = STATE_PROFILES.find((s) => s.code === stateCode) || STATE_PROFILES[0];
  const resolvedDistrictId = activeState.districts.some((d) => d.id === districtId)
    ? districtId
    : activeState.districts[0].id;

  const plan = useMemo(
    () =>
      buildWorkflowPlan({
        stateCode,
        districtId: resolvedDistrictId,
        frameworkId,
        workflowType,
        correctionType,
        asOfDate,
      }),
    [stateCode, resolvedDistrictId, frameworkId, workflowType, correctionType, asOfDate],
  );

  const sourceHealth = useMemo(
    () => summarizeSourceHealth(OFFICIAL_SOURCES, asOfDate),
    [asOfDate],
  );

  const filteredSources = useMemo(
    () =>
      filterOfficialSources(OFFICIAL_SOURCES, {
        query: sourceQuery,
        stateCode: sourceStateFilter,
        statusFilter: sourceStatusFilter,
        asOfDate,
      }),
    [sourceQuery, sourceStateFilter, sourceStatusFilter, asOfDate],
  );

  const documentsForPlan = useMemo(
    () => getDocumentsForWorkflow(workflowType, stateCode),
    [workflowType, stateCode],
  );

  const completedChecklistCount = documentsForPlan.filter(
    (doc) => Boolean(storageState.checklistDone[`${workflowType}:${doc.id}`]),
  ).length;

  function persist(nextEntries, nextChecklist) {
    setStorageState((prev) => ({
      ...prev,
      entries: nextEntries,
      checklistDone: nextChecklist,
    }));
    saveTrackerState({ entries: nextEntries, checklistDone: nextChecklist });
  }

  function toggleDocumentCheck(docId) {
    const key = `${workflowType}:${docId}`;
    const nextChecklist = {
      ...storageState.checklistDone,
      [key]: !storageState.checklistDone[key],
    };
    persist(storageState.entries, nextChecklist);
  }

  function handleClearAllLocal() {
    clearTrackerState();
    setStorageState({
      entries: [],
      checklistDone: {},
      recoveredFromCorruption: false,
      usedFallbackStorage: false,
    });
  }

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    else return;

    event.preventDefault();
    setActiveTab(TAB_KEYS[nextIndex]);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleRetry() {
    setRetryCount((prev) => prev + 1);
    setLoadState('ready');
  }

  return (
    <main className={`drmw-page${lowBandwidth ? ' drmw-page--low-bandwidth' : ''}`}>
      <StandardPageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        subtitle={copy.subtitle}
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Marriage Registrar Workflow' },
        ]}
      />

      <div className="drmw-toolbar drmw-no-print">
        <div className="drmw-btn-row" role="group" aria-label="Language selector">
          {SUPPORTED_LOCALES.map((item) => (
            <button
              key={item.code}
              type="button"
              className={`drmw-btn${locale === item.code ? ' drmw-btn--primary' : ''}`}
              aria-pressed={locale === item.code}
              onClick={() => setLocale(item.code)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="drmw-btn-row">
          <button
            type="button"
            className="drmw-btn"
            aria-pressed={lowBandwidth}
            onClick={() => setLowBandwidth((prev) => !prev)}
          >
            {lowBandwidth ? copy.lowBandwidthOn : copy.lowBandwidthOff}
          </button>
          <button type="button" className="drmw-btn" onClick={() => window.print()}>
            Print guide
          </button>
        </div>
      </div>

      <aside className="drmw-banner" role="note" aria-label={copy.disclaimerTitle}>
        <strong>{copy.disclaimerTitle}</strong>
        {NON_IMPERSONATION_NOTICE}
      </aside>

      <section className="drmw-card" aria-label={copy.sourceHealthTitle}>
        <strong>
          {copy.sourceHealthTitle} (Reference date: {asOfDate})
        </strong>
        <div className="drmw-health-row">
          <span className="drmw-badge drmw-badge--verified">Verified: {sourceHealth.verified}</span>
          <span className="drmw-badge drmw-badge--stale">Aging: {sourceHealth.aging}</span>
          <span className="drmw-badge drmw-badge--stale">Stale (&gt;180d): {sourceHealth.stale}</span>
          <span className="drmw-badge drmw-badge--unavailable">
            Unavailable: {sourceHealth.unavailable}
          </span>
          <span className="drmw-badge drmw-badge--conflicting">
            Overlap: {sourceHealth.conflicting}
          </span>
          <span className="drmw-badge drmw-badge--incomplete">
            Pending Check: {sourceHealth.incomplete}
          </span>
        </div>
      </section>

      {loadState === 'loading' && (
        <LoadingState
          title="Loading marriage registrar workflow"
          message="Preparing official source metadata and jurisdiction rules..."
        />
      )}

      {loadState === 'error' && (
        <ErrorState
          title="Unable to load workflow snapshot"
          errorCode="SOURCE_SNAPSHOT_UNAVAILABLE"
          message="The official source metadata could not be loaded right now. Retry or verify directly at https://services.india.gov.in/."
          onRetry={handleRetry}
          retryLabel={copy.retryLabel}
          retryCount={retryCount}
        />
      )}

      {loadState === 'ready' && (
        <>
          <div role="tablist" aria-label="Marriage workflow sections" className="drmw-tablist drmw-no-print">
            {TAB_KEYS.map((key, index) => (
              <button
                key={key}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`drmw-tab-${key}`}
                type="button"
                role="tab"
                aria-selected={activeTab === key}
                aria-controls={`drmw-panel-${key}`}
                tabIndex={activeTab === key ? 0 : -1}
                className="drmw-tab"
                onClick={() => setActiveTab(key)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {copy.tabs[key]}
              </button>
            ))}
          </div>

          {activeTab === 'planner' && (
            <section
              id="drmw-panel-planner"
              role="tabpanel"
              aria-labelledby="drmw-tab-planner"
            >
              <div className="drmw-card">
                <h2>Jurisdiction &amp; Workflow Selector</h2>
                <div className="drmw-grid">
                  <div className="drmw-field">
                    <label htmlFor="drmw-state-select">State / Union Territory</label>
                    <select
                      id="drmw-state-select"
                      value={stateCode}
                      onChange={(e) => {
                        const next = e.target.value;
                        setStateCode(next);
                        const found = STATE_PROFILES.find((s) => s.code === next);
                        if (found && found.districts[0]) setDistrictId(found.districts[0].id);
                      }}
                    >
                      {STATE_PROFILES.map((s) => (
                        <option key={s.code} value={s.code}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="drmw-field">
                    <label htmlFor="drmw-district-select">District / Municipal Zone</label>
                    <select
                      id="drmw-district-select"
                      value={resolvedDistrictId}
                      onChange={(e) => setDistrictId(e.target.value)}
                    >
                      {activeState.districts.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="drmw-field">
                    <label htmlFor="drmw-framework-select">Applicable Legal Framework</label>
                    <select
                      id="drmw-framework-select"
                      value={frameworkId}
                      onChange={(e) => setFrameworkId(e.target.value)}
                    >
                      {LEGAL_FRAMEWORKS.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="drmw-field">
                    <label htmlFor="drmw-workflow-select">What do you need help with?</label>
                    <select
                      id="drmw-workflow-select"
                      value={workflowType}
                      onChange={(e) => setWorkflowType(e.target.value)}
                    >
                      {WORKFLOW_TYPES.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {workflowType === 'correction' && (
                    <div className="drmw-field">
                      <label htmlFor="drmw-correction-type">Type of correction</label>
                      <select
                        id="drmw-correction-type"
                        value={correctionType}
                        onChange={(e) => setCorrectionType(e.target.value)}
                      >
                        {CORRECTION_TYPES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>

              {plan.hasFlaggedSource && (
                <div className="drmw-banner drmw-banner--warning" role="status">
                  <strong>Source verification warning</strong>
                  One or more official sources linked to {plan.stateProfile.name} are marked stale,
                  overlapping, pending verification, or unavailable. Confirm current notices directly
                  before paying fees or travelling.
                </div>
              )}

              <div className="drmw-card">
                <h2>Competent Authority: {plan.stateProfile.authorityName}</h2>
                <p className="drmw-meta">
                  <strong>{copy.departmentLabel}:</strong> {plan.stateProfile.nodalDepartment}
                </p>
                <p className="drmw-meta">
                  <strong>District note ({plan.district.name}):</strong> {plan.district.officeNote}
                </p>
                <p className="drmw-meta">
                  <strong>Territorial rule:</strong> {plan.stateProfile.residencyRule}
                </p>
                <p className="drmw-meta">
                  <strong>Witness rule:</strong> {plan.framework.witnessRule}
                </p>
                <div className="drmw-btn-row" style={{ marginTop: '0.75rem' }}>
                  {plan.appointmentUrl && (
                    <a
                      href={plan.appointmentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="drmw-btn drmw-btn--primary"
                    >
                      Official Appointment / Filing Portal
                    </a>
                  )}
                  {plan.statusUrl && plan.statusUrl !== plan.appointmentUrl && (
                    <a
                      href={plan.statusUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="drmw-btn"
                    >
                      Check Official Status Portal
                    </a>
                  )}
                </div>
              </div>

              <div className="drmw-card">
                <h3>Recommended Steps — {plan.workflow.label}</h3>
                <p className="drmw-meta">{plan.highlightNote}</p>
                <ol className="drmw-list">
                  {plan.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>

              <div className="drmw-card">
                <h3>Escalation Ladder for Rejections or Prolonged Delays</h3>
                <div className="drmw-table-wrap">
                  <table className="drmw-table">
                    <thead>
                      <tr>
                        <th scope="col">Stage</th>
                        <th scope="col">Authority</th>
                        <th scope="col">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {plan.escalationLadder.map((row) => (
                        <tr key={row.level}>
                          <td>{row.level}</td>
                          <td>{row.authority}</td>
                          <td>{row.action}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="drmw-card">
                <h3>Sources Backing This Plan</h3>
                {plan.sources.map((src) => (
                  <article key={src.id} className="drmw-source-card">
                    <div className="drmw-toolbar" style={{ marginBottom: '0.25rem' }}>
                      <strong>{src.title}</strong>
                      <span className={badgeClassForStatus(src.freshness.status)}>
                        {src.freshness.label}
                      </span>
                    </div>
                    <p className="drmw-meta">
                      {copy.jurisdictionLabel}: {src.jurisdiction} · {copy.lastVerifiedLabel}:{' '}
                      {src.lastVerifiedDate || copy.notRecorded}
                    </p>
                    {src.freshness.warning && (
                      <p className="drmw-meta" role="note">
                        Warning: {src.freshness.warning}
                      </p>
                    )}
                    {src.freshness.safeUrl && (
                      <a
                        className="drmw-link"
                        href={src.freshness.safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {copy.openSource}: {src.freshness.safeUrl}
                      </a>
                    )}
                  </article>
                ))}
              </div>
            </section>
          )}

          {activeTab === 'sources' && (
            <section
              id="drmw-panel-sources"
              role="tabpanel"
              aria-labelledby="drmw-tab-sources"
            >
              <div className="drmw-card">
                <h2>Official Government Source Directory</h2>
                <div className="drmw-grid">
                  <div className="drmw-field">
                    <label htmlFor="drmw-source-query">Search sources</label>
                    <input
                      id="drmw-source-query"
                      type="search"
                      value={sourceQuery}
                      placeholder="e.g., TNREGINET, Kaveri, CPGRAMS"
                      onChange={(e) => setSourceQuery(e.target.value)}
                    />
                  </div>
                  <div className="drmw-field">
                    <label htmlFor="drmw-source-state">Filter by state / scope</label>
                    <select
                      id="drmw-source-state"
                      value={sourceStateFilter}
                      onChange={(e) => setSourceStateFilter(e.target.value)}
                    >
                      <option value="ALL">All States &amp; Central Statutes</option>
                      {STATE_PROFILES.filter((s) => s.code !== 'OTHER').map((s) => (
                        <option key={s.code} value={s.code}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="drmw-field">
                    <label htmlFor="drmw-source-status">Verification status</label>
                    <select
                      id="drmw-source-status"
                      value={sourceStatusFilter}
                      onChange={(e) => setSourceStatusFilter(e.target.value)}
                    >
                      <option value="all">All statuses</option>
                      <option value="verified">Verified only</option>
                      <option value="flagged">Flagged (stale / unavailable / overlap / pending)</option>
                      <option value="stale">Stale (&gt;180 days)</option>
                      <option value="unavailable">Unavailable</option>
                      <option value="conflicting">Jurisdiction overlap</option>
                      <option value="incomplete">Pending verification</option>
                    </select>
                  </div>
                </div>
              </div>

              {filteredSources.length === 0 ? (
                <EmptyState
                  title={copy.noSourcesTitle}
                  message={copy.noSourcesMessage}
                  actionLabel={copy.resetFilters}
                  onAction={() => {
                    setSourceQuery('');
                    setSourceStateFilter('ALL');
                    setSourceStatusFilter('all');
                  }}
                />
              ) : (
                filteredSources.map((src) => {
                  const verifiedUrl = safeHttpsUrl(src.url, ALLOWED_OFFICIAL_HOSTS);
                  return (
                    <article key={src.id} className="drmw-source-card">
                      <div className="drmw-toolbar" style={{ marginBottom: '0.25rem' }}>
                        <strong>{src.title}</strong>
                        <span className={badgeClassForStatus(src.freshness.status)}>
                          {src.freshness.label}
                        </span>
                      </div>
                      <p className="drmw-meta">
                        {copy.jurisdictionLabel}: {src.jurisdiction} · {copy.departmentLabel}:{' '}
                        {src.department}
                      </p>
                      <p className="drmw-meta">
                        {copy.lastVerifiedLabel}: {src.lastVerifiedDate || copy.notRecorded}
                      </p>
                      <p style={{ margin: '0.4rem 0' }}>{src.note}</p>
                      {src.freshness.warning && (
                        <p className="drmw-meta" role="note">
                          Caution: {src.freshness.warning}
                        </p>
                      )}
                      {verifiedUrl && (
                        <a
                          className="drmw-link"
                          href={verifiedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {copy.openSource}: {verifiedUrl}
                        </a>
                      )}
                    </article>
                  );
                })
              )}
            </section>
          )}

          {activeTab === 'documents' && (
            <section
              id="drmw-panel-documents"
              role="tabpanel"
              aria-labelledby="drmw-tab-documents"
            >
              <div className="drmw-card">
                <div className="drmw-toolbar">
                  <div>
                    <h2>Document Checklist — {plan.workflow.label}</h2>
                    <p className="drmw-meta">
                      State: {activeState.name} · {completedChecklistCount} of{' '}
                      {documentsForPlan.length} checked locally
                    </p>
                  </div>
                  <div className="drmw-field" style={{ minWidth: 220 }}>
                    <label htmlFor="drmw-doc-workflow">Switch workflow checklist</label>
                    <select
                      id="drmw-doc-workflow"
                      value={workflowType}
                      onChange={(e) => setWorkflowType(e.target.value)}
                    >
                      {WORKFLOW_TYPES.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <ul className="drmw-checklist">
                  {documentsForPlan.map((doc) => {
                    const checked = Boolean(storageState.checklistDone[`${workflowType}:${doc.id}`]);
                    return (
                      <li key={doc.id}>
                        <label>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleDocumentCheck(doc.id)}
                          />
                          <span>
                            <strong>{doc.title}</strong>{' '}
                            <span className="drmw-meta">
                              ({doc.required ? 'Typically required' : 'Conditional / as notified'})
                            </span>
                            <br />
                            <span className="drmw-meta">{doc.examples}</span>
                            {doc.note && (
                              <>
                                <br />
                                <span className="drmw-meta">{doc.note}</span>
                              </>
                            )}
                            {doc.stateVariationNote && (
                              <>
                                <br />
                                <span className="drmw-meta">
                                  State variation: {doc.stateVariationNote}
                                </span>
                              </>
                            )}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </section>
          )}

          {activeTab === 'tracker' && (
            <div
              id="drmw-panel-tracker"
              role="tabpanel"
              aria-labelledby="drmw-tab-tracker"
            >
              <PreparationTrackerPanel
                entries={storageState.entries}
                onEntriesChange={(next) => persist(next, storageState.checklistDone)}
                onClearAll={handleClearAllLocal}
                recoveredFromCorruption={storageState.recoveredFromCorruption}
                copy={copy}
                asOfDate={asOfDate}
              />
            </div>
          )}

          {activeTab === 'glossary' && (
            <section
              id="drmw-panel-glossary"
              role="tabpanel"
              aria-labelledby="drmw-tab-glossary"
            >
              <div className="drmw-card">
                <h2>Plain-Language Legal &amp; Registrar Glossary</h2>
                {MARRIAGE_GLOSSARY.map((item) => (
                  <article key={item.term} className="drmw-source-card">
                    <h3>{item.term}</h3>
                    <p style={{ margin: 0 }}>{item.plain}</p>
                  </article>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <section className="drmw-card drmw-no-print" aria-labelledby="drmw-cross-links-heading">
        <h2 id="drmw-cross-links-heading">{copy.crossLinksTitle}</h2>
        <div className="drmw-cross-links">
          {CROSS_LINKS.map((item) => (
            <Link key={item.to} to={item.to} className="drmw-cross-link">
              <strong>{item.label}</strong>
              <p className="drmw-meta">{item.note}</p>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
