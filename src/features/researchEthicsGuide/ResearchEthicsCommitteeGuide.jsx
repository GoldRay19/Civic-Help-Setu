/**
 * @file ResearchEthicsCommitteeGuide.jsx
 * @description Accessible, university-configurable guide to research ethics committee
 * submission, amendment, continuing review, adverse-event reporting, query responses,
 * vulnerable-participant guidance, and local privacy-safe milestone tracking (Issue #6216).
 */

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AUTHORITATIVE_SOURCES,
  CATALOG_REFERENCE_DATE,
  CATALOG_VERSION,
  COMMON_SUBMISSION_STAGES,
  DEFAULT_STALE_THRESHOLD_DAYS,
  DISCLOSURES,
  DOCUMENT_CHECKLISTS,
  ETHICS_GLOSSARY,
  INSTITUTION_TEMPLATES,
  POLICY_VERSION_HISTORY,
  QUERY_RESPONSE_GUIDE,
  SUBMISSION_PATHS,
  VULNERABLE_PARTICIPANTS_GUIDANCE,
} from './catalog.js';
import {
  ALLOWED_DOC_TYPES,
  ALLOWED_MILESTONE_TYPES,
  buildAmendmentComparison,
  buildSafeExportPayload,
  detectSensitiveResearchData,
  detectSourceConflicts,
  evaluateMeetingCalendar,
  evaluateSourceFreshness,
  filterChecklistsByPathway,
  filterGlossary,
  filterSources,
  loadEthicsSourceBundle,
  normalizeSafeUrl,
  validateDocumentVersionEntry,
  validateInstitutionConfig,
  validateMilestoneEntry,
} from './ethicsEngine.js';
import { clearLocalState, loadLocalState, saveLocalState } from './storage.js';
import './ethicsGuide.css';

const TABS = [
  { id: 'overview', label: 'Overview & Paths' },
  { id: 'checklists', label: 'Checklists' },
  { id: 'query', label: 'Query Response' },
  { id: 'tracker', label: 'Local Tracker' },
  { id: 'sources', label: 'Sources & History' },
  { id: 'glossary', label: 'Glossary' },
];

const DOC_TYPE_LABELS = {
  protocol: 'Research Protocol',
  pis: 'Participant Information Sheet (PIS)',
  consent: 'Consent / Assent Form',
  amendment_cover: 'Amendment Cover / Summary',
  redline: 'Tracked-Changes Copy',
  translation: 'Translated Version',
  other: 'Supporting Document',
};

const MILESTONE_LABELS = {
  draft_prepared: 'Draft prepared',
  supervisor_signed: 'Supervisor / PI endorsed',
  submitted: 'Submitted to committee',
  query_received: 'Committee query received',
  revision_submitted: 'Revision response submitted',
  approved: 'Written approval received',
  amendment_submitted: 'Amendment submitted',
  renewal_submitted: 'Renewal / continuing review submitted',
  adverse_event_reported: 'Adverse event / deviation reported',
};

