/**
 * @file ForestRightsHearingWorkspace.jsx
 * @description State-aware, source-linked, privacy-preserving workspace for
 * Forest Rights Act (2006) claim preparation, community hearing templates,
 * acknowledgement requests, deficiency response guidance, and decision record tracking (#6205).
 */

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AUTHORITATIVE_SOURCES,
  CLAIM_PATHWAYS,
  CLAIM_STAGES,
  COMMITTEES_SEQUENCE,
  DEFAULT_MEETING_TEMPLATE,
  DEFAULT_REFERENCE_DATE,
  EDITORIAL_EXPLANATIONS,
  JURISDICTIONS,
  NON_OFFICIAL_DISCLAIMER,
  NOTICE_RESPONSE_SCENARIOS,
  OVERLAP_SCENARIOS,
  PRIVACY_GUARDRAIL_NOTICE,
} from './catalog.js';
import {
  analyzeOverlappingClaims,
  buildAcknowledgementRequestDraft,
  buildOfflinePrintableMarkdown,
  buildSafeClaimsCsv,
  estimateAppealWindow,
  getChecklistForPathway,
  getSourcesForJurisdiction,
  resolveSourceViewState,
  resolveSourcesByIds,
  summarizeSourceHealth,
  validateClaimLogEntry,
} from './hearingEngine.js';
import { detectSensitiveData, isSafeOfficialUrl, maskReferenceCode, redactSensitiveText } from './privacy.js';
import { clearWorkspaceState, loadWorkspaceState, saveWorkspaceState } from './storage.js';
import { getUiCopy, SUPPORTED_LANGUAGES, TERMINOLOGY_GLOSSARY } from './translations.js';
import './hearingWorkspace.css';

const TABS = ['pathways', 'checklist', 'records', 'sources'];
const SOURCE_MODES = ['normal', 'loading', 'empty', 'error', 'stale', 'unavailable'];

