/**
 * @file IndustrialAreaHazardCoordination.jsx
 * @description Multilingual, keyboard-accessible civic workspace for Issue #8351:
 * Industrial-area public hazard advisory, agency referral and community follow-up
 * coordination platform.
 */

import { useContext, useMemo, useRef, useState } from 'react';
import { LanguageContext } from '../../context/LanguageContext.jsx';
import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  AUTHORITY_CATEGORIES,
  EVIDENCE_RETENTION_GUIDANCE,
  EVIDENCE_SENSITIVITIES,
  INCIDENT_CATEGORIES,
  JURISDICTIONS,
  RETENTION_WINDOWS_DAYS,
  ROLES,
  SEVERITY_LEVELS,
  UI_LANGUAGES,
  VERIFICATION_LABELS,
  getAuthorityMeta,
  getCategoryLabel,
  getCopy,
} from './catalog.js';
import {
  buildMinimizedSummaryCsv,
  canPerform,
  clearWorkspaceState,
  computeAggregateSummary,
  createInitialState,
  escalateReport,
  evaluateEscalation,
  findDuplicateCandidates,
  getPublicReports,
  linkDuplicate,
  loadWorkspaceState,
  moderateReport,
  publishAdvisory,
  redactReporterPii,
  referReport,
  saveWorkspaceState,
  submitReport,
  unlinkDuplicate,
  updateVerification,
  upsertRoutingRule,
} from './engine.js';
import './workspace.css';

const TABS = ['report', 'public', 'queue', 'advisories', 'trends'];

const ROLE_LABELS = {
  public_resident: 'Public Resident',
  moderator: 'Moderator',
  coordinator: 'Coordinator',
  authority: 'Authority',
};

function formatDateTime(iso) {
  if (!iso) return '—';
  return String(iso).replace('T', ' ').slice(0, 16) + ' UTC';
}

function escalationTone(status) {
  if (status === 'overdue' || status === 'escalated') return 'iahc-badge--danger';
  if (status === 'at_risk') return 'iahc-badge--warn';
  if (status === 'acknowledged' || status === 'resolved') return 'iahc-badge--ok';
  return '';
}

function SuppressionBarList({ title, items, labelFor, maxCount }) {
  const denom = Math.max(1, maxCount);
  return (
    <div className="iahc-card">
      <h3>{title}</h3>
      {items.length === 0 ? (
        <p className="iahc-muted">No approved reports recorded yet.</p>
      ) : (
        items.map((item) => {
          const width = item.suppressed ? 12 : Math.max(8, Math.round(((item.count || 0) / denom) * 100));
          return (
            <div className="iahc-bar-row" key={item.key}>
              <span>{labelFor ? labelFor(item.key) : item.key}</span>
              <div className="iahc-bar-track" aria-hidden="true">
                <div className="iahc-bar-fill" style={{ width: `${width}%` }} />
              </div>
              <strong>{item.display}</strong>
            </div>
          );
        })
      )}
    </div>
  );
}