function SafeExternalLink({ url, children, className = '' }) {
  const safe = normalizeSafeUrl(url);
  if (!safe) {
    return <span className="reg-muted">{children} (URL unavailable or invalid)</span>;
  }
  return (
    <a href={safe} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

function triggerJsonDownload(filename, payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ResearchEthicsCommitteeGuide({
  sourceMode = 'default',
  initialSources = null,
  initialLoading = false,
  referenceDate = CATALOG_REFERENCE_DATE,
  meetingCalendarOverride = null,
}) {
  const saved = useMemo(() => loadLocalState('workspace').state, []);

  const [activeTab, setActiveTab] = useState('overview');
  const [selectedTemplateId, setSelectedTemplateId] = useState(
    saved?.templateId || INSTITUTION_TEMPLATES[0].id,
  );
  const [customConfig, setCustomConfig] = useState(saved?.customConfig || null);
  const [showConfigEditor, setShowConfigEditor] = useState(false);
  const [configDraft, setConfigDraft] = useState(() => {
    const base = INSTITUTION_TEMPLATES.find((t) => t.id === (saved?.templateId || INSTITUTION_TEMPLATES[0].id))
      || INSTITUTION_TEMPLATES[0];
    return {
      institutionName: saved?.customConfig?.institutionName || base.institutionName,
      committeeName: saved?.customConfig?.committeeName || base.committeeName,
      jurisdiction: saved?.customConfig?.jurisdiction || base.jurisdiction,
      officialPolicyUrl: saved?.customConfig?.officialPolicyUrl || base.officialPolicyUrl || '',
    };
  });
  const [configErrors, setConfigErrors] = useState([]);

  const [activePathwayId, setActivePathwayId] = useState(saved?.pathwayId || 'initial_review');
  const [checkedItemIds, setCheckedItemIds] = useState(saved?.checkedItemIds || []);
  const [applicationReference, setApplicationReference] = useState(saved?.applicationReference || '');
  const [documentVersions, setDocumentVersions] = useState(saved?.documentVersions || []);
  const [milestones, setMilestones] = useState(saved?.milestones || []);

  // Tracker forms
  const [docForm, setDocForm] = useState({
    docType: 'protocol',
    versionName: '',
    versionDate: referenceDate,
    stage: 'draft',
    note: '',
  });
  const [docErrors, setDocErrors] = useState([]);

  const [milestoneForm, setMilestoneForm] = useState({
    type: 'submitted',
    date: referenceDate,
    reference: '',
    note: '',
  });
  const [milestoneErrors, setMilestoneErrors] = useState([]);
  const [storageNotice, setStorageNotice] = useState(null);

  // Source retrieval state
  const [sourceLoadState, setSourceLoadState] = useState(initialLoading ? 'loading' : 'ready');
  const [sourceError, setSourceError] = useState(null);
  const [sourceStatusMessage, setSourceStatusMessage] = useState(null);
  const [sources, setSources] = useState(() =>
    Array.isArray(initialSources) ? initialSources : AUTHORITATIVE_SOURCES,
  );
  const [historyRecords, setHistoryRecords] = useState(POLICY_VERSION_HISTORY);
  const [retryCount, setRetryCount] = useState(0);

  // Filters
  const [sourceFilters, setSourceFilters] = useState({
    jurisdiction: 'all',
    status: 'all',
    query: '',
  });
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [glossaryCategory, setGlossaryCategory] = useState('all');

  const tabRefs = useRef([]);
  const headingId = useId();

  // Async source loader supporting loading, empty, error, stale, and unavailable states.
  useEffect(() => {
    let cancelled = false;
    const shouldFetchAsync =
      (!initialLoading && sourceMode !== 'default') ||
      retryCount > 0;

    if (!shouldFetchAsync) {
      return undefined;
    }

    async function fetchSources() {
      setSourceLoadState('loading');
      setSourceError(null);
      try {
        const bundle = await loadEthicsSourceBundle({
          mode: retryCount > 0 && sourceMode === 'error' ? 'default' : sourceMode,
          customSources: initialSources,
        });
        if (cancelled) return;
        setSources(bundle.sources);
        setHistoryRecords(bundle.history);
        setSourceStatusMessage(bundle.message);
        setSourceLoadState(bundle.status);
      } catch (err) {
        if (cancelled) return;
        setSources([]);
        setSourceError(err?.message || 'Source metadata could not be loaded.');
        setSourceLoadState('error');
      }
    }

    fetchSources();
    return () => {
      cancelled = true;
    };
  }, [sourceMode, initialSources, initialLoading, retryCount]);

  // Persist non-sensitive local preparation state.
  useEffect(() => {
    const result = saveLocalState('workspace', {
      templateId: selectedTemplateId,
      customConfig,
      pathwayId: activePathwayId,
      checkedItemIds,
      applicationReference,
      documentVersions,
      milestones,
    });
    if (result.blockedByPrivacy) {
      setStorageNotice({
        type: 'danger',
        text: `Local save paused to protect privacy: ${result.findings.map((f) => f.label).join(', ')}. Remove sensitive text before saving.`,
      });
    } else {
      setStorageNotice((prev) => (prev?.type === 'danger' ? null : prev));
    }
  }, [selectedTemplateId, customConfig, activePathwayId, checkedItemIds, applicationReference, documentVersions, milestones]);

  const activeTemplate = useMemo(
    () => INSTITUTION_TEMPLATES.find((t) => t.id === selectedTemplateId) || INSTITUTION_TEMPLATES[0],
    [selectedTemplateId],
  );

  const effectiveInstitution = useMemo(
    () => ({
      ...activeTemplate,
      institutionName: customConfig?.institutionName || activeTemplate.institutionName,
      committeeName: customConfig?.committeeName || activeTemplate.committeeName,
      jurisdiction: customConfig?.jurisdiction || activeTemplate.jurisdiction,
      officialPolicyUrl:
        customConfig?.officialPolicyUrl !== undefined
          ? customConfig.officialPolicyUrl
          : activeTemplate.officialPolicyUrl,
      isCustomConfigured: Boolean(customConfig),
    }),
    [activeTemplate, customConfig],
  );

  const activePathway = useMemo(
    () => SUBMISSION_PATHS.find((p) => p.id === activePathwayId) || SUBMISSION_PATHS[0],
    [activePathwayId],
  );

  const calendarEvaluation = useMemo(
    () => evaluateMeetingCalendar(meetingCalendarOverride || activeTemplate.officialCalendar, referenceDate),
    [meetingCalendarOverride, activeTemplate.officialCalendar, referenceDate],
  );

  const filteredChecklists = useMemo(
    () => filterChecklistsByPathway(DOCUMENT_CHECKLISTS, activePathwayId),
    [activePathwayId],
  );

  const pathwayChecklistIds = useMemo(
    () => filteredChecklists.flatMap((g) => g.items.map((i) => i.id)),
    [filteredChecklists],
  );

  const checkedInActivePathway = useMemo(
    () => pathwayChecklistIds.filter((id) => checkedItemIds.includes(id)).length,
    [pathwayChecklistIds, checkedItemIds],
  );

  const sourceConflicts = useMemo(() => detectSourceConflicts(sources), [sources]);

  const jurisdictionOptions = useMemo(
    () => Array.from(new Set(sources.map((s) => s.jurisdiction))).sort(),
    [sources],
  );

  const filteredSources = useMemo(
    () => filterSources(sources, sourceFilters, referenceDate),
    [sources, sourceFilters, referenceDate],
  );

  const sourceFreshnessSummary = useMemo(() => {
    const counts = {
      current: 0,
      stale: 0,
      superseded: 0,
      unavailable: 0,
      conflicting: 0,
      unverified: 0,
      future_effective: 0,
    };
    for (const s of sources) {
      const ev = evaluateSourceFreshness(s, referenceDate);
      counts[ev.status] = (counts[ev.status] || 0) + 1;
    }
    return counts;
  }, [sources, referenceDate]);

  const glossaryCategories = useMemo(
    () => Array.from(new Set(ETHICS_GLOSSARY.map((g) => g.category))).sort(),
    [],
  );

  const filteredGlossary = useMemo(
    () => filterGlossary(ETHICS_GLOSSARY, { query: glossaryQuery, category: glossaryCategory }),
    [glossaryQuery, glossaryCategory],
  );

  const amendmentSummary = useMemo(
    () => buildAmendmentComparison(documentVersions),
    [documentVersions],
  );

  const appRefPrivacyCheck = useMemo(
    () => detectSensitiveResearchData(applicationReference),
    [applicationReference],
  );

  const handleTemplateChange = (nextId) => {
    const next = INSTITUTION_TEMPLATES.find((t) => t.id === nextId) || INSTITUTION_TEMPLATES[0];
    setSelectedTemplateId(next.id);
    setCustomConfig(null);
    setConfigErrors([]);
    setConfigDraft({
      institutionName: next.institutionName,
      committeeName: next.committeeName,
      jurisdiction: next.jurisdiction,
      officialPolicyUrl: next.officialPolicyUrl || '',
    });
  };

  const handleSaveInstitutionConfig = (e) => {
    e.preventDefault();
    const res = validateInstitutionConfig(configDraft);
    if (!res.valid) {
      setConfigErrors(res.errors);
      return;
    }
    setConfigErrors([]);
    setCustomConfig(res.config);
    setShowConfigEditor(false);
    setStorageNotice({ type: 'success', text: 'Custom institution details saved locally.' });
  };

  const handleToggleChecklist = (id) => {
    setCheckedItemIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleAddDocumentVersion = (e) => {
    e.preventDefault();
    const res = validateDocumentVersionEntry(docForm);
    if (!res.valid) {
      setDocErrors(res.errors);
      return;
    }
    setDocErrors([]);
    setDocumentVersions((prev) => [...prev, res.entry]);
    setDocForm((prev) => ({
      ...prev,
      versionName: '',
      note: '',
    }));
  };

  const handleRemoveDocumentVersion = (id) => {
    setDocumentVersions((prev) => prev.filter((v) => v.id !== id));
  };

  const handleAddMilestone = (e) => {
    e.preventDefault();
    const res = validateMilestoneEntry(milestoneForm);
    if (!res.valid) {
      setMilestoneErrors(res.errors);
      return;
    }
    setMilestoneErrors([]);
    setMilestones((prev) => [...prev, res.entry]);
    setMilestoneForm((prev) => ({
      ...prev,
      reference: '',
      note: '',
    }));
  };

  const handleRemoveMilestone = (id) => {
    setMilestones((prev) => prev.filter((m) => m.id !== id));
  };

  const handleExportSummary = () => {
    const payload = buildSafeExportPayload({
      institution: effectiveInstitution,
      pathwayId: activePathwayId,
      applicationReference,
      documentVersions,
      milestones,
      checkedItemIds,
    });
    triggerJsonDownload('ethics-preparation-summary.json', payload);
  };

  const handleClearLocalWorkspace = () => {
    clearLocalState('workspace');
    setCustomConfig(null);
    setCheckedItemIds([]);
    setApplicationReference('');
    setDocumentVersions([]);
    setMilestones([]);
    setDocErrors([]);
    setMilestoneErrors([]);
    setStorageNotice({ type: 'info', text: 'Local browser tracker cleared.' });
  };

  const handleTabKeyDown = (e, index) => {
    let nextIndex = null;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (e.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (e.key === 'Home') nextIndex = 0;
    if (e.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      e.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const renderSourceStatusBanner = () => {
    if (sourceLoadState === 'loading') {
      return (
        <div className="reg-callout reg-callout--info" role="status" aria-live="polite">
          <p><strong>Loading source metadata…</strong> Checking authoritative references and verification dates.</p>
        </div>
      );
    }
    if (sourceLoadState === 'error') {
      return (
        <div className="reg-callout reg-callout--danger" role="alert">
          <p><strong>Source retrieval failed:</strong> {sourceError || 'Unable to load source records.'}</p>
          <p className="reg-muted">You can retry retrieval or continue using your university’s official ethics portal directly.</p>
          <div className="reg-btn-row">
            <button type="button" className="reg-btn" onClick={() => setRetryCount((c) => c + 1)}>
              Retry source retrieval
            </button>
          </div>
        </div>
      );
    }
    if (sourceLoadState === 'unavailable') {
      return (
        <div className="reg-callout reg-callout--danger" role="alert">
          <p><strong>Sources unavailable:</strong> {sourceStatusMessage}</p>
          <div className="reg-btn-row">
            <button type="button" className="reg-btn" onClick={() => setRetryCount((c) => c + 1)}>
              Check again
            </button>
          </div>
        </div>
      );
    }
    if (sourceLoadState === 'stale') {
      return (
        <div className="reg-callout reg-callout--warning" role="status">
          <p><strong>Stale source metadata:</strong> {sourceStatusMessage}</p>
        </div>
      );
    }
    if (sourceLoadState === 'empty') {
      return (
        <div className="reg-callout reg-callout--neutral" role="status">
          <p><strong>No source records available:</strong> {sourceStatusMessage || 'No records were returned.'}</p>
        </div>
      );
    }
    return null;
  };

  return (
    <main className="reg-workspace" aria-labelledby={headingId}>
      <Link to="/learn" className="reg-back-link">
        &larr; Back to learning tools
      </Link>

      <header className="reg-hero">
        <p className="reg-kicker">
          Research Ethics Governance Guide · Version {CATALOG_VERSION} · Reference Date {referenceDate}
        </p>
        <h1 id={headingId}>Public University Research Ethics Committee Submission &amp; Amendment Guide</h1>
        <p className="reg-lead">
          Configure your institution’s committee details, review separate initial, amendment, renewal,
          and adverse-event pathways, prepare versioned documents, and track milestones locally without
          storing participant data.
        </p>
      </header>

      <section className="reg-banners" aria-label="Important disclosures">
        <div className="reg-callout reg-callout--danger" role="note">
          <p><strong>Approval Before Research:</strong> {DISCLOSURES.approvalRequiredNotice}</p>
        </div>
        <div className="reg-callout reg-callout--warning" role="note">
          <p><strong>Not Universal Rules or Official Approval:</strong> {DISCLOSURES.nonUniversalNotice}</p>
        </div>
        <div className="reg-callout reg-callout--info" role="note">
          <p><strong>Privacy Safeguard:</strong> {DISCLOSURES.privacyNotice}</p>
        </div>
        {renderSourceStatusBanner()}
        {sourceConflicts.length > 0 && (
          <div className="reg-callout reg-callout--danger" role="alert">
            <p><strong>Metadata conflict detected ({sourceConflicts.length}):</strong> Review flagged entries in Sources &amp; History before relying on them.</p>
            <ul className="reg-error-list">
              {sourceConflicts.map((c, idx) => (
                <li key={`${c.type}-${idx}`}>{c.message}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="reg-card" aria-labelledby="reg-institution-heading">
        <div className="reg-grid-2">
          <div>
            <h2 id="reg-institution-heading">Institution &amp; Committee Configuration</h2>
            <div className="reg-badges">
              <span className="reg-badge reg-badge--template">
                {effectiveInstitution.isCustomConfigured
                  ? 'Custom local configuration'
                  : 'Illustrative university template'}
              </span>
              <span className="reg-badge reg-badge--unverified">
                {effectiveInstitution.jurisdiction}
              </span>
            </div>
            <p><strong>Institution:</strong> {effectiveInstitution.institutionName}</p>
            <p><strong>Committee:</strong> {effectiveInstitution.committeeName}</p>
            <p>
              <strong>Official policy link:</strong>{' '}
              {effectiveInstitution.officialPolicyUrl ? (
                <SafeExternalLink url={effectiveInstitution.officialPolicyUrl}>
                  {effectiveInstitution.officialPolicyUrl}
                </SafeExternalLink>
              ) : (
                <span className="reg-muted">Not configured yet — add your university’s official HTTPS policy link.</span>
              )}
            </p>
            <p className="reg-muted">{activeTemplate.localRequirementsNote}</p>
          </div>

          <div className="reg-field">
            <label htmlFor="reg-template-select">Select starting institution template</label>
            <select
              id="reg-template-select"
              value={selectedTemplateId}
              onChange={(e) => handleTemplateChange(e.target.value)}
            >
              {INSTITUTION_TEMPLATES.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.label}
                </option>
              ))}
            </select>
            <div className="reg-btn-row">
              <button
                type="button"
                className="reg-btn"
                aria-expanded={showConfigEditor}
                onClick={() => setShowConfigEditor((v) => !v)}
              >
                {showConfigEditor ? 'Close institution editor' : 'Configure custom institution'}
              </button>
              {customConfig && (
                <button
                  type="button"
                  className="reg-btn"
                  onClick={() => handleTemplateChange(selectedTemplateId)}
                >
                  Reset to template defaults
                </button>
              )}
            </div>
          </div>
        </div>

        {showConfigEditor && (
          <form onSubmit={handleSaveInstitutionConfig} className="reg-card" style={{ marginTop: '0.9rem', marginBottom: 0 }}>
            <h3>Configure Your University Locally</h3>
            <p className="reg-muted">Saved only in this browser. Do not include personal names or private contacts.</p>
            <div className="reg-grid-2">
              <div className="reg-field">
                <label htmlFor="reg-cfg-inst">Institution name</label>
                <input
                  id="reg-cfg-inst"
                  type="text"
                  value={configDraft.institutionName}
                  onChange={(e) => setConfigDraft((d) => ({ ...d, institutionName: e.target.value }))}
                  required
                />
              </div>
              <div className="reg-field">
                <label htmlFor="reg-cfg-comm">Ethics committee name</label>
                <input
                  id="reg-cfg-comm"
                  type="text"
                  value={configDraft.committeeName}
                  onChange={(e) => setConfigDraft((d) => ({ ...d, committeeName: e.target.value }))}
                  required
                />
              </div>
              <div className="reg-field">
                <label htmlFor="reg-cfg-jur">Jurisdiction / scope</label>
                <input
                  id="reg-cfg-jur"
                  type="text"
                  value={configDraft.jurisdiction}
                  onChange={(e) => setConfigDraft((d) => ({ ...d, jurisdiction: e.target.value }))}
                  required
                />
              </div>
              <div className="reg-field">
                <label htmlFor="reg-cfg-url">Official policy URL (https:// or http://, optional)</label>
                <input
                  id="reg-cfg-url"
                  type="url"
                  placeholder="https://example-university.ac.in/ethics-sop"
                  value={configDraft.officialPolicyUrl}
                  onChange={(e) => setConfigDraft((d) => ({ ...d, officialPolicyUrl: e.target.value }))}
                />
              </div>
            </div>
            {configErrors.length > 0 && (
              <div className="reg-callout reg-callout--danger" role="alert" style={{ marginTop: '0.7rem' }}>
                <ul className="reg-error-list">
                  {configErrors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="reg-btn-row">
              <button type="submit" className="reg-btn reg-btn--primary">
                Save institution details
              </button>
            </div>
          </form>
        )}
      </section>

      <div role="tablist" aria-label="Ethics guide sections" className="reg-tablist">
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            id={`reg-tab-${tab.id}`}
            type="button"
            role="tab"
            className="reg-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`reg-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Overview & Paths */}
      <section
        id="reg-panel-overview"
        role="tabpanel"
        aria-labelledby="reg-tab-overview"
        hidden={activeTab !== 'overview'}
      >
        <div className="reg-card">
          <h2>Choose Submission Pathway</h2>
          <p className="reg-muted">
            Initial review, protocol amendment, continuing review/renewal, and adverse-event reporting
            are separate workflows with different documentation and timing obligations.
          </p>
          <div className="reg-pathway-grid" role="group" aria-label="Submission pathways">
            {SUBMISSION_PATHS.map((path) => (
              <button
                key={path.id}
                type="button"
                className="reg-pathway-btn"
                aria-pressed={activePathwayId === path.id}
                onClick={() => setActivePathwayId(path.id)}
              >
                <strong>{path.label}</strong>
              </button>
            ))}
          </div>

          <div className="reg-callout reg-callout--info">
            <h3>{activePathway.label}</h3>
            <p><strong>Purpose:</strong> {activePathway.purpose}</p>
            <p style={{ marginTop: '0.35rem' }}><strong>When to use:</strong> {activePathway.whenToUse}</p>
            <p style={{ marginTop: '0.35rem' }}><strong>Approval rule:</strong> {activePathway.preActivityRule}</p>
          </div>

          <h3 style={{ marginTop: '0.9rem' }}>Typical Documents ({activePathway.shortLabel})</h3>
          <ul>
            {activePathway.typicalDocuments.map((doc) => (
              <li key={doc}>{doc}</li>
            ))}
          </ul>
          <div className="reg-callout reg-callout--warning">
            <p>{activePathway.cautionNote}</p>
          </div>
        </div>

        <div className="reg-card">
          <h2>Common Submission Stages (Editorial Overview — Non-Universal)</h2>
          <p className="reg-muted">
            Many public universities follow a sequence similar to the stages below, but exact order,
            departmental screening, and decision rules belong solely to your institution.
          </p>
          <ol className="reg-stage-list">
            {COMMON_SUBMISSION_STAGES.map((stage) => (
              <li key={stage.order}>
                <strong>{stage.title}:</strong> {stage.detail}{' '}
                <span className="reg-muted">({stage.nonUniversalNote})</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="reg-card" aria-labelledby="reg-calendar-heading">
          <h2 id="reg-calendar-heading">Official Committee Meeting Calendar</h2>
          {calendarEvaluation.shouldDisplayDates ? (
            <>
              <div className={`reg-callout ${calendarEvaluation.isStale ? 'reg-callout--warning' : 'reg-callout--success'}`}>
                <p><strong>{calendarEvaluation.isStale ? 'Stale published calendar:' : 'Officially published calendar:'}</strong> {calendarEvaluation.message}</p>
                <p className="reg-muted" style={{ marginTop: '0.25rem' }}>
                  Source: <SafeExternalLink url={calendarEvaluation.sourceUrl}>{calendarEvaluation.sourceUrl}</SafeExternalLink>
                </p>
              </div>
              <div className="reg-table-wrap" style={{ marginTop: '0.7rem' }}>
                <table className="reg-table">
                  <thead>
                    <tr>
                      <th scope="col">Session</th>
                      <th scope="col">Submission Cutoff</th>
                      <th scope="col">Meeting Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calendarEvaluation.validSessions.map((s) => (
                      <tr key={s.id}>
                        <td>{s.label}</td>
                        <td>{s.submissionCutoff || 'Check official notice'}</td>
                        <td>{s.meetingDate}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="reg-callout reg-callout--neutral">
              <p>
                <strong>Calendar status ({calendarEvaluation.status === 'unavailable' ? 'Unavailable' : 'Not published'}):</strong>{' '}
                {calendarEvaluation.message}
              </p>
              <p className="reg-muted" style={{ marginTop: '0.25rem' }}>{calendarEvaluation.recoveryHint}</p>
            </div>
          )}
        </div>

        <div className="reg-card" aria-labelledby="reg-vulnerable-heading">
          <h2 id="reg-vulnerable-heading">Special Guidance: Studies Involving Vulnerable Participants</h2>
          <p className="reg-muted">
            Additional safeguards, independent consent review, and statutory permissions may apply.
            Always confirm applicable edition and local policy through the authoritative links below.
          </p>
          <ul className="reg-list">
            {VULNERABLE_PARTICIPANTS_GUIDANCE.map((item) => (
              <li key={item.id} className="reg-list-item">
                <h3>{item.group}</h3>
                <p style={{ margin: '0.25rem 0' }}>{item.safeguardSummary}</p>
                <p className="reg-muted" style={{ margin: '0.25rem 0' }}>{item.verifyNote}</p>
                <SafeExternalLink url={item.sourceUrl}>
                  View authoritative reference ({item.sourceId})
                </SafeExternalLink>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* TAB 2: Checklists */}
      <section
        id="reg-panel-checklists"
        role="tabpanel"
        aria-labelledby="reg-tab-checklists"
        hidden={activeTab !== 'checklists'}
      >
        <div className="reg-card">
          <h2>Preparation Checklists — {activePathway.label}</h2>
          <p className="reg-muted">
            Completed in this pathway: <strong>{checkedInActivePathway} of {pathwayChecklistIds.length}</strong> items.
            Switch pathways in the dropdown below or on Overview &amp; Paths.
          </p>
          <div className="reg-progress-bar" aria-hidden="true">
            <div
              className="reg-progress-fill"
              style={{
                width: `${pathwayChecklistIds.length ? Math.round((checkedInActivePathway / pathwayChecklistIds.length) * 100) : 0}%`,
              }}
            />
          </div>
          <div className="reg-grid-2" style={{ marginTop: '0.6rem', alignItems: 'end' }}>
            <div className="reg-field">
              <label htmlFor="reg-checklist-pathway">Filter checklist by pathway</label>
              <select
                id="reg-checklist-pathway"
                value={activePathwayId}
                onChange={(e) => setActivePathwayId(e.target.value)}
              >
                {SUBMISSION_PATHS.map((p) => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
            </div>
            <div>
              <button
                type="button"
                className="reg-btn"
                onClick={() => setCheckedItemIds([])}
              >
                Reset checklist ticks
              </button>
            </div>
          </div>
        </div>

        {filteredChecklists.map((group) => (
          <div key={group.id} className="reg-card">
            <h3>{group.title}</h3>
            <p className="reg-muted">{group.description}</p>
            {group.items.length === 0 ? (
              <p className="reg-muted">No standard items required in this section for {activePathway.label}; verify your institution’s SOP.</p>
            ) : (
              <ul className="reg-list">
                {group.items.map((item) => {
                  const checked = checkedItemIds.includes(item.id);
                  return (
                    <li key={item.id} className="reg-checklist-item">
                      <input
                        id={`reg-chk-${item.id}`}
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleChecklist(item.id)}
                      />
                      <div>
                        <label htmlFor={`reg-chk-${item.id}`}><strong>{item.label}</strong></label>
                        <p className="reg-muted" style={{ margin: '0.15rem 0 0' }}>{item.detail}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ))}

        {activeTemplate.extraChecklistItems?.length > 0 && (
          <div className="reg-card">
            <h3>Institution-Template Additional Checks</h3>
            <ul>
              {activeTemplate.extraChecklistItems.map((extra) => (
                <li key={extra}>{extra}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* TAB 3: Query Response */}
      <section
        id="reg-panel-query"
        role="tabpanel"
        aria-labelledby="reg-tab-query"
        hidden={activeTab !== 'query'}
      >
        <div className="reg-card">
          <h2>How to Respond to a Committee Query or Request for Revision</h2>
          <p>{QUERY_RESPONSE_GUIDE.intro}</p>
          <ol className="reg-stage-list" style={{ marginTop: '0.75rem' }}>
            {QUERY_RESPONSE_GUIDE.steps.map((s) => (
              <li key={s.step}>
                <strong>{s.title}:</strong> {s.detail}
              </li>
            ))}
          </ol>
        </div>

        <div className="reg-card">
          <h3>Suggested Point-by-Point Response Table Format</h3>
          <p className="reg-muted">Copy this column structure into your official institutional response letter (do not include participant identifiers).</p>
          <div className="reg-table-wrap">
            <table className="reg-table">
              <thead>
                <tr>
                  <th scope="col">Comment #</th>
                  <th scope="col">Committee Query (Verbatim)</th>
                  <th scope="col">Applicant Response &amp; Rationale</th>
                  <th scope="col">Updated Document, Version &amp; Page</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Q1</td>
                  <td>Clarify withdrawal impact on student grading (example format)</td>
                  <td>Added explicit non-penalty clause; recruiter decoupled from instructor</td>
                  <td>PIS v1.1-rev1, Section 3, p. 2 (redlined + clean)</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="reg-card">
          <h3>Common Mistakes to Avoid</h3>
          <ul>
            {QUERY_RESPONSE_GUIDE.pitfalls.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* TAB 4: Local Tracker */}
      <section
        id="reg-panel-tracker"
        role="tabpanel"
        aria-labelledby="reg-tab-tracker"
        hidden={activeTab !== 'tracker'}
      >
        <div className="reg-card">
          <h2>Local Application Reference &amp; Milestone Tracker</h2>
          <p className="reg-muted">
            Everything here stays strictly in your browser. Never enter participant names, contact details,
            government IDs, clinical diagnoses, or raw research observations.
          </p>
          {storageNotice && (
            <div className={`reg-callout reg-callout--${storageNotice.type}`} role="status" style={{ marginBottom: '0.75rem' }}>
              <p>{storageNotice.text}</p>
            </div>
          )}

          <div className="reg-field" style={{ maxWidth: '28rem' }}>
            <label htmlFor="reg-app-ref">Application reference ID (non-sensitive internal code)</label>
            <input
              id="reg-app-ref"
              type="text"
              placeholder="e.g., IEC-2026-DEPT-014"
              value={applicationReference}
              onChange={(e) => setApplicationReference(e.target.value)}
            />
          </div>
          {appRefPrivacyCheck.isFlagged && (
            <div className="reg-callout reg-callout--danger" role="alert" style={{ marginTop: '0.6rem' }}>
              <p><strong>Privacy warning:</strong> Remove sensitive data from the reference field ({appRefPrivacyCheck.findings.map((f) => f.label).join(', ')}).</p>
            </div>
          )}

          <div className="reg-btn-row">
            <button type="button" className="reg-btn reg-btn--primary" onClick={handleExportSummary}>
              Export safe JSON summary
            </button>
            <button type="button" className="reg-btn reg-btn--danger" onClick={handleClearLocalWorkspace}>
              Clear local tracker
            </button>
          </div>
        </div>

        <div className="reg-card">
          <h3>Track Document Version Names (Initial &amp; Amended Submissions)</h3>
          <form onSubmit={handleAddDocumentVersion} className="reg-grid-3">
            <div className="reg-field">
              <label htmlFor="reg-doc-type">Document type</label>
              <select
                id="reg-doc-type"
                value={docForm.docType}
                onChange={(e) => setDocForm((f) => ({ ...f, docType: e.target.value }))}
              >
                {ALLOWED_DOC_TYPES.map((t) => (
                  <option key={t} value={t}>{DOC_TYPE_LABELS[t]}</option>
                ))}
              </select>
            </div>
            <div className="reg-field">
              <label htmlFor="reg-doc-version">Version name</label>
              <input
                id="reg-doc-version"
                type="text"
                placeholder="e.g., Protocol v1.1-amend1"
                value={docForm.versionName}
                onChange={(e) => setDocForm((f) => ({ ...f, versionName: e.target.value }))}
              />
            </div>
            <div className="reg-field">
              <label htmlFor="reg-doc-stage">Stage</label>
              <select
                id="reg-doc-stage"
                value={docForm.stage}
                onChange={(e) => setDocForm((f) => ({ ...f, stage: e.target.value }))}
              >
                <option value="draft">Draft</option>
                <option value="approved">Approved baseline</option>
                <option value="amended">Amended / Revised</option>
              </select>
            </div>
            <div className="reg-field">
              <label htmlFor="reg-doc-date">Version date</label>
              <input
                id="reg-doc-date"
                type="date"
                value={docForm.versionDate}
                onChange={(e) => setDocForm((f) => ({ ...f, versionDate: e.target.value }))}
              />
            </div>
            <div className="reg-field">
              <label htmlFor="reg-doc-note">Short non-sensitive note (optional)</label>
              <input
                id="reg-doc-note"
                type="text"
                placeholder="e.g., Added translated PIS"
                value={docForm.note}
                onChange={(e) => setDocForm((f) => ({ ...f, note: e.target.value }))}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'end' }}>
              <button type="submit" className="reg-btn reg-btn--primary">Add document version</button>
            </div>
          </form>

          {docErrors.length > 0 && (
            <div className="reg-callout reg-callout--danger" role="alert" style={{ marginTop: '0.65rem' }}>
              <ul className="reg-error-list">
                {docErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {documentVersions.length === 0 ? (
            <p className="reg-muted" style={{ marginTop: '0.75rem' }}>No document versions recorded yet.</p>
          ) : (
            <div className="reg-table-wrap" style={{ marginTop: '0.75rem' }}>
              <table className="reg-table">
                <thead>
                  <tr>
                    <th scope="col">Document</th>
                    <th scope="col">Version Name</th>
                    <th scope="col">Stage</th>
                    <th scope="col">Date</th>
                    <th scope="col">Note</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {documentVersions.map((v) => (
                    <tr key={v.id}>
                      <td>{DOC_TYPE_LABELS[v.docType] || v.docType}</td>
                      <td><strong>{v.versionName}</strong></td>
                      <td>{v.stage}</td>
                      <td>{v.versionDate || 'Not set'}</td>
                      <td>{v.note || '—'}</td>
                      <td>
                        <button type="button" className="reg-btn" onClick={() => handleRemoveDocumentVersion(v.id)}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {amendmentSummary.some((row) => row.hasAmendmentChange) && (
            <div className="reg-callout reg-callout--info" style={{ marginTop: '0.75rem' }}>
              <h4>Amendment Version Comparison</h4>
              <ul className="reg-error-list">
                {amendmentSummary
                  .filter((row) => row.hasAmendmentChange)
                  .map((row) => (
                    <li key={row.docType}>
                      <strong>{DOC_TYPE_LABELS[row.docType] || row.docType}:</strong> {row.baselineVersion} &rarr; {row.latestVersion} ({row.count} versions tracked)
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </div>

        <div className="reg-card">
          <h3>Applicant-Entered Submission Milestones</h3>
          <form onSubmit={handleAddMilestone} className="reg-grid-3">
            <div className="reg-field">
              <label htmlFor="reg-ms-type">Milestone</label>
              <select
                id="reg-ms-type"
                value={milestoneForm.type}
                onChange={(e) => setMilestoneForm((f) => ({ ...f, type: e.target.value }))}
              >
                {ALLOWED_MILESTONE_TYPES.map((t) => (
                  <option key={t} value={t}>{MILESTONE_LABELS[t]}</option>
                ))}
              </select>
            </div>
            <div className="reg-field">
              <label htmlFor="reg-ms-date">Date</label>
              <input
                id="reg-ms-date"
                type="date"
                value={milestoneForm.date}
                onChange={(e) => setMilestoneForm((f) => ({ ...f, date: e.target.value }))}
                required
              />
            </div>
            <div className="reg-field">
              <label htmlFor="reg-ms-ref">Letter / receipt code (optional)</label>
              <input
                id="reg-ms-ref"
                type="text"
                placeholder="e.g., REC-LTR-04"
                value={milestoneForm.reference}
                onChange={(e) => setMilestoneForm((f) => ({ ...f, reference: e.target.value }))}
              />
            </div>
            <div className="reg-field">
              <label htmlFor="reg-ms-note">Short non-sensitive note (optional)</label>
              <input
                id="reg-ms-note"
                type="text"
                placeholder="e.g., Submitted redline + clean copy"
                value={milestoneForm.note}
                onChange={(e) => setMilestoneForm((f) => ({ ...f, note: e.target.value }))}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'end' }}>
              <button type="submit" className="reg-btn reg-btn--primary">Add milestone</button>
            </div>
          </form>

          {milestoneErrors.length > 0 && (
            <div className="reg-callout reg-callout--danger" role="alert" style={{ marginTop: '0.65rem' }}>
              <ul className="reg-error-list">
                {milestoneErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {milestones.length === 0 ? (
            <p className="reg-muted" style={{ marginTop: '0.75rem' }}>No submission milestones recorded yet.</p>
          ) : (
            <ul className="reg-list" style={{ marginTop: '0.75rem' }}>
              {milestones.map((m) => (
                <li key={m.id} className="reg-list-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div>
                      <strong>{MILESTONE_LABELS[m.type] || m.type}</strong> · {m.date}
                      {m.reference ? ` · Ref: ${m.reference}` : ''}
                      {m.note ? <p className="reg-muted" style={{ margin: '0.2rem 0 0' }}>{m.note}</p> : null}
                    </div>
                    <button type="button" className="reg-btn" onClick={() => handleRemoveMilestone(m.id)}>
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* TAB 5: Sources & History */}
      <section
        id="reg-panel-sources"
        role="tabpanel"
        aria-labelledby="reg-tab-sources"
        hidden={activeTab !== 'sources'}
      >
        <div className="reg-card">
          <h2>Authoritative Source Records</h2>
          <p className="reg-muted">
            Source records are stored separately from editorial explanations. Every entry exposes
            explicit jurisdiction, source URL, effective date, publication date, last-verified date,
            and lifecycle status (stale threshold: {DEFAULT_STALE_THRESHOLD_DAYS} days).
          </p>

          <div className="reg-badges" style={{ marginBottom: '0.75rem' }}>
            <span className="reg-badge reg-badge--current">Current: {sourceFreshnessSummary.current}</span>
            <span className="reg-badge reg-badge--stale">Stale: {sourceFreshnessSummary.stale}</span>
            <span className="reg-badge reg-badge--superseded">Superseded: {sourceFreshnessSummary.superseded}</span>
            <span className="reg-badge reg-badge--unavailable">Unavailable: {sourceFreshnessSummary.unavailable}</span>
            {sourceFreshnessSummary.conflicting > 0 && (
              <span className="reg-badge reg-badge--conflicting">Conflicting: {sourceFreshnessSummary.conflicting}</span>
            )}
          </div>

          <div className="reg-grid-3" style={{ marginBottom: '0.85rem' }}>
            <div className="reg-field">
              <label htmlFor="reg-src-search">Search sources</label>
              <input
                id="reg-src-search"
                type="search"
                placeholder="Search authority, jurisdiction, title…"
                value={sourceFilters.query}
                onChange={(e) => setSourceFilters((f) => ({ ...f, query: e.target.value }))}
              />
            </div>
            <div className="reg-field">
              <label htmlFor="reg-src-jur">Jurisdiction</label>
              <select
                id="reg-src-jur"
                value={sourceFilters.jurisdiction}
                onChange={(e) => setSourceFilters((f) => ({ ...f, jurisdiction: e.target.value }))}
              >
                <option value="all">All jurisdictions</option>
                {jurisdictionOptions.map((j) => (
                  <option key={j} value={j}>{j}</option>
                ))}
              </select>
            </div>
            <div className="reg-field">
              <label htmlFor="reg-src-status">Status</label>
              <select
                id="reg-src-status"
                value={sourceFilters.status}
                onChange={(e) => setSourceFilters((f) => ({ ...f, status: e.target.value }))}
              >
                <option value="all">All statuses</option>
                <option value="current">Current</option>
                <option value="stale">Stale</option>
                <option value="superseded">Superseded</option>
                <option value="unavailable">Unavailable</option>
                <option value="conflicting">Conflicting</option>
                <option value="future_effective">Future effective</option>
                <option value="unverified">Unverified date</option>
              </select>
            </div>
          </div>

          {filteredSources.length === 0 ? (
            <div className="reg-callout reg-callout--neutral">
              <p><strong>No matching source records.</strong> Adjust your search or reset filters.</p>
              <div className="reg-btn-row">
                <button
                  type="button"
                  className="reg-btn"
                  onClick={() => setSourceFilters({ jurisdiction: 'all', status: 'all', query: '' })}
                >
                  Reset source filters
                </button>
              </div>
            </div>
          ) : (
            <ul className="reg-list">
              {filteredSources.map((src) => {
                const ev = evaluateSourceFreshness(src, referenceDate);
                return (
                  <li key={src.id} className="reg-list-item">
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                      <h3>{src.title}</h3>
                      <span className={`reg-badge reg-badge--${ev.status}`}>{ev.label}</span>
                    </div>
                    <p style={{ margin: '0.2rem 0' }}>{src.summary}</p>
                    <dl className="reg-meta-dl">
                      <div>
                        <dt>Jurisdiction</dt>
                        <dd>{src.jurisdiction}</dd>
                      </div>
                      <div>
                        <dt>Issuing authority</dt>
                        <dd>{src.issuingAuthority}</dd>
                      </div>
                      <div>
                        <dt>Version</dt>
                        <dd>{src.version}</dd>
                      </div>
                      <div>
                        <dt>Effective date</dt>
                        <dd>{src.effectiveDate || 'Not stated universally'}</dd>
                      </div>
                      <div>
                        <dt>Publication date</dt>
                        <dd>{src.publicationDate || 'Not stated universally'}</dd>
                      </div>
                      <div>
                        <dt>Last-verified date</dt>
                        <dd>{src.lastVerifiedDate || 'Missing — verify manually'}</dd>
                      </div>
                    </dl>
                    {src.correctionNote && (
                      <div className={`reg-callout ${ev.status === 'superseded' || ev.status === 'stale' ? 'reg-callout--warning' : 'reg-callout--neutral'}`} style={{ marginBlock: '0.45rem' }}>
                        <p><strong>Note:</strong> {src.correctionNote}</p>
                      </div>
                    )}
                    <p className="reg-muted" style={{ margin: '0.25rem 0' }}>
                      <strong>Recovery / check guidance:</strong> {ev.actionHint}
                    </p>
                    <p style={{ margin: '0.25rem 0 0' }}>
                      <strong>Source URL:</strong>{' '}
                      {src.sourceUrl ? (
                        <SafeExternalLink url={src.sourceUrl}>{src.sourceUrl}</SafeExternalLink>
                      ) : (
                        <span className="reg-muted">Unavailable — locate on your institution’s official site.</span>
                      )}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="reg-card">
          <h2>Policy Version History &amp; Review Dates</h2>
          <div className="reg-table-wrap">
            <table className="reg-table">
              <thead>
                <tr>
                  <th scope="col">Guide Version</th>
                  <th scope="col">Effective Date</th>
                  <th scope="col">Change Type</th>
                  <th scope="col">Source ID</th>
                  <th scope="col">Summary</th>
                  <th scope="col">Review Status</th>
                </tr>
              </thead>
              <tbody>
                {historyRecords.map((h) => (
                  <tr key={h.id}>
                    <td>{h.guideVersion}</td>
                    <td>{h.effectiveDate}</td>
                    <td>{h.changeType}</td>
                    <td>{h.sourceId}{h.replacedBySourceId ? ` → ${h.replacedBySourceId}` : ''}</td>
                    <td>{h.summary}</td>
                    <td>{h.reviewedBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* TAB 6: Glossary */}
      <section
        id="reg-panel-glossary"
        role="tabpanel"
        aria-labelledby="reg-tab-glossary"
        hidden={activeTab !== 'glossary'}
      >
        <div className="reg-card">
          <h2>Ethics &amp; Research Governance Glossary</h2>
          <div className="reg-grid-2" style={{ marginBottom: '0.85rem' }}>
            <div className="reg-field">
              <label htmlFor="reg-glossary-search">Search terminology</label>
              <input
                id="reg-glossary-search"
                type="search"
                placeholder="e.g., assent, amendment, quorum…"
                value={glossaryQuery}
                onChange={(e) => setGlossaryQuery(e.target.value)}
              />
            </div>
            <div className="reg-field">
              <label htmlFor="reg-glossary-cat">Category</label>
              <select
                id="reg-glossary-cat"
                value={glossaryCategory}
                onChange={(e) => setGlossaryCategory(e.target.value)}
              >
                <option value="all">All categories</option>
                {glossaryCategories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          {filteredGlossary.length === 0 ? (
            <div className="reg-callout reg-callout--neutral">
              <p><strong>No glossary terms match.</strong> Clear the search or choose “All categories”.</p>
            </div>
          ) : (
            <ul className="reg-list">
              {filteredGlossary.map((item) => (
                <li key={item.id} className="reg-list-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <h3>{item.term}</h3>
                    <span className="reg-badge reg-badge--template">{item.category}</span>
                  </div>
                  <p style={{ margin: '0.2rem 0' }}>{item.plainDefinition}</p>
                  {item.note && <p className="reg-muted" style={{ margin: 0 }}>{item.note}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