function SafeGovLink({ url, children }) {
  if (!isSafeOfficialUrl(url)) {
    return <span className="frhw-muted">{children} (official URL unavailable)</span>;
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

function StatusBadge({ status }) {
  return <span className={`frhw-badge frhw-badge-${status}`}>{String(status).replace(/_/g, ' ')}</span>;
}

function SourceCitationInline({ sourceIds }) {
  const resolved = useMemo(() => resolveSourcesByIds(sourceIds, AUTHORITATIVE_SOURCES, DEFAULT_REFERENCE_DATE), [sourceIds]);
  if (resolved.length === 0) return null;
  return (
    <div className="frhw-source-meta">
      {resolved.map((src) => (
        <span key={src.id}>
          Source: <SafeGovLink url={src.sourceUrl}>{src.title}</SafeGovLink>
          {src.lastVerifiedDate ? ` (verified ${src.lastVerifiedDate})` : ' (verification date unavailable)'}
        </span>
      ))}
    </div>
  );
}

function triggerOfflineDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function createInitialDraft() {
  return {
    pathway: 'IFR',
    stage: 'SUBMISSION',
    referenceCode: '',
    submissionDate: '',
    hearingDate: '',
    decisionDate: '',
    notes: '',
  };
}

export default function ForestRightsHearingWorkspace() {
  const mainId = useId();
  const liveRef = useRef(null);
  const tabRefs = useRef([]);

  const saved = useMemo(() => loadWorkspaceState(), []);
  const [activeTab, setActiveTab] = useState('pathways');
  const [language, setLanguage] = useState(saved?.language || 'en');
  const [plainMode, setPlainMode] = useState(Boolean(saved?.plainMode ?? true));
  const [jurisdictionId, setJurisdictionId] = useState(saved?.jurisdictionId || 'national');
  const [pathway, setPathway] = useState(saved?.pathway || 'IFR');
  const [sourceMode, setSourceMode] = useState('normal');
  const [checkedIds, setCheckedIds] = useState(Array.isArray(saved?.checkedIds) ? saved.checkedIds : []);
  const [meetingDraft, setMeetingDraft] = useState(saved?.meetingDraft || { ...DEFAULT_MEETING_TEMPLATE });
  const [claims, setClaims] = useState(Array.isArray(saved?.claims) ? saved.claims : []);
  const [claimForm, setClaimForm] = useState(createInitialDraft);
  const [claimFormErrors, setClaimFormErrors] = useState([]);
  const [ackAttachmentCount, setAckAttachmentCount] = useState('2');
  const [appealCommDate, setAppealCommDate] = useState('');
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const copy = getUiCopy(language);
  const jurisdiction = useMemo(
    () => JURISDICTIONS.find((j) => j.id === jurisdictionId) || JURISDICTIONS[0],
    [jurisdictionId],
  );

  const jurisdictionSources = useMemo(
    () => getSourcesForJurisdiction(jurisdictionId, AUTHORITATIVE_SOURCES, DEFAULT_REFERENCE_DATE),
    [jurisdictionId],
  );
  const visibleSources = useMemo(
    () => (sourceMode === 'empty' ? [] : jurisdictionSources),
    [jurisdictionSources, sourceMode],
  );
  const sourceHealth = useMemo(() => summarizeSourceHealth(visibleSources), [visibleSources]);
  const sourceViewState = useMemo(
    () => resolveSourceViewState({ mode: sourceMode, sources: visibleSources }),
    [sourceMode, visibleSources],
  );

  const checklistItems = useMemo(
    () => getChecklistForPathway({ pathway, jurisdictionId, referenceDate: DEFAULT_REFERENCE_DATE }),
    [pathway, jurisdictionId],
  );

  const overlapAnalysis = useMemo(() => analyzeOverlappingClaims(claims), [claims]);
  const appealEstimate = useMemo(
    () => (appealCommDate ? estimateAppealWindow(appealCommDate, DEFAULT_REFERENCE_DATE) : null),
    [appealCommDate],
  );

  const ackDraft = useMemo(
    () =>
      buildAcknowledgementRequestDraft({
        pathway,
        jurisdictionName: jurisdiction.name,
        submissionDate: claimForm.submissionDate,
        attachmentCount: ackAttachmentCount,
        maskedReference: claimForm.referenceCode || meetingDraft.maskedReferenceCode,
      }),
    [pathway, jurisdiction.name, claimForm.submissionDate, claimForm.referenceCode, ackAttachmentCount, meetingDraft.maskedReferenceCode],
  );

  const meetingPiiFindings = useMemo(
    () =>
      detectSensitiveData(
        `${meetingDraft.maskedReferenceCode || ''}\n${meetingDraft.agendaSummary || ''}\n${meetingDraft.localAdaptationNotes || ''}`,
      ),
    [meetingDraft],
  );

  const claimDraftPiiFindings = useMemo(
    () => detectSensitiveData(`${claimForm.referenceCode || ''}\n${claimForm.notes || ''}`),
    [claimForm.referenceCode, claimForm.notes],
  );

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    if (!q) return TERMINOLOGY_GLOSSARY;
    return TERMINOLOGY_GLOSSARY.filter((item) => {
      const localText = Object.values(item.localVariants).join(' ');
      return `${item.term} ${item.plainDefinition} ${localText}`.toLowerCase().includes(q);
    });
  }, [glossaryQuery]);

  useEffect(() => {
    saveWorkspaceState({
      language,
      plainMode,
      jurisdictionId,
      pathway,
      checkedIds,
      meetingDraft,
      claims,
    });
  }, [language, plainMode, jurisdictionId, pathway, checkedIds, meetingDraft, claims]);

  function announce(msg) {
    setStatusMessage(msg);
  }

  function handleTabKeyDown(e, index) {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = (index + 1) % TABS.length;
      setActiveTab(TABS[next]);
      tabRefs.current[next]?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = (index - 1 + TABS.length) % TABS.length;
      setActiveTab(TABS[prev]);
      tabRefs.current[prev]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActiveTab(TABS[0]);
      tabRefs.current[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      setActiveTab(TABS[TABS.length - 1]);
      tabRefs.current[TABS.length - 1]?.focus();
    }
  }

  function toggleChecklist(id) {
    setCheckedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  function handleAddClaim(e) {
    e.preventDefault();
    const candidate = {
      ...claimForm,
      id: `clm-${Date.now()}-${claims.length + 1}`,
      jurisdiction: jurisdictionId,
    };
    const check = validateClaimLogEntry(candidate);
    if (!check.valid) {
      setClaimFormErrors(check.errors);
      announce(`Could not save entry: ${check.errors.join(' ')}`);
      return;
    }
    setClaimFormErrors([]);
    const stored = {
      ...candidate,
      referenceCode: maskReferenceCode(candidate.referenceCode),
      notes: redactSensitiveText(candidate.notes),
    };
    setClaims((prev) => [stored, ...prev]);
    setClaimForm(createInitialDraft());
    announce('Saved local claim milestone record with masked reference and redacted notes.');
  }

  function loadOverlapScenario(scenario) {
    const imported = scenario.claims.map((c, idx) => ({
      id: `${scenario.id}-${idx}-${Date.now()}`,
      pathway: c.pathway,
      stage: c.stage,
      jurisdiction: scenario.jurisdiction,
      referenceCode: c.ref,
      submissionDate: '',
      hearingDate: '',
      decisionDate: '',
      notes: c.scopeLabel,
    }));
    setClaims(imported);
    setJurisdictionId(scenario.jurisdiction);
    announce(`Loaded sample overlap scenario: ${scenario.title}`);
  }

  function handleRemoveClaim(id) {
    setClaims((prev) => prev.filter((c) => c.id !== id));
    announce('Removed local claim entry.');
  }

  function handleExportMarkdown() {
    const md = buildOfflinePrintableMarkdown({
      jurisdictionName: jurisdiction.name,
      pathway,
      checklistItems,
      checkedIds,
      meetingDraft,
      claims,
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    triggerOfflineDownload(`fra-${pathway.toLowerCase()}-checklist-${jurisdictionId}.md`, md, 'text/markdown;charset=utf-8');
    announce('Downloaded offline Markdown checklist.');
  }

  function handleExportCsv() {
    const csv = buildSafeClaimsCsv(claims);
    triggerOfflineDownload(`fra-claims-redacted-${jurisdictionId}.csv`, csv, 'text/csv;charset=utf-8');
    announce('Downloaded formula-safe, redacted CSV.');
  }

  function handleExportJson() {
    const payload = {
      schema: 'fra-hearing-workspace-v1',
      referenceDate: DEFAULT_REFERENCE_DATE,
      nonOfficialNotice: NON_OFFICIAL_DISCLAIMER,
      jurisdiction: jurisdiction.name,
      pathway,
      checkedChecklistIds: checkedIds,
      meetingDraft: {
        ...meetingDraft,
        maskedReferenceCode: maskReferenceCode(meetingDraft.maskedReferenceCode),
        agendaSummary: redactSensitiveText(meetingDraft.agendaSummary),
        localAdaptationNotes: redactSensitiveText(meetingDraft.localAdaptationNotes),
      },
      claims: claims.map((c) => ({
        ...c,
        referenceCode: maskReferenceCode(c.referenceCode),
        notes: redactSensitiveText(c.notes),
      })),
    };
    triggerOfflineDownload(
      `fra-workspace-redacted-${jurisdictionId}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8',
    );
    announce('Downloaded redacted JSON bundle.');
  }

  function handleClearLocal() {
    clearWorkspaceState();
    setCheckedIds([]);
    setClaims([]);
    setMeetingDraft({ ...DEFAULT_MEETING_TEMPLATE });
    setClaimForm(createInitialDraft());
    setClaimFormErrors([]);
    announce('Cleared local workspace draft.');
  }

  const completedCount = checklistItems.filter((item) => checkedIds.includes(item.id)).length;

  return (
    <div className="frhw-shell">
      <a href={`#${mainId}`} className="frhw-skip-link">
        Skip to workspace content
      </a>

      <nav aria-label="Workspace navigation" className="frhw-top-links">
        <Link to="/learn">← Back to Learn tools</Link>
        <Link to="/forest-rights-workspace">Related: Existing FRA Evidence Workspace</Link>
      </nav>

      <header className="frhw-header">
        <div className="frhw-header-copy">
          <p className="frhw-kicker">{copy.kicker}</p>
          <h1>{copy.title}</h1>
          <p className="frhw-lead">{copy.lead}</p>
        </div>
        <div className="frhw-muted">
          <strong>Catalog reference date:</strong> {DEFAULT_REFERENCE_DATE}
          <br />
          <strong>Sources:</strong> {sourceHealth.current} current, {sourceHealth.needsReview} review/flag
        </div>
      </header>

      <div className="frhw-banner frhw-banner-warning" role="note">
        <strong>Notice:</strong> {NON_OFFICIAL_DISCLAIMER}
      </div>
      <div className="frhw-banner frhw-banner-info" role="note">
        <strong>Privacy Safeguard:</strong> {PRIVACY_GUARDRAIL_NOTICE}
      </div>

      <section aria-label="Workspace controls" className="frhw-controls-grid">
        <div className="frhw-field">
          <label htmlFor="frhw-jurisdiction">{copy.jurisdictionLabel}</label>
          <select
            id="frhw-jurisdiction"
            value={jurisdictionId}
            onChange={(e) => {
              setJurisdictionId(e.target.value);
              setSourceMode('normal');
              announce(`Switched jurisdiction to ${e.target.value}.`);
            }}
          >
            {JURISDICTIONS.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name}
              </option>
            ))}
          </select>
        </div>

        <div className="frhw-field">
          <label htmlFor="frhw-language">{copy.languageLabel}</label>
          <select id="frhw-language" value={language} onChange={(e) => setLanguage(e.target.value)}>
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.label}
              </option>
            ))}
          </select>
        </div>

        <div className="frhw-field">
          <label htmlFor="frhw-source-mode">{copy.sourceModeLabel}</label>
          <select id="frhw-source-mode" value={sourceMode} onChange={(e) => setSourceMode(e.target.value)}>
            {SOURCE_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {mode === 'normal' ? 'Live catalog metadata' : `Simulate: ${mode}`}
              </option>
            ))}
          </select>
        </div>

        <label className="frhw-checkbox-inline" htmlFor="frhw-plain-mode">
          <input
            id="frhw-plain-mode"
            type="checkbox"
            checked={plainMode}
            onChange={(e) => setPlainMode(e.target.checked)}
          />
          {copy.plainModeLabel}
        </label>
      </section>

      {language !== 'en' && (
        <div className="frhw-banner frhw-banner-warning" role="note">
          <strong>Translation review:</strong> {copy.translationNotice}
        </div>
      )}

      {sourceViewState.kind !== 'ready' && (
        <section
          className={`frhw-banner ${
            sourceViewState.kind === 'error' || sourceViewState.kind === 'unavailable'
              ? 'frhw-banner-danger'
              : 'frhw-banner-warning'
          }`}
          role={sourceViewState.kind === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          <strong>{sourceViewState.title}:</strong> {sourceViewState.message}
          {sourceViewState.recovery && (
            <div style={{ marginTop: '0.35rem' }}>
              <strong>Recovery guidance:</strong> {sourceViewState.recovery}
            </div>
          )}
          <div className="frhw-btn-row">
            <button type="button" className="frhw-btn" onClick={() => setSourceMode('normal')}>
              Retry / reload catalog metadata
            </button>
            <button
              type="button"
              className="frhw-btn"
              onClick={() => {
                setJurisdictionId('national');
                setSourceMode('normal');
              }}
            >
              Use National Framework baseline
            </button>
            <button type="button" className="frhw-btn" onClick={handleExportMarkdown}>
              {copy.exportMdButton}
            </button>
          </div>
        </section>
      )}

      <div role="tablist" aria-label="Workspace sections" className="frhw-tablist">
        {TABS.map((tab, index) => (
          <button
            key={tab}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            id={`frhw-tab-${tab}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            aria-controls={`frhw-panel-${tab}`}
            tabIndex={activeTab === tab ? 0 : -1}
            className="frhw-tab"
            onClick={() => setActiveTab(tab)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            {copy.tabs[tab]}
          </button>
        ))}
      </div>

      <main id={mainId}>
        <div ref={liveRef} className="frhw-sr-only" aria-live="polite">
          {statusMessage}
        </div>

        {/* TAB 1: PATHWAYS & STAGES */}
        {activeTab === 'pathways' && (
          <section id="frhw-panel-pathways" role="tabpanel" aria-labelledby="frhw-tab-pathways">
            <article className="frhw-card">
              <h2>{EDITORIAL_EXPLANATIONS.nonInterchangeableWarning.heading}</h2>
              <p>{EDITORIAL_EXPLANATIONS.nonInterchangeableWarning.plainSummary}</p>
              <SourceCitationInline sourceIds={EDITORIAL_EXPLANATIONS.nonInterchangeableWarning.sourceIds} />
            </article>

            <div className="frhw-grid-3">
              {CLAIM_PATHWAYS.map((item) => (
                <article key={item.id} className="frhw-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'center' }}>
                    <span className="frhw-badge frhw-badge-current">{item.formCode}</span>
                    <button
                      type="button"
                      className="frhw-btn"
                      onClick={() => {
                        setPathway(item.id);
                        setActiveTab('checklist');
                        announce(`Opened ${item.title} checklist.`);
                      }}
                    >
                      Open checklist
                    </button>
                  </div>
                  <h3 style={{ marginTop: '0.6rem' }}>{plainMode ? item.plainTitle : item.title}</h3>
                  <p className="frhw-muted">
                    <strong>Statutory reference:</strong> {item.statutoryRef}
                  </p>
                  <p>
                    <strong>Who files:</strong> {item.whoFiles}
                  </p>
                  <p>
                    <strong>Covers:</strong> {item.whatItCovers}
                  </p>
                  <p>
                    <strong>Not interchangeable:</strong> {item.whatItIsNot}
                  </p>
                  <p className="frhw-muted">
                    <strong>Privacy note:</strong> {item.keySafeguard}
                  </p>
                  <SourceCitationInline sourceIds={item.sourceIds} />
                </article>
              ))}
            </div>

            <article className="frhw-card">
              <h2>Submission vs. Verification vs. Recommendation vs. Final Decision</h2>
              <p className="frhw-muted">
                These four milestones are legally distinct. Never treat an acknowledgement receipt or a committee visit as a final approved right.
              </p>
              <ol className="frhw-stage-strip">
                {CLAIM_STAGES.map((stage) => (
                  <li key={stage.id} className="frhw-stage-item">
                    <strong>{plainMode ? stage.plainLabel : `${stage.order}. ${stage.label}`}</strong>
                    <p style={{ margin: '0.35rem 0' }}>{stage.whatItMeans}</p>
                    <p className="frhw-muted" style={{ margin: '0.25rem 0' }}>
                      <strong>Does NOT mean:</strong> {stage.whatItDoesNotMean}
                    </p>
                    <p className="frhw-muted" style={{ margin: 0 }}>
                      <strong>Actor:</strong> {stage.statutoryActor}
                    </p>
                  </li>
                ))}
              </ol>
            </article>

            <article className="frhw-card">
              <h2>Gram Sabha Role &amp; Sequence of Committees</h2>
              <div className="frhw-table-wrap">
                <table className="frhw-table">
                  <thead>
                    <tr>
                      <th scope="col">Order</th>
                      <th scope="col">Committee</th>
                      <th scope="col">Role in plain language</th>
                      <th scope="col">Authority boundary</th>
                      <th scope="col">Key output</th>
                    </tr>
                  </thead>
                  <tbody>
                    {COMMITTEES_SEQUENCE.map((comm) => (
                      <tr key={comm.id}>
                        <td>{comm.order}</td>
                        <td>
                          <strong>{comm.name}</strong>
                        </td>
                        <td>{comm.plainRole}</td>
                        <td>{comm.decisionPower}</td>
                        <td>{comm.keyOutputs}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="frhw-muted" style={{ marginTop: '0.6rem' }}>
                <strong>Selected state nodal department:</strong> {jurisdiction.nodalDepartment} —{' '}
                <SafeGovLink url={jurisdiction.portalUrl}>{jurisdiction.portalUrl}</SafeGovLink>
              </p>
              <p className="frhw-muted">{jurisdiction.stateNote}</p>
            </article>
          </section>
        )}

        {/* TAB 2: CHECKLIST & MEETING TEMPLATE */}
        {activeTab === 'checklist' && (
          <section id="frhw-panel-checklist" role="tabpanel" aria-labelledby="frhw-tab-checklist">
            <article className="frhw-card">
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.75rem', alignItems: 'center' }}>
                <div>
                  <h2>
                    Document Checklist — {pathway} ({jurisdiction.name})
                  </h2>
                  <p className="frhw-muted" style={{ margin: 0 }}>
                    Completed locally: {completedCount} / {checklistItems.length} items. Works offline and prints cleanly.
                  </p>
                </div>
                <div className="frhw-field" style={{ minWidth: '14rem' }}>
                  <label htmlFor="frhw-pathway-select">Claim pathway</label>
                  <select id="frhw-pathway-select" value={pathway} onChange={(e) => setPathway(e.target.value)}>
                    <option value="IFR">IFR — Form A (Individual)</option>
                    <option value="CR">CR — Form B (Community Rights)</option>
                    <option value="CFR">CFR — Form C (Community Forest Resource)</option>
                  </select>
                </div>
              </div>

              <ul className="frhw-checklist">
                {checklistItems.map((item) => (
                  <li key={item.id} className="frhw-check-item">
                    <input
                      id={item.id}
                      type="checkbox"
                      checked={checkedIds.includes(item.id)}
                      onChange={() => toggleChecklist(item.id)}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <label htmlFor={item.id} style={{ fontWeight: 600, cursor: 'pointer' }}>
                        {item.title}{' '}
                        <span className="frhw-muted">({item.ruleRef})</span>
                      </label>
                      {item.required ? (
                        <span style={{ marginLeft: '0.4rem' }} className="frhw-badge frhw-badge-current">
                          Core item
                        </span>
                      ) : (
                        <span style={{ marginLeft: '0.4rem' }} className="frhw-badge frhw-badge-needs_local_check">
                          As applicable
                        </span>
                      )}
                      <p style={{ margin: '0.3rem 0' }}>{item.localGuidance}</p>
                      {item.jurisdictionReviewFlag && (
                        <p className="frhw-banner frhw-banner-warning" style={{ margin: '0.35rem 0', padding: '0.45rem 0.65rem' }}>
                          State rule review flag: Verify current {item.jurisdictionName} circular before relying on local format details.
                        </p>
                      )}
                      {item.sensitiveNote && (
                        <p className="frhw-muted" style={{ margin: '0.25rem 0' }}>
                          <strong>Privacy safeguard:</strong> {item.sensitiveNote}
                        </p>
                      )}
                      <SourceCitationInline sourceIds={item.sourceIds} />
                    </div>
                  </li>
                ))}
              </ul>

              <div className="frhw-btn-row frhw-no-print">
                <button type="button" className="frhw-btn frhw-btn-primary" onClick={() => window.print()}>
                  {copy.printButton}
                </button>
                <button type="button" className="frhw-btn" onClick={handleExportMarkdown}>
                  {copy.exportMdButton}
                </button>
                <button type="button" className="frhw-btn" onClick={handleExportJson}>
                  {copy.exportJsonButton}
                </button>
                <button type="button" className="frhw-btn frhw-btn-danger" onClick={handleClearLocal}>
                  {copy.clearLocalButton}
                </button>
              </div>
            </article>

            <article className="frhw-card">
              <h2>Adaptable Community Meeting Preparation Template</h2>
              <p className="frhw-muted">
                Record only counts, dates, and redacted agenda notes. Keep signed attendance sheets and maps offline in the official Gram Sabha register.
              </p>

              {meetingPiiFindings.length > 0 && (
                <div className="frhw-banner frhw-banner-danger" role="alert">
                  <strong>Privacy warning:</strong> Possible sensitive data detected (
                  {meetingPiiFindings.map((f) => f.label).join(', ')}). Exports will redact it automatically — please remove personal names and exact locations.
                </div>
              )}

              <div className="frhw-grid-2">
                <div className="frhw-field">
                  <label htmlFor="frhw-mt-type">Meeting purpose</label>
                  <select
                    id="frhw-mt-type"
                    value={meetingDraft.meetingType}
                    onChange={(e) => setMeetingDraft((d) => ({ ...d, meetingType: e.target.value }))}
                  >
                    <option value="gram_sabha_claim_hearing">Gram Sabha Claim Hearing / Resolution</option>
                    <option value="frc_constitution">FRC Constitution Meeting</option>
                    <option value="frc_field_verification">FRC Field Verification Preparation</option>
                    <option value="cfr_boundary_coordination">CFR / Adjacent Village Coordination</option>
                    <option value="notice_deficiency_review">Deficiency / Remand Notice Review</option>
                  </select>
                </div>

                <div className="frhw-field">
                  <label htmlFor="frhw-mt-date">Meeting date</label>
                  <input
                    id="frhw-mt-date"
                    type="date"
                    value={meetingDraft.meetingDate}
                    onChange={(e) => setMeetingDraft((d) => ({ ...d, meetingDate: e.target.value }))}
                  />
                </div>

                <div className="frhw-field">
                  <label htmlFor="frhw-mt-notice-date">Advance notice issued date</label>
                  <input
                    id="frhw-mt-notice-date"
                    type="date"
                    value={meetingDraft.noticeIssuedDate}
                    onChange={(e) => setMeetingDraft((d) => ({ ...d, noticeIssuedDate: e.target.value }))}
                  />
                </div>

                <div className="frhw-field">
                  <label htmlFor="frhw-mt-ref">Masked reference code (no names)</label>
                  <input
                    id="frhw-mt-ref"
                    type="text"
                    placeholder="e.g. FRA-2026-042"
                    value={meetingDraft.maskedReferenceCode}
                    onChange={(e) => setMeetingDraft((d) => ({ ...d, maskedReferenceCode: e.target.value }))}
                  />
                </div>

                <div className="frhw-field">
                  <label htmlFor="frhw-mt-count">Attendee count (number only, no names)</label>
                  <input
                    id="frhw-mt-count"
                    type="number"
                    min="0"
                    value={meetingDraft.attendeeCount}
                    onChange={(e) => setMeetingDraft((d) => ({ ...d, attendeeCount: e.target.value }))}
                  />
                </div>

                <label className="frhw-checkbox-inline" htmlFor="frhw-mt-quorum">
                  <input
                    id="frhw-mt-quorum"
                    type="checkbox"
                    checked={Boolean(meetingDraft.quorumConfirmed)}
                    onChange={(e) => setMeetingDraft((d) => ({ ...d, quorumConfirmed: e.target.checked }))}
                  />
                  Quorum check noted in offline register
                </label>
              </div>

              <div className="frhw-field" style={{ marginTop: '0.75rem' }}>
                <label htmlFor="frhw-mt-agenda">Adaptable agenda</label>
                <textarea
                  id="frhw-mt-agenda"
                  value={meetingDraft.agendaSummary}
                  onChange={(e) => setMeetingDraft((d) => ({ ...d, agendaSummary: e.target.value }))}
                />
              </div>

              <div className="frhw-field" style={{ marginTop: '0.75rem' }}>
                <label htmlFor="frhw-mt-local">Local community adaptation notes (no names/GPS)</label>
                <textarea
                  id="frhw-mt-local"
                  value={meetingDraft.localAdaptationNotes}
                  onChange={(e) => setMeetingDraft((d) => ({ ...d, localAdaptationNotes: e.target.value }))}
                  placeholder="Optional: language spoken at meeting, interpretation needs, accessibility notes."
                />
              </div>
            </article>
          </section>
        )}

        {/* TAB 3: DATES, NOTICES & OVERLAPS */}
        {activeTab === 'records' && (
          <section id="frhw-panel-records" role="tabpanel" aria-labelledby="frhw-tab-records">
            <article className="frhw-card">
              <h2>Record Dates &amp; Masked Reference Numbers (No File Uploads)</h2>
              <p className="frhw-muted">
                This workspace intentionally provides <strong>no file upload control</strong> so sensitive evidence, maps, and personal IDs never leave your custody.
              </p>

              {claimFormErrors.length > 0 && (
                <div className="frhw-banner frhw-banner-danger" role="alert">
                  <strong>Fix the following before saving:</strong>
                  <ul style={{ margin: '0.35rem 0 0' }}>
                    {claimFormErrors.map((err) => (
                      <li key={err}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {claimDraftPiiFindings.length > 0 && (
                <div className="frhw-banner frhw-banner-warning" role="alert">
                  <strong>Redaction warning:</strong> Detected{' '}
                  {claimDraftPiiFindings.map((f) => f.label).join(', ')}. Sensitive values will be masked/redacted when saved.
                </div>
              )}

              <form onSubmit={handleAddClaim}>
                <div className="frhw-grid-3">
                  <div className="frhw-field">
                    <label htmlFor="frhw-clm-pathway">Claim pathway</label>
                    <select
                      id="frhw-clm-pathway"
                      value={claimForm.pathway}
                      onChange={(e) => setClaimForm((c) => ({ ...c, pathway: e.target.value }))}
                    >
                      <option value="IFR">IFR (Form A)</option>
                      <option value="CR">CR (Form B)</option>
                      <option value="CFR">CFR (Form C)</option>
                    </select>
                  </div>

                  <div className="frhw-field">
                    <label htmlFor="frhw-clm-stage">Current stage</label>
                    <select
                      id="frhw-clm-stage"
                      value={claimForm.stage}
                      onChange={(e) => setClaimForm((c) => ({ ...c, stage: e.target.value }))}
                    >
                      {CLAIM_STAGES.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="frhw-field">
                    <label htmlFor="frhw-clm-ref">Reference number (will be masked)</label>
                    <input
                      id="frhw-clm-ref"
                      type="text"
                      placeholder="e.g. FRA-2026-0142"
                      value={claimForm.referenceCode}
                      onChange={(e) => setClaimForm((c) => ({ ...c, referenceCode: e.target.value }))}
                    />
                  </div>

                  <div className="frhw-field">
                    <label htmlFor="frhw-clm-sub">Submission date</label>
                    <input
                      id="frhw-clm-sub"
                      type="date"
                      value={claimForm.submissionDate}
                      onChange={(e) => setClaimForm((c) => ({ ...c, submissionDate: e.target.value }))}
                    />
                  </div>

                  <div className="frhw-field">
                    <label htmlFor="frhw-clm-hear">Hearing / verification date</label>
                    <input
                      id="frhw-clm-hear"
                      type="date"
                      value={claimForm.hearingDate}
                      onChange={(e) => setClaimForm((c) => ({ ...c, hearingDate: e.target.value }))}
                    />
                  </div>

                  <div className="frhw-field">
                    <label htmlFor="frhw-clm-dec">Written decision communication date</label>
                    <input
                      id="frhw-clm-dec"
                      type="date"
                      value={claimForm.decisionDate}
                      onChange={(e) => setClaimForm((c) => ({ ...c, decisionDate: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="frhw-field" style={{ marginTop: '0.75rem' }}>
                  <label htmlFor="frhw-clm-notes">Non-sensitive procedural notes</label>
                  <input
                    id="frhw-clm-notes"
                    type="text"
                    placeholder="e.g. Acknowledgement requested; remand reason filed offline"
                    value={claimForm.notes}
                    onChange={(e) => setClaimForm((c) => ({ ...c, notes: e.target.value }))}
                  />
                </div>

                <div className="frhw-btn-row">
                  <button type="submit" className="frhw-btn frhw-btn-primary">
                    Save local milestone record
                  </button>
                  <button type="button" className="frhw-btn" onClick={handleExportCsv}>
                    {copy.exportCsvButton}
                  </button>
                </div>
              </form>

              <h3 style={{ marginTop: '1.25rem' }}>Saved Local Records ({claims.length})</h3>
              {claims.length === 0 ? (
                <p className="frhw-muted">No dates or references recorded yet. Add an entry above or load a sample overlap scenario below.</p>
              ) : (
                <div className="frhw-table-wrap">
                  <table className="frhw-table">
                    <thead>
                      <tr>
                        <th scope="col">Masked Ref</th>
                        <th scope="col">Pathway</th>
                        <th scope="col">Stage</th>
                        <th scope="col">Submitted</th>
                        <th scope="col">Hearing</th>
                        <th scope="col">Decision</th>
                        <th scope="col">Notes</th>
                        <th scope="col">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {claims.map((c) => (
                        <tr key={c.id}>
                          <td>{c.referenceCode || '—'}</td>
                          <td>{c.pathway}</td>
                          <td>{c.stage}</td>
                          <td>{c.submissionDate || '—'}</td>
                          <td>{c.hearingDate || '—'}</td>
                          <td>{c.decisionDate || '—'}</td>
                          <td>{c.notes || '—'}</td>
                          <td>
                            <button type="button" className="frhw-btn frhw-btn-danger" onClick={() => handleRemoveClaim(c.id)}>
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>

            <article className="frhw-card">
              <h2>Multiple Claims &amp; Overlapping Community Rights Checker</h2>
              <p className="frhw-muted">{overlapAnalysis.keepSeparateNotice}</p>
              {overlapAnalysis.alerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`frhw-banner ${alert.severity === 'warning' ? 'frhw-banner-warning' : 'frhw-banner-info'}`}
                >
                  <strong>{alert.title}:</strong> {alert.guidance}
                </div>
              ))}
              <h3>Load a Synthetic Overlap Scenario to Test</h3>
              <div className="frhw-btn-row">
                {OVERLAP_SCENARIOS.map((scn) => (
                  <button key={scn.id} type="button" className="frhw-btn" onClick={() => loadOverlapScenario(scn)}>
                    {scn.title.replace('Sample Scenario: ', '')}
                  </button>
                ))}
              </div>
            </article>

            <article className="frhw-card">
              <h2>{EDITORIAL_EXPLANATIONS.acknowledgementGuidance.heading}</h2>
              <p>{EDITORIAL_EXPLANATIONS.acknowledgementGuidance.plainSummary}</p>
              <div className="frhw-field" style={{ maxWidth: '14rem', marginBottom: '0.6rem' }}>
                <label htmlFor="frhw-ack-count">Number of supporting sheets</label>
                <input
                  id="frhw-ack-count"
                  type="number"
                  min="0"
                  value={ackAttachmentCount}
                  onChange={(e) => setAckAttachmentCount(e.target.value)}
                />
              </div>
              <pre className="frhw-pre" aria-label="Acknowledgement request draft">
                {ackDraft}
              </pre>
              <SourceCitationInline sourceIds={EDITORIAL_EXPLANATIONS.acknowledgementGuidance.sourceIds} />
            </article>

            <article className="frhw-card">
              <h2>Neutral Guidance for Deficiencies, Notices &amp; 60-Day Appeal Window</h2>
              <div className="frhw-grid-2">
                {NOTICE_RESPONSE_SCENARIOS.map((item) => (
                  <div key={item.id} className="frhw-card" style={{ marginBottom: 0 }}>
                    <h3>{item.label}</h3>
                    <p>{item.plainGuidance}</p>
                    <p className="frhw-muted">
                      <strong>Avoid:</strong> {item.doNotDo}
                    </p>
                    <SourceCitationInline sourceIds={item.sourceIds} />
                  </div>
                ))}
              </div>

              <div className="frhw-field" style={{ maxWidth: '20rem', marginTop: '1rem' }}>
                <label htmlFor="frhw-appeal-date">Informational 60-day check (written communication date)</label>
                <input
                  id="frhw-appeal-date"
                  type="date"
                  value={appealCommDate}
                  onChange={(e) => setAppealCommDate(e.target.value)}
                />
              </div>
              {appealEstimate && (
                <div className="frhw-banner frhw-banner-info" style={{ marginTop: '0.65rem' }}>
                  {appealEstimate.valid ? (
                    <>
                      <strong>Estimated 60th day:</strong> {appealEstimate.estimatedDeadline} (
                      {appealEstimate.daysRemaining !== null ? `${appealEstimate.daysRemaining} day(s) from ${DEFAULT_REFERENCE_DATE}` : 'check date'}).
                    </>
                  ) : (
                    <strong>Invalid date entered.</strong>
                  )}
                  <div className="frhw-muted" style={{ marginTop: '0.25rem' }}>
                    {appealEstimate.disclaimer}
                  </div>
                </div>
              )}
            </article>
          </section>
        )}

        {/* TAB 4: SOURCES & GLOSSARY */}
        {activeTab === 'sources' && (
          <section id="frhw-panel-sources" role="tabpanel" aria-labelledby="frhw-tab-sources">
            <article className="frhw-card">
              <h2>Authoritative Source Register ({jurisdiction.name})</h2>
              <p className="frhw-muted">
                Source records are stored separately from plain-language editorial explanations. Every entry shows jurisdiction, URL, publication date, effective date, last-verified date, and editorial review status.
              </p>

              {visibleSources.length === 0 ? (
                <p className="frhw-muted">No source records match the current filter.</p>
              ) : (
                <div className="frhw-grid-2">
                  {visibleSources.map((src) => (
                    <article key={src.id} className="frhw-card" style={{ marginBottom: 0 }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
                        <StatusBadge status={src.freshness.status} />
                        <span className="frhw-muted">{src.jurisdiction}</span>
                      </div>
                      <h3 style={{ marginTop: '0.45rem' }}>{src.title}</h3>
                      <p className="frhw-muted" style={{ margin: '0.2rem 0' }}>
                        <strong>Authority:</strong> {src.authority}
                      </p>
                      <p className="frhw-muted" style={{ margin: '0.2rem 0' }}>
                        <strong>Citation:</strong> {src.citation}
                      </p>
                      <p className="frhw-muted" style={{ margin: '0.2rem 0' }}>
                        <strong>URL:</strong> <SafeGovLink url={src.sourceUrl}>{src.sourceUrl || 'Unavailable'}</SafeGovLink>
                      </p>
                      <div className="frhw-source-meta">
                        <span>Published: {src.publicationDate || 'Not specified'}</span>
                        <span>Effective: {src.effectiveDate || 'Not specified'}</span>
                        <span>Last verified: {src.lastVerifiedDate || 'Unverified'}</span>
                      </div>
                      <p className="frhw-muted" style={{ marginTop: '0.35rem' }}>
                        <strong>Freshness check:</strong> {src.freshness.reason}
                      </p>
                      {src.supersededBy && (
                        <p className="frhw-banner frhw-banner-warning" style={{ margin: '0.4rem 0 0', padding: '0.45rem 0.65rem' }}>
                          Replaced / updated by source record <code>{src.supersededBy}</code>.
                        </p>
                      )}
                      {src.correctedFrom && (
                        <p className="frhw-banner frhw-banner-info" style={{ margin: '0.4rem 0 0', padding: '0.45rem 0.65rem' }}>
                          Amends / updates earlier record <code>{src.correctedFrom}</code>.
                        </p>
                      )}
                      {src.editorialWarning && (
                        <p className="frhw-banner frhw-banner-warning" style={{ margin: '0.4rem 0 0', padding: '0.45rem 0.65rem' }}>
                          <strong>Editorial note:</strong> {src.editorialWarning}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </article>

            <article className="frhw-card">
              <h2>Local Terminology &amp; Translation Review Glossary</h2>
              <p className="frhw-muted">{copy.translationNotice}</p>
              <div className="frhw-field" style={{ maxWidth: '22rem', marginBottom: '0.75rem' }}>
                <label htmlFor="frhw-glossary-search">Filter terminology</label>
                <input
                  id="frhw-glossary-search"
                  type="search"
                  placeholder="Search Gram Sabha, Nistar, MFP, CFR…"
                  value={glossaryQuery}
                  onChange={(e) => setGlossaryQuery(e.target.value)}
                />
              </div>
              <div className="frhw-table-wrap">
                <table className="frhw-table">
                  <thead>
                    <tr>
                      <th scope="col">Term</th>
                      <th scope="col">Local wording ({language})</th>
                      <th scope="col">Plain meaning</th>
                      <th scope="col">Translation review status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredGlossary.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.term}</strong>
                        </td>
                        <td>{language === 'en' ? item.term : item.localVariants[language] || item.term}</td>
                        <td>
                          {item.plainDefinition}
                          <SourceCitationInline sourceIds={item.sourceIds} />
                        </td>
                        <td>
                          <StatusBadge status={item.reviewStatus} />
                          <div className="frhw-muted" style={{ marginTop: '0.25rem' }}>
                            {item.reviewerRole} ({item.reviewedDate})
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          </section>
        )}
      </main>
    </div>
  );
}