export default function IndustrialAreaHazardCoordination({
  initialTab = 'report',
  initialRole = 'public_resident',
  referenceNow = '2026-12-30T17:30:00.000Z',
}) {
  const langCtx = useContext(LanguageContext);
  const [loaded] = useState(() => loadWorkspaceState());
  const [workspace, setWorkspace] = useState(loaded.state);
  const [persistLocal, setPersistLocal] = useState(loaded.persisted);
  const [language, setLanguage] = useState(() =>
    langCtx && UI_LANGUAGES.some((l) => l.code === langCtx.language) ? langCtx.language : 'en'
  );
  const [role, setRole] = useState(ROLES.includes(initialRole) ? initialRole : 'public_resident');
  const [activeTab, setActiveTab] = useState(TABS.includes(initialTab) ? initialTab : 'report');
  const [notice, setNotice] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Public feed filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  // Report submission form state
  const [category, setCategory] = useState('smoke_emissions');
  const [jurisdiction, setJurisdiction] = useState('MH-MIDC');
  const [zone, setZone] = useState('');
  const [industrialEstate, setIndustrialEstate] = useState(true);
  const [severity, setSeverity] = useState('moderate');
  const [observedAt, setObservedAt] = useState('2026-12-30T12:00');
  const [description, setDescription] = useState('');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [evidenceSensitivity, setEvidenceSensitivity] = useState('public_safe');
  const [evidenceRetention, setEvidenceRetention] = useState(90);
  const [anonymous, setAnonymous] = useState(true);
  const [reporterContact, setReporterContact] = useState('');

  // Queue inline action inputs keyed by report id
  const [queueRefs, setQueueRefs] = useState({});
  const [queueNotes, setQueueNotes] = useState({});
  const [queueAuthorities, setQueueAuthorities] = useState({});
  const [queueLabels, setQueueLabels] = useState({});

  // Advisory form state
  const [advKind, setAdvKind] = useState('advisory');
  const [advTitle, setAdvTitle] = useState('');
  const [advCategory, setAdvCategory] = useState('smoke_emissions');
  const [advJurisdiction, setAdvJurisdiction] = useState('MH-MIDC');
  const [advZone, setAdvZone] = useState('');
  const [advAuthority, setAdvAuthority] = useState('');
  const [advRef, setAdvRef] = useState('');
  const [advUrl, setAdvUrl] = useState('https://www.mpcb.gov.in/');
  const [advFrom, setAdvFrom] = useState('2026-12-30');
  const [advUntil, setAdvUntil] = useState('2027-01-06');
  const [advSummary, setAdvSummary] = useState('');
  const [advLinkedId, setAdvLinkedId] = useState('');

  // Routing rule form state
  const [ruleJurisdiction, setRuleJurisdiction] = useState('MH-MIDC');
  const [ruleCategory, setRuleCategory] = useState('fugitive_dust_noise');
  const [ruleAuthority, setRuleAuthority] = useState('pollution_control_board');
  const [ruleSlaHours, setRuleSlaHours] = useState(16);
  const [ruleSourceRef, setRuleSourceRef] = useState('');
  const [ruleSourceUrl, setRuleSourceUrl] = useState('https://www.mpcb.gov.in/');

  const tabRefs = useRef([]);
  const copy = getCopy(language);
  const previewText = useMemo(() => redactReporterPii(description), [description]);

  const publicReports = useMemo(
    () => getPublicReports(workspace, { includeAllModeration: false, actorRole: role }),
    [workspace, role]
  );

  const filteredPublicReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publicReports.filter((r) => {
      if (categoryFilter !== 'ALL' && r.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.zone.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.jurisdiction.toLowerCase().includes(q)
      );
    });
  }, [publicReports, searchQuery, categoryFilter]);

  const queueReports = useMemo(
    () => getPublicReports(workspace, { includeAllModeration: true, actorRole: role }),
    [workspace, role]
  );

  const summary = useMemo(
    () => computeAggregateSummary(workspace, { now: referenceNow, suppressionThreshold: 3 }),
    [workspace, referenceNow]
  );

  const maxBucket = useMemo(
    () => Math.max(3, ...summary.byCategory.map((b) => b.count || 0)),
    [summary]
  );

  function commitWorkspace(nextState, message, shouldPersist = persistLocal) {
    setWorkspace(nextState);
    setErrorMsg('');
    setNotice(message);
    if (shouldPersist) {
      saveWorkspaceState(nextState);
    }
  }

  function runAction(fn, successMessage) {
    try {
      const result = fn();
      commitWorkspace(result.state, successMessage);
      return result;
    } catch (err) {
      setNotice(null);
      setErrorMsg(err?.message || 'Action could not be completed.');
      return null;
    }
  }

  function handleTabKeyDown(event, index) {
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TABS.length - 1;
    if (nextIdx !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIdx]);
      tabRefs.current[nextIdx]?.focus();
    }
  }

  function handlePersistToggle(checked) {
    setPersistLocal(checked);
    if (checked) {
      saveWorkspaceState(workspace);
    } else {
      clearWorkspaceState();
    }
  }

  function handleResetLocal() {
    clearWorkspaceState();
    setPersistLocal(false);
    setWorkspace(createInitialState());
    setErrorMsg('');
    setNotice('Local data cleared and illustrative sample state restored.');
  }

  function handleReportSubmit(event) {
    event.preventDefault();
    const res = runAction(
      () =>
        submitReport(
          workspace,
          {
            category,
            jurisdiction,
            zone,
            industrialEstate,
            severity,
            observedAt: observedAt ? `${observedAt}:00.000Z` : referenceNow,
            description,
            anonymous,
            reporterContact,
            evidence: evidenceNote.trim()
              ? [
                  {
                    label: evidenceNote,
                    sensitivity: evidenceSensitivity,
                    retentionDays: Number(evidenceRetention),
                  },
                ]
              : [],
          },
          { actorRole: role, now: referenceNow }
        ),
      `${copy.form.submittedOk}`
    );
    if (res) {
      setZone('');
      setDescription('');
      setEvidenceNote('');
      setReporterContact('');
      setNotice(`${copy.form.submittedOk} Reference: ${res.report.id}`);
    }
  }

  function handleAdvisorySubmit(event) {
    event.preventDefault();
    const res = runAction(
      () =>
        publishAdvisory(
          workspace,
          {
            kind: advKind,
            title: advTitle,
            category: advCategory,
            jurisdiction: advJurisdiction,
            zone: advZone,
            sourceAuthority: advAuthority,
            sourceReference: advRef,
            sourceUrl: advUrl,
            effectiveFrom: advFrom,
            effectiveUntil: advUntil,
            summary: advSummary,
            linkedReportIds: advLinkedId ? [advLinkedId] : [],
          },
          { actorRole: role, now: referenceNow }
        ),
      'Official advisory published with source attribution and effective dates.'
    );
    if (res) {
      setAdvTitle('');
      setAdvZone('');
      setAdvAuthority('');
      setAdvRef('');
      setAdvSummary('');
      setAdvLinkedId('');
    }
  }

  function handleRuleSubmit(event) {
    event.preventDefault();
    const res = runAction(
      () =>
        upsertRoutingRule(
          workspace,
          {
            jurisdiction: ruleJurisdiction,
            category: ruleCategory,
            primaryAuthority: ruleAuthority,
            slaHours: Number(ruleSlaHours),
            sourceRef: ruleSourceRef || 'Custom jurisdiction routing rule',
            sourceUrl: ruleSourceUrl,
          },
          { actorRole: role }
        ),
      'Configurable jurisdiction routing rule saved.'
    );
    if (res) {
      setRuleSourceRef('');
    }
  }

  function handleExportCsv() {
    if (typeof window === 'undefined' || typeof Blob === 'undefined') return;
    const csv = buildMinimizedSummaryCsv(summary);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'industrial-hazard-aggregate-summary.csv';
    link.click();
    URL.revokeObjectURL(url);
    setNotice('Downloaded privacy-preserving aggregate CSV summary.');
  }

  return (
    <div className="iahc-page" lang={language}>
      <a href="#iahc-main" className="iahc-skip-link">
        {copy.skipLink}
      </a>

      <div className="iahc-toolbar">
        <p className="iahc-eyebrow">{copy.eyebrow}</p>
        <div className="iahc-controls">
          <label className="iahc-inline-label" htmlFor="iahc-lang">
            {copy.langLabel}
          </label>
          <select
            id="iahc-lang"
            className="iahc-select"
            style={{ width: 'auto' }}
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            {UI_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>

          <label className="iahc-inline-label" htmlFor="iahc-role">
            {copy.roleLabel}
          </label>
          <select
            id="iahc-role"
            className="iahc-select"
            style={{ width: 'auto' }}
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setErrorMsg('');
            }}
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <header className="iahc-hero">
        <h1>{copy.title}</h1>
        <p className="iahc-lead">{copy.lead}</p>
      </header>

      <section className="iahc-card iahc-banner--safety" aria-label={copy.safetyBannerTitle}>
        <strong>{copy.safetyBannerTitle}</strong>
        <p className="iahc-muted" style={{ margin: '0.3rem 0' }}>
          {copy.safetyBannerBody}
        </p>
        <a href="tel:112" className="iahc-emergency-link">
          {copy.emergencyLabel}
        </a>
      </section>

      {errorMsg && (
        <div className="iahc-card iahc-banner--error" role="alert">
          {errorMsg}
        </div>
      )}
      {notice && (
        <div className="iahc-card iahc-banner--ok" role="status" aria-live="polite">
          {notice}
        </div>
      )}

      <div className="iahc-tablist" role="tablist" aria-label="Workspace sections">
        {TABS.map((tabId, idx) => (
          <button
            key={tabId}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            id={`iahc-tab-${tabId}`}
            aria-controls={`iahc-panel-${tabId}`}
            aria-selected={activeTab === tabId}
            tabIndex={activeTab === tabId ? 0 : -1}
            className="iahc-tab"
            onClick={() => setActiveTab(tabId)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {copy.tabs[tabId]}
          </button>
        ))}
      </div>

      <main id="iahc-main">
        {activeTab === 'report' && (
          <section id="iahc-panel-report" role="tabpanel" aria-labelledby="iahc-tab-report" className="iahc-card">
            <h2>{copy.form.heading}</h2>
            <p className="iahc-muted">{copy.form.sub}</p>

            <form onSubmit={handleReportSubmit}>
              <div className="iahc-grid">
                <div className="iahc-field">
                  <label htmlFor="iahc-cat">{copy.form.category}</label>
                  <select
                    id="iahc-cat"
                    className="iahc-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {INCIDENT_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {getCategoryLabel(c.id, language)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="iahc-field">
                  <label htmlFor="iahc-jur">{copy.form.jurisdiction}</label>
                  <select
                    id="iahc-jur"
                    className="iahc-select"
                    value={jurisdiction}
                    onChange={(e) => setJurisdiction(e.target.value)}
                  >
                    {JURISDICTIONS.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="iahc-field">
                  <label htmlFor="iahc-sev">{copy.form.severity}</label>
                  <select
                    id="iahc-sev"
                    className="iahc-select"
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value)}
                  >
                    {SEVERITY_LEVELS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="iahc-field">
                  <label htmlFor="iahc-observed">{copy.form.observedAt}</label>
                  <input
                    id="iahc-observed"
                    type="datetime-local"
                    className="iahc-input"
                    value={observedAt}
                    onChange={(e) => setObservedAt(e.target.value)}
                  />
                </div>
              </div>

              <div className="iahc-field">
                <label htmlFor="iahc-zone">{copy.form.zone}</label>
                <input
                  id="iahc-zone"
                  type="text"
                  required
                  minLength={3}
                  className="iahc-input"
                  placeholder={copy.form.zonePlaceholder}
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                />
              </div>

              <label className="iahc-checkbox-row">
                <input
                  type="checkbox"
                  checked={industrialEstate}
                  onChange={(e) => setIndustrialEstate(e.target.checked)}
                />
                {copy.form.industrialEstate}
              </label>

              <div className="iahc-field">
                <label htmlFor="iahc-desc">{copy.form.description}</label>
                <textarea
                  id="iahc-desc"
                  rows={4}
                  required
                  minLength={10}
                  className="iahc-textarea"
                  placeholder={copy.form.descriptionPlaceholder}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              {description.trim().length > 0 && (
                <div className="iahc-card" style={{ background: 'var(--iahc-surface-alt)' }}>
                  <strong style={{ fontSize: '0.85rem' }}>{copy.form.redactionPreview}:</strong>
                  <p className="iahc-muted" style={{ margin: '0.25rem 0 0' }}>
                    {previewText}
                  </p>
                </div>
              )}

              <div className="iahc-grid">
                <div className="iahc-field">
                  <label htmlFor="iahc-ev">{copy.form.evidenceLabel}</label>
                  <input
                    id="iahc-ev"
                    type="text"
                    className="iahc-input"
                    placeholder={copy.form.evidencePlaceholder}
                    value={evidenceNote}
                    onChange={(e) => setEvidenceNote(e.target.value)}
                  />
                </div>
                <div className="iahc-field">
                  <label htmlFor="iahc-ev-sens">{copy.form.evidenceSensitivity}</label>
                  <select
                    id="iahc-ev-sens"
                    className="iahc-select"
                    value={evidenceSensitivity}
                    onChange={(e) => setEvidenceSensitivity(e.target.value)}
                  >
                    {EVIDENCE_SENSITIVITIES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="iahc-field">
                  <label htmlFor="iahc-ev-ret">{copy.form.evidenceRetention}</label>
                  <select
                    id="iahc-ev-ret"
                    className="iahc-select"
                    value={evidenceRetention}
                    onChange={(e) => setEvidenceRetention(Number(e.target.value))}
                  >
                    {RETENTION_WINDOWS_DAYS.map((d) => (
                      <option key={d} value={d}>
                        {d} days
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="iahc-checkbox-row">
                <input
                  type="checkbox"
                  checked={anonymous}
                  onChange={(e) => setAnonymous(e.target.checked)}
                />
                {copy.form.anonymous}
              </label>

              {!anonymous && (
                <div className="iahc-field">
                  <label htmlFor="iahc-contact">{copy.form.contactLabel}</label>
                  <input
                    id="iahc-contact"
                    type="text"
                    className="iahc-input"
                    placeholder={copy.form.contactPlaceholder}
                    value={reporterContact}
                    onChange={(e) => setReporterContact(e.target.value)}
                  />
                </div>
              )}

              <label className="iahc-checkbox-row">
                <input
                  type="checkbox"
                  checked={persistLocal}
                  onChange={(e) => handlePersistToggle(e.target.checked)}
                />
                {copy.form.consentLocal}
              </label>

              <button type="submit" className="iahc-btn iahc-btn--primary">
                {copy.form.submit}
              </button>
            </form>
          </section>
        )}

        {activeTab === 'public' && (
          <section id="iahc-panel-public" role="tabpanel" aria-labelledby="iahc-tab-public">
            <div className="iahc-card">
              <div className="iahc-grid">
                <div className="iahc-field">
                  <label htmlFor="iahc-search">Search public reports</label>
                  <input
                    id="iahc-search"
                    type="search"
                    className="iahc-input"
                    placeholder="Zone, report ID, or keyword"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <div className="iahc-field">
                  <label htmlFor="iahc-filter-cat">Category filter</label>
                  <select
                    id="iahc-filter-cat"
                    className="iahc-select"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                  >
                    <option value="ALL">All categories</option>
                    {INCIDENT_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {getCategoryLabel(c.id, language)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <p className="iahc-muted" style={{ margin: 0 }}>
                Showing {filteredPublicReports.length} approved public reports. Reporter contact details and sensitive evidence are omitted from public views.
              </p>
            </div>

            {filteredPublicReports.map((report) => {
              const esc = evaluateEscalation(report, referenceNow);
              const auth = getAuthorityMeta(report.primaryAuthority);
              return (
                <article key={report.id} className="iahc-card" aria-label={`Public report ${report.id}`}>
                  <div className="iahc-badges">
                    <span className="iahc-badge">{report.id}</span>
                    <span className="iahc-badge">{getCategoryLabel(report.category, language)}</span>
                    <span className="iahc-badge">{report.verificationLabel}</span>
                    <span className={`iahc-badge ${escalationTone(esc.status)}`}>
                      SLA: {esc.status}
                    </span>
                    {report.duplicateOfId && (
                      <span className="iahc-badge iahc-badge--warn">
                        Duplicate of {report.duplicateOfId}
                      </span>
                    )}
                    {report.duplicateCount > 0 && (
                      <span className="iahc-badge iahc-badge--ok">
                        {report.duplicateCount} linked corroborating report(s)
                      </span>
                    )}
                  </div>

                  <h3 style={{ margin: '0.2rem 0' }}>{report.zone}</h3>
                  <p className="iahc-muted" style={{ margin: '0.2rem 0' }}>
                    Jurisdiction: {report.jurisdiction} · Observed: {formatDateTime(report.observedAt)} · Authority: {auth.name} ({auth.shortCode})
                    {report.referredSourceRef ? ` · Ref: ${report.referredSourceRef}` : ''}
                  </p>
                  <p>{report.description}</p>

                  {report.evidence.length > 0 && (
                    <p className="iahc-muted">
                      <strong>Public-safe evidence:</strong>{' '}
                      {report.evidence.map((e) => `${e.label} (${e.retentionDays}d retention)`).join('; ')}
                    </p>
                  )}
                  {report.omittedSensitiveEvidenceCount > 0 && (
                    <p className="iahc-muted">
                      <em>
                        {report.omittedSensitiveEvidenceCount} sensitive evidence item(s) omitted for privacy protection.
                      </em>
                    </p>
                  )}

                  <details>
                    <summary>Public status timeline ({report.timeline.length})</summary>
                    <ol className="iahc-timeline">
                      {report.timeline.map((ev) => (
                        <li key={ev.id}>
                          <strong>{ev.type}</strong> · {formatDateTime(ev.at)} · <span>{ev.actorRole}</span>
                          {ev.sourceRef ? ` · Ref: ${ev.sourceRef}` : ''}
                          <div>{ev.summary}</div>
                        </li>
                      ))}
                    </ol>
                  </details>
                </article>
              );
            })}
          </section>
        )}

        {activeTab === 'queue' && (
          <section id="iahc-panel-queue" role="tabpanel" aria-labelledby="iahc-tab-queue">
            {!canPerform(role, 'view_moderation_queue') ? (
              <div className="iahc-card iahc-banner--rbac">
                <h2>Access Control</h2>
                <p>{copy.rbac.residentHint}</p>
              </div>
            ) : (
              <>
                <div className="iahc-card iahc-banner--rbac">
                  <strong>Active role: {ROLE_LABELS[role]}</strong>
                  <p className="iahc-muted" style={{ margin: '0.25rem 0 0' }}>
                    Actions are validated by role-based access control. Authority status updates and escalations require a source reference and preserve UTC timestamps.
                  </p>
                </div>

                {queueReports.map((report) => {
                  const esc = evaluateEscalation(report, referenceNow);
                  const candidates = findDuplicateCandidates(report, workspace.reports);
                  const refValue = queueRefs[report.id] || '';
                  const noteValue = queueNotes[report.id] || '';
                  const authValue = queueAuthorities[report.id] || report.primaryAuthority;
                  const labelValue = queueLabels[report.id] || 'authority_acknowledged';

                  return (
                    <article key={report.id} className="iahc-card">
                      <div className="iahc-badges">
                        <span className="iahc-badge">{report.id}</span>
                        <span className="iahc-badge">Moderation: {report.moderationStatus}</span>
                        <span className="iahc-badge">Verification: {report.verificationLabel}</span>
                        <span className={`iahc-badge ${escalationTone(esc.status)}`}>
                          Escalation: {esc.status}
                          {esc.hoursOverdue > 0 ? ` (${esc.hoursOverdue}h overdue)` : ''}
                        </span>
                      </div>

                      <h3 style={{ margin: '0.2rem 0' }}>
                        {report.zone} — {getCategoryLabel(report.category, language)}
                      </h3>
                      <p className="iahc-muted">{report.description}</p>

                      <div className="iahc-grid">
                        <div className="iahc-field">
                          <label htmlFor={`ref-${report.id}`}>Source / Referral / Escalation Reference</label>
                          <input
                            id={`ref-${report.id}`}
                            type="text"
                            className="iahc-input"
                            placeholder="e.g. MPCB-REF-2026-501"
                            value={refValue}
                            onChange={(e) => setQueueRefs((p) => ({ ...p, [report.id]: e.target.value }))}
                          />
                        </div>
                        <div className="iahc-field">
                          <label htmlFor={`note-${report.id}`}>Action Note (auto-redacted)</label>
                          <input
                            id={`note-${report.id}`}
                            type="text"
                            className="iahc-input"
                            placeholder="Brief public-safe summary"
                            value={noteValue}
                            onChange={(e) => setQueueNotes((p) => ({ ...p, [report.id]: e.target.value }))}
                          />
                        </div>
                      </div>

                      {canPerform(role, 'moderate_report') && (
                        <div className="iahc-btn-row">
                          <button
                            type="button"
                            className="iahc-btn iahc-btn--primary"
                            onClick={() =>
                              runAction(
                                () =>
                                  moderateReport(workspace, {
                                    reportId: report.id,
                                    decision: 'approved_public',
                                    note: noteValue,
                                    actorRole: role,
                                    now: referenceNow,
                                  }),
                                `${report.id} approved for public view.`
                              )
                            }
                          >
                            Approve Public
                          </button>
                          <button
                            type="button"
                            className="iahc-btn"
                            onClick={() =>
                              runAction(
                                () =>
                                  moderateReport(workspace, {
                                    reportId: report.id,
                                    decision: 'held_redaction',
                                    note: noteValue || 'Held for further PII redaction.',
                                    actorRole: role,
                                    now: referenceNow,
                                  }),
                                `${report.id} held for redaction.`
                              )
                            }
                          >
                            Hold Redaction
                          </button>
                          <button
                            type="button"
                            className="iahc-btn iahc-btn--danger"
                            onClick={() =>
                              runAction(
                                () =>
                                  moderateReport(workspace, {
                                    reportId: report.id,
                                    decision: 'rejected',
                                    note: noteValue || 'Rejected after moderation review.',
                                    actorRole: role,
                                    now: referenceNow,
                                  }),
                                `${report.id} rejected.`
                              )
                            }
                          >
                            Reject
                          </button>
                        </div>
                      )}

                      {canPerform(role, 'refer_report') && report.moderationStatus !== 'rejected' && (
                        <div className="iahc-btn-row" style={{ alignItems: 'center' }}>
                          <select
                            aria-label={`Authority for ${report.id}`}
                            className="iahc-select"
                            style={{ width: 'auto' }}
                            value={authValue}
                            onChange={(e) => setQueueAuthorities((p) => ({ ...p, [report.id]: e.target.value }))}
                          >
                            {AUTHORITY_CATEGORIES.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.shortCode} — {a.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className="iahc-btn"
                            onClick={() =>
                              runAction(
                                () =>
                                  referReport(workspace, {
                                    reportId: report.id,
                                    authorityCategory: authValue,
                                    sourceReference: refValue,
                                    note: noteValue,
                                    actorRole: role,
                                    now: referenceNow,
                                  }),
                                `${report.id} referred with reference ${refValue}.`
                              )
                            }
                          >
                            Refer to Authority
                          </button>
                        </div>
                      )}

                      {(canPerform(role, 'authority_update') || canPerform(role, 'corroborate_report')) && (
                        <div className="iahc-btn-row" style={{ alignItems: 'center' }}>
                          <select
                            aria-label={`Verification label for ${report.id}`}
                            className="iahc-select"
                            style={{ width: 'auto' }}
                            value={labelValue}
                            onChange={(e) => setQueueLabels((p) => ({ ...p, [report.id]: e.target.value }))}
                          >
                            {VERIFICATION_LABELS.map((lbl) => (
                              <option key={lbl} value={lbl}>
                                {lbl}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className="iahc-btn"
                            onClick={() =>
                              runAction(
                                () =>
                                  updateVerification(workspace, {
                                    reportId: report.id,
                                    verificationLabel: labelValue,
                                    sourceReference: refValue,
                                    note: noteValue,
                                    actorRole: role,
                                    now: referenceNow,
                                  }),
                                `${report.id} verification updated to ${labelValue}.`
                              )
                            }
                          >
                            Update Verification
                          </button>
                          {canPerform(role, 'escalate_report') && (esc.status === 'overdue' || esc.status === 'at_risk') && (
                            <button
                              type="button"
                              className="iahc-btn iahc-btn--danger"
                              onClick={() =>
                                runAction(
                                  () =>
                                    escalateReport(workspace, {
                                      reportId: report.id,
                                      sourceReference: refValue,
                                      reason: noteValue,
                                      actorRole: role,
                                      now: referenceNow,
                                    }),
                                  `${report.id} escalated to supervisory authority.`
                                )
                              }
                            >
                              Escalate Overdue
                            </button>
                          )}
                        </div>
                      )}

                      {canPerform(role, 'link_duplicate') && (
                        <div className="iahc-btn-row" style={{ alignItems: 'center' }}>
                          {report.duplicateOfId ? (
                            <button
                              type="button"
                              className="iahc-btn"
                              onClick={() =>
                                runAction(
                                  () =>
                                    unlinkDuplicate(workspace, {
                                      duplicateId: report.id,
                                      reason: noteValue,
                                      actorRole: role,
                                      now: referenceNow,
                                    }),
                                  `${report.id} unlinked from ${report.duplicateOfId}.`
                                )
                              }
                            >
                              Unlink from {report.duplicateOfId}
                            </button>
                          ) : (
                            candidates.slice(0, 2).map((cand) => (
                              <button
                                key={cand.reportId}
                                type="button"
                                className="iahc-btn"
                                onClick={() =>
                                  runAction(
                                    () =>
                                      linkDuplicate(workspace, {
                                        duplicateId: report.id,
                                        primaryId: cand.canonicalId,
                                        reason: noteValue || `Matched (${cand.reasons.join(', ')})`,
                                        actorRole: role,
                                        now: referenceNow,
                                      }),
                                    `${report.id} linked as duplicate of ${cand.canonicalId}.`
                                  )
                                }
                              >
                                Link duplicate → {cand.canonicalId} ({Math.round(cand.score * 100)}%)
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </>
            )}
          </section>
        )}

        {activeTab === 'advisories' && (
          <section id="iahc-panel-advisories" role="tabpanel" aria-labelledby="iahc-tab-advisories">
            <h2>Official Advisories & Inspection Updates</h2>
            {workspace.advisories.map((adv) => (
              <article key={adv.id} className="iahc-card">
                <div className="iahc-badges">
                  <span className="iahc-badge">{adv.id}</span>
                  <span className="iahc-badge">{adv.kind}</span>
                  <span className="iahc-badge iahc-badge--ok">{adv.status}</span>
                  <span className="iahc-badge">{adv.jurisdiction}</span>
                </div>
                <h3 style={{ margin: '0.2rem 0' }}>{adv.title}</h3>
                <p className="iahc-muted" style={{ margin: '0.2rem 0' }}>
                  Source: {adv.sourceAuthority} · Ref: {adv.sourceReference} · Effective: {adv.effectiveFrom}
                  {adv.effectiveUntil ? ` to ${adv.effectiveUntil}` : ''} · Issued: {formatDateTime(adv.issuedAt)}
                </p>
                <p>{adv.summary}</p>
                {safeHttpUrl(adv.sourceUrl) && (
                  <a href={safeHttpUrl(adv.sourceUrl)} target="_blank" rel="noopener noreferrer">
                    View official source portal
                  </a>
                )}
              </article>
            ))}

            {canPerform(role, 'publish_advisory') && (
              <div className="iahc-card">
                <h3>Publish Official Advisory / Inspection Update</h3>
                <form onSubmit={handleAdvisorySubmit}>
                  <div className="iahc-grid">
                    <div className="iahc-field">
                      <label htmlFor="adv-kind">Type</label>
                      <select id="adv-kind" className="iahc-select" value={advKind} onChange={(e) => setAdvKind(e.target.value)}>
                        <option value="advisory">Advisory</option>
                        <option value="inspection_update">Inspection update</option>
                      </select>
                    </div>
                    <div className="iahc-field">
                      <label htmlFor="adv-cat">Category</label>
                      <select id="adv-cat" className="iahc-select" value={advCategory} onChange={(e) => setAdvCategory(e.target.value)}>
                        {INCIDENT_CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {getCategoryLabel(c.id, language)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="iahc-field">
                      <label htmlFor="adv-jur">Jurisdiction</label>
                      <select id="adv-jur" className="iahc-select" value={advJurisdiction} onChange={(e) => setAdvJurisdiction(e.target.value)}>
                        {JURISDICTIONS.map((j) => (
                          <option key={j.id} value={j.id}>
                            {j.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="iahc-field">
                      <label htmlFor="adv-link">Link report ID (optional)</label>
                      <input id="adv-link" className="iahc-input" placeholder="RPT-8351-101" value={advLinkedId} onChange={(e) => setAdvLinkedId(e.target.value)} />
                    </div>
                  </div>
                  <div className="iahc-field">
                    <label htmlFor="adv-title">Title</label>
                    <input id="adv-title" required className="iahc-input" value={advTitle} onChange={(e) => setAdvTitle(e.target.value)} />
                  </div>
                  <div className="iahc-grid">
                    <div className="iahc-field">
                      <label htmlFor="adv-auth">Source authority</label>
                      <input id="adv-auth" required className="iahc-input" value={advAuthority} onChange={(e) => setAdvAuthority(e.target.value)} />
                    </div>
                    <div className="iahc-field">
                      <label htmlFor="adv-ref">Source reference</label>
                      <input id="adv-ref" required className="iahc-input" value={advRef} onChange={(e) => setAdvRef(e.target.value)} />
                    </div>
                    <div className="iahc-field">
                      <label htmlFor="adv-from">Effective from</label>
                      <input id="adv-from" type="date" required className="iahc-input" value={advFrom} onChange={(e) => setAdvFrom(e.target.value)} />
                    </div>
                    <div className="iahc-field">
                      <label htmlFor="adv-until">Effective until</label>
                      <input id="adv-until" type="date" className="iahc-input" value={advUntil} onChange={(e) => setAdvUntil(e.target.value)} />
                    </div>
                  </div>
                  <div className="iahc-grid">
                    <div className="iahc-field">
                      <label htmlFor="adv-zone">Affected zone</label>
                      <input id="adv-zone" className="iahc-input" value={advZone} onChange={(e) => setAdvZone(e.target.value)} />
                    </div>
                    <div className="iahc-field">
                      <label htmlFor="adv-url">Official HTTPS URL</label>
                      <input id="adv-url" type="url" className="iahc-input" value={advUrl} onChange={(e) => setAdvUrl(e.target.value)} />
                    </div>
                  </div>
                  <div className="iahc-field">
                    <label htmlFor="adv-summary">Summary</label>
                    <textarea id="adv-summary" required rows={3} className="iahc-textarea" value={advSummary} onChange={(e) => setAdvSummary(e.target.value)} />
                  </div>
                  <button type="submit" className="iahc-btn iahc-btn--primary">
                    Publish Advisory
                  </button>
                </form>
              </div>
            )}

            <div className="iahc-card">
              <h3>Configurable Jurisdiction Routing Rules</h3>
              <div style={{ overflowX: 'auto' }}>
                <table className="iahc-table">
                  <thead>
                    <tr>
                      <th>Rule</th>
                      <th>Jurisdiction</th>
                      <th>Category</th>
                      <th>Primary Authority</th>
                      <th>SLA</th>
                      <th>Source Ref</th>
                    </tr>
                  </thead>
                  <tbody>
                    {workspace.routingRules.map((rule) => (
                      <tr key={rule.id}>
                        <td>{rule.id}</td>
                        <td>{rule.jurisdiction}</td>
                        <td>{getCategoryLabel(rule.category, language)}</td>
                        <td>{getAuthorityMeta(rule.primaryAuthority).shortCode}</td>
                        <td>{rule.slaHours}h</td>
                        <td>{rule.sourceRef}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {canPerform(role, 'configure_rules') && (
                <form onSubmit={handleRuleSubmit} style={{ marginTop: '1rem' }}>
                  <h4>Add / Override Routing Rule</h4>
                  <div className="iahc-grid">
                    <div className="iahc-field">
                      <label htmlFor="rule-jur">Jurisdiction</label>
                      <select id="rule-jur" className="iahc-select" value={ruleJurisdiction} onChange={(e) => setRuleJurisdiction(e.target.value)}>
                        {JURISDICTIONS.map((j) => (
                          <option key={j.id} value={j.id}>
                            {j.id}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="iahc-field">
                      <label htmlFor="rule-cat">Category</label>
                      <select id="rule-cat" className="iahc-select" value={ruleCategory} onChange={(e) => setRuleCategory(e.target.value)}>
                        {INCIDENT_CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {getCategoryLabel(c.id, language)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="iahc-field">
                      <label htmlFor="rule-auth">Primary authority</label>
                      <select id="rule-auth" className="iahc-select" value={ruleAuthority} onChange={(e) => setRuleAuthority(e.target.value)}>
                        {AUTHORITY_CATEGORIES.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.shortCode} — {a.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="iahc-field">
                      <label htmlFor="rule-sla">SLA Hours</label>
                      <input id="rule-sla" type="number" min={1} max={720} className="iahc-input" value={ruleSlaHours} onChange={(e) => setRuleSlaHours(Number(e.target.value))} />
                    </div>
                  </div>
                  <div className="iahc-grid">
                    <div className="iahc-field">
                      <label htmlFor="rule-ref">Source reference</label>
                      <input id="rule-ref" className="iahc-input" value={ruleSourceRef} onChange={(e) => setRuleSourceRef(e.target.value)} />
                    </div>
                    <div className="iahc-field">
                      <label htmlFor="rule-url">Official HTTPS URL</label>
                      <input id="rule-url" type="url" className="iahc-input" value={ruleSourceUrl} onChange={(e) => setRuleSourceUrl(e.target.value)} />
                    </div>
                  </div>
                  <button type="submit" className="iahc-btn">
                    Save Routing Rule
                  </button>
                </form>
              )}
            </div>
          </section>
        )}

        {activeTab === 'trends' && (
          <section id="iahc-panel-trends" role="tabpanel" aria-labelledby="iahc-tab-trends">
            <div className="iahc-card iahc-banner--rbac">
              <strong>Privacy-Preserving Aggregate Summary</strong>
              <p className="iahc-muted" style={{ margin: '0.25rem 0 0' }}>
                {copy.privacy.suppressionNote} No reporter identities, emails, phone numbers, or sensitive evidence payloads appear in this dashboard.
              </p>
            </div>

            <div className="iahc-stats">
              <div className="iahc-stat">
                <span className="iahc-stat-value">{summary.totals.approvedReports}</span>
                <span className="iahc-stat-label">Approved public reports</span>
              </div>
              <div className="iahc-stat">
                <span className="iahc-stat-value">{summary.totals.pendingModerationCount}</span>
                <span className="iahc-stat-label">Pending moderation</span>
              </div>
              <div className="iahc-stat">
                <span className="iahc-stat-value">{summary.totals.unacknowledgedOverdue}</span>
                <span className="iahc-stat-label">Overdue unacknowledged</span>
              </div>
              <div className="iahc-stat">
                <span className="iahc-stat-value">{summary.totals.escalatedCount}</span>
                <span className="iahc-stat-label">Escalated</span>
              </div>
              <div className="iahc-stat">
                <span className="iahc-stat-value">{summary.totals.duplicateLinkedCount}</span>
                <span className="iahc-stat-label">Linked duplicates</span>
              </div>
              <div className="iahc-stat">
                <span className="iahc-stat-value">{summary.totals.activeAdvisories}</span>
                <span className="iahc-stat-label">Active advisories</span>
              </div>
            </div>

            <div className="iahc-grid">
              <SuppressionBarList
                title="By Incident Category"
                items={summary.byCategory}
                labelFor={(id) => getCategoryLabel(id, language)}
                maxCount={maxBucket}
              />
              <SuppressionBarList
                title="By Authority Category"
                items={summary.byAuthority}
                labelFor={(id) => getAuthorityMeta(id).name}
                maxCount={maxBucket}
              />
              <SuppressionBarList title="By Zone" items={summary.byZone} maxCount={maxBucket} />
              <SuppressionBarList title="By Escalation Status" items={summary.byEscalation} maxCount={maxBucket} />
            </div>

            <div className="iahc-card">
              <h3>{copy.privacy.title}</h3>
              <div style={{ overflowX: 'auto' }}>
                <table className="iahc-table">
                  <thead>
                    <tr>
                      <th>Classification</th>
                      <th>Examples</th>
                      <th>Retention</th>
                      <th>Public visibility</th>
                    </tr>
                  </thead>
                  <tbody>
                    {EVIDENCE_RETENTION_GUIDANCE.map((row) => (
                      <tr key={row.sensitivity}>
                        <td>{row.label}</td>
                        <td>{row.examples}</td>
                        <td>{row.retentionDays} days</td>
                        <td>{row.publicVisibility}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="iahc-btn-row" style={{ marginTop: '0.9rem' }}>
                <button type="button" className="iahc-btn" onClick={handleExportCsv}>
                  Export minimized aggregate CSV
                </button>
                <button type="button" className="iahc-btn iahc-btn--danger" onClick={handleResetLocal}>
                  {copy.privacy.clearLocal}
                </button>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
