import { useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { EmptyState, ErrorState } from '../../components/common/AsyncStatePanel.jsx';
import {
  EMERGENCY_HELPLINES,
  JURISDICTION_PROFILES,
  LOCATION_NEXUS_OPTIONS,
  NAVIGATOR_META,
  SUPPORT_DOMAINS,
  URGENCY_LEVELS,
  USER_ROLES,
  WORKFLOW_STAGES,
} from './catalog.js';
import {
  appendRevisionEntry,
  buildReadinessChecklist,
  buildRedactedExportObject,
  buildRedactedTextExport,
  createAmbiguityFlag,
  evaluateConfidentialityOverview,
  routeSupportPathways,
  transitionAmbiguityStatus,
} from './engine.js';
import {
  AmbiguityReviewPanel,
  ConfidentialityMatrixPanel,
  CorrectionReportPanel,
  JurisdictionSummaryCard,
  ProvenanceBox,
  RolesAndAuthorityPanel,
  SourcesPanel,
  StatusBadge,
  VersionHistoryPanel,
} from './NavigatorPanels.jsx';
import {
  createDefaultPersistedState,
  loadSavedState,
  purgeSavedState,
  saveStateWithConsent,
} from './storage.js';
import { UI_COPY } from './translations.js';
import './workspace.css';

function triggerDownload(filename, content, mimeType) {
  try {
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
  } catch {
    return false;
  }
}

export default function WomenSupportJurisdictionNavigator() {
  const initialLoad = useMemo(() => loadSavedState(), []);
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('navigator');
  const [activeRoleId, setActiveRoleId] = useState('citizen_seeker');
  const [jurisdictionId, setJurisdictionId] = useState(initialLoad.state.jurisdictionId);
  const [domain, setDomain] = useState(initialLoad.state.domain);
  const [locationNexus, setLocationNexus] = useState(initialLoad.state.locationNexus);
  const [urgency, setUrgency] = useState(initialLoad.state.urgency);
  const [checklistStatus, setChecklistStatus] = useState(initialLoad.state.checklistStatus);
  const [ambiguities, setAmbiguities] = useState(initialLoad.state.ambiguities);
  const [localRevisions, setLocalRevisions] = useState(initialLoad.state.localRevisions);
  const [consentGiven, setConsentGiven] = useState(initialLoad.state.consentGiven);
  const [storageFeedback, setStorageFeedback] = useState(
    initialLoad.ok ? null : { type: 'error', text: initialLoad.error },
  );
  const [downloadPreview, setDownloadPreview] = useState('');

  const tabRefs = useRef([]);
  const copy = UI_COPY[lang] || UI_COPY.en;

  const routed = useMemo(
    () =>
      routeSupportPathways({
        jurisdictionId,
        domain,
        locationNexus,
        urgency,
        referenceDate: NAVIGATOR_META.referenceDate,
      }),
    [jurisdictionId, domain, locationNexus, urgency],
  );

  const confidentialityOverview = useMemo(
    () =>
      evaluateConfidentialityOverview({
        domain,
        jurisdictionId,
        referenceDate: NAVIGATOR_META.referenceDate,
      }),
    [domain, jurisdictionId],
  );

  const readiness = useMemo(
    () => buildReadinessChecklist(domain, checklistStatus),
    [domain, checklistStatus],
  );

  const recordRevision = (actionType, summary, changedFields = []) => {
    setLocalRevisions((prev) =>
      appendRevisionEntry(prev, {
        actorRoleId: activeRoleId,
        actionType,
        summary,
        changedFields,
        nowIso: NAVIGATOR_META.referenceDate,
      }),
    );
  };

  const handleJurisdictionChange = (nextId) => {
    setJurisdictionId(nextId);
    recordRevision('jurisdiction_changed', `Changed jurisdiction view to "${nextId}".`, ['jurisdictionId']);
  };

  const handleChecklistChange = (itemId, nextStatus) => {
    setChecklistStatus((prev) => ({ ...prev, [itemId]: nextStatus }));
    recordRevision('checklist_updated', `Updated readiness item "${itemId}" to "${nextStatus}".`, ['checklistStatus']);
  };

  const handleAddAmbiguity = (input) => {
    const res = createAmbiguityFlag(input, activeRoleId, NAVIGATOR_META.referenceDate);
    if (res.ok) {
      setAmbiguities((prev) => [res.entry, ...prev]);
      recordRevision('ambiguity_flagged', `Flagged ${res.entry.severity} ambiguity (${res.entry.category}).`, ['ambiguities']);
    }
    return res;
  };

  const handleTransitionAmbiguity = ({ entry, nextStatus, reviewerNote }) => {
    const res = transitionAmbiguityStatus({
      entry,
      nextStatus,
      reviewerNote,
      actorRoleId: activeRoleId,
      nowIso: NAVIGATOR_META.referenceDate,
    });
    if (res.ok) {
      setAmbiguities((prev) => prev.map((item) => (item.id === res.entry.id ? res.entry : item)));
      recordRevision(
        'ambiguity_triaged',
        `Reviewer advisory triage moved ${res.entry.id} to "${nextStatus}" (official effect: none).`,
        ['ambiguities'],
      );
    }
    return res;
  };

  const handleSaveLocally = () => {
    const res = saveStateWithConsent({
      consentGiven,
      privacyMode: consentGiven ? 'consent_saved' : 'session_only',
      jurisdictionId,
      domain,
      locationNexus,
      urgency,
      checklistStatus,
      ambiguities,
      localRevisions,
    });
    setStorageFeedback({
      type: res.ok ? 'status' : 'error',
      text: res.message,
    });
  };

  const handleQuickClear = () => {
    const res = purgeSavedState();
    const defaults = createDefaultPersistedState();
    setJurisdictionId(defaults.jurisdictionId);
    setDomain(defaults.domain);
    setLocationNexus(defaults.locationNexus);
    setUrgency(defaults.urgency);
    setChecklistStatus({});
    setAmbiguities([]);
    setLocalRevisions([]);
    setConsentGiven(false);
    setDownloadPreview('');
    setActiveTab('navigator');
    setStorageFeedback({
      type: 'status',
      text: `${res.message} Session reset to defaults.`,
    });
  };

  const handleExportText = () => {
    const text = buildRedactedTextExport({
      jurisdictionId,
      domain,
      locationNexus,
      urgency,
      checklistStatus,
      ambiguities,
    });
    setDownloadPreview(text);
    const downloaded = triggerDownload(
      'women-support-jurisdiction-guide-redacted.txt',
      text,
      'text/plain;charset=utf-8',
    );
    setStorageFeedback({
      type: 'status',
      text: downloaded
        ? 'Redacted .txt guide generated locally (no data sent anywhere).'
        : 'Redacted .txt preview generated below (download blocked in this environment).',
    });
  };

  const handleExportJson = () => {
    const payload = buildRedactedExportObject({
      jurisdictionId,
      domain,
      locationNexus,
      urgency,
      checklistStatus,
      ambiguities,
    });
    const text = JSON.stringify(payload, null, 2);
    setDownloadPreview(text);
    const downloaded = triggerDownload(
      'women-support-jurisdiction-guide-redacted.json',
      text,
      'application/json;charset=utf-8',
    );
    setStorageFeedback({
      type: 'status',
      text: downloaded
        ? 'Redacted .json guide generated locally (no data sent anywhere).'
        : 'Redacted .json preview generated below (download blocked in this environment).',
    });
  };

  const handleTabKeyDown = (event, idx) => {
    const total = copy.tabs.length;
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % total;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + total) % total;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = total - 1;
    if (nextIdx !== null) {
      event.preventDefault();
      setActiveTab(copy.tabs[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <main className="wsn-page" id="main-content">
      <div className="wsn-emergency-strip wsn-no-print" role="region" aria-label="Emergency helplines and safe exit">
        <div className="wsn-emergency-links">
          {EMERGENCY_HELPLINES.slice(0, 5).map((h) => (
            <a key={h.id} href={h.telHref} className="wsn-helpline-chip" title={h.note}>
              <span>{h.number}</span>
              <span>{h.id === 'erss-112' ? 'Emergency' : h.id === 'women-181' ? 'Women/OSC' : h.id === 'childline-1098' ? 'Childline' : h.id === 'cyber-1930' ? 'Cybercrime' : 'NALSA'}</span>
            </a>
          ))}
        </div>
        <button type="button" className="wsn-btn-danger" onClick={handleQuickClear}>
          {copy.quickClearLabel}
        </button>
      </div>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={`[INFO ONLY] · v${NAVIGATOR_META.schemaVersion} · ${NAVIGATOR_META.issueRef}`}
        badgeType="accent"
        title={copy.title}
        subtitle={copy.subtitle}
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Women Support Navigator' },
        ]}
      />

      <section className="wsn-info-banner" role="note" aria-label="Informational guidance disclaimer">
        <p className="wsn-info-banner__title">{copy.infoBannerTitle}</p>
        <p>{copy.infoBannerBody}</p>
      </section>

      <p className="wsn-safety-note" role="status">
        <strong>Privacy & Safe Device:</strong> {copy.safetyBanner}
      </p>

      <section className="wsn-toolbar wsn-no-print" aria-label="Navigator configuration controls">
        <div className="wsn-field">
          <label htmlFor="wsn-lang">{copy.languageLabel}</label>
          <select id="wsn-lang" value={lang} onChange={(e) => setLang(e.target.value)}>
            <option value="en">English</option>
            <option value="hi">हिन्दी (Hindi)</option>
          </select>
        </div>

        <div className="wsn-field">
          <label htmlFor="wsn-role">{copy.roleLabel}</label>
          <select id="wsn-role" value={activeRoleId} onChange={(e) => setActiveRoleId(e.target.value)}>
            {USER_ROLES.map((role) => (
              <option key={role.id} value={role.id}>{role.shortLabel}</option>
            ))}
          </select>
        </div>

        <div className="wsn-field">
          <label htmlFor="wsn-jurisdiction">{copy.jurisdictionLabel}</label>
          <select
            id="wsn-jurisdiction"
            value={jurisdictionId}
            onChange={(e) => handleJurisdictionChange(e.target.value)}
          >
            {JURISDICTION_PROFILES.map((j) => (
              <option key={j.id} value={j.id}>{j.name}</option>
            ))}
          </select>
        </div>

        <div className="wsn-field">
          <label htmlFor="wsn-domain">{copy.domainLabel}</label>
          <select id="wsn-domain" value={domain} onChange={(e) => setDomain(e.target.value)}>
            {SUPPORT_DOMAINS.map((d) => (
              <option key={d.id} value={d.id}>{d.label}</option>
            ))}
          </select>
        </div>

        <div className="wsn-field">
          <label htmlFor="wsn-nexus">{copy.nexusLabel}</label>
          <select id="wsn-nexus" value={locationNexus} onChange={(e) => setLocationNexus(e.target.value)}>
            {LOCATION_NEXUS_OPTIONS.map((n) => (
              <option key={n.id} value={n.id}>{n.label}</option>
            ))}
          </select>
        </div>

        <div className="wsn-field">
          <label htmlFor="wsn-urgency">{copy.urgencyLabel}</label>
          <select id="wsn-urgency" value={urgency} onChange={(e) => setUrgency(e.target.value)}>
            {URGENCY_LEVELS.map((u) => (
              <option key={u.id} value={u.id}>{u.label}</option>
            ))}
          </select>
        </div>
      </section>

      <div className="wsn-tablist" role="tablist" aria-label="Navigator sections">
        {copy.tabs.map((tab, idx) => (
          <button
            key={tab.id}
            ref={(el) => { tabRefs.current[idx] = el; }}
            id={`wsn-tab-${tab.id}`}
            type="button"
            role="tab"
            className="wsn-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`wsn-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'navigator' && (
        <div id="wsn-panel-navigator" role="tabpanel" aria-labelledby="wsn-tab-navigator">
          {routed.emergencyBannerRequired && (
            <ErrorState
              compact
              title="Immediate / Urgent Safety Notice"
              message="If anyone is in immediate danger, leave this site if unsafe and call 112 (Emergency Response) or 181 (Women Helpline / One Stop Centre) right away."
            />
          )}

          <JurisdictionSummaryCard
            context={routed.jurisdictionContext}
            referenceDate={NAVIGATOR_META.referenceDate}
          />

          <section className="wsn-card" aria-labelledby="wsn-stages-heading">
            <h2 id="wsn-stages-heading">7-Stage Governed Workflow Overview</h2>
            <ol className="wsn-stage-list">
              {WORKFLOW_STAGES.map((stage) => (
                <li key={stage.id} className="wsn-stage-item">
                  <strong>{stage.shortTitle}: {stage.title}</strong>
                  <p style={{ margin: '0.25rem 0' }}>{stage.description}</p>
                  <small>Owner role: {stage.ownerRoleId} · Output: {stage.outputArtifact}</small>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="wsn-pathways-heading">
            <h2 id="wsn-pathways-heading">
              Routed External Support Pathways ({routed.pathways.length})
            </h2>
            <p className="wsn-safety-note" style={{ marginTop: 0 }}>
              <strong>Location Nexus Guidance:</strong> {routed.nexusOption.guidanceNote}
            </p>
            {routed.pathways.length === 0 ? (
              <EmptyState
                compact
                title="No pathways matched this exact combination"
                message="Try setting Support Domain to All or Location Nexus to Unsure / Jurisdiction Unclear."
                actionLabel="Broaden search"
                onAction={() => { setDomain('all'); setLocationNexus('unsure_location'); }}
              />
            ) : (
              <div className="wsn-grid">
                {routed.pathways.map((pathway) => (
                  <article
                    key={pathway.id}
                    className={`wsn-card${pathway.hasSourceUncertainty ? ' wsn-card--warning' : ''}`}
                  >
                    <div className="wsn-badge-row">
                      <StatusBadge status="info" label={pathway.confidentialityLevel.badge} />
                      <StatusBadge status="neutral" label={pathway.tier} />
                      {pathway.hasSourceUncertainty && (
                        <StatusBadge status="outdated" label="[VERIFY LOCALLY]" />
                      )}
                    </div>
                    <h3>{pathway.title}</h3>
                    <p><strong>Legal basis:</strong> {pathway.legalBasis}</p>
                    <p><strong>Jurisdiction rule:</strong> {pathway.jurisdictionRule}</p>
                    <p>
                      <strong>Helpline:</strong>{' '}
                      <a href={`tel:${pathway.helpline}`} className="wsn-link">{pathway.helpline}</a>
                    </p>
                    <p style={{ fontSize: '0.84rem' }}><em>{pathway.nonDecisionNote}</em></p>
                    <ProvenanceBox
                      sources={pathway.sources}
                      referenceDate={NAVIGATOR_META.referenceDate}
                    />
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === 'confidentiality' && (
        <div id="wsn-panel-confidentiality" role="tabpanel" aria-labelledby="wsn-tab-confidentiality">
          <ConfidentialityMatrixPanel
            overview={confidentialityOverview}
            referenceDate={NAVIGATOR_META.referenceDate}
          />
        </div>
      )}

      {activeTab === 'readiness' && (
        <div id="wsn-panel-readiness" role="tabpanel" aria-labelledby="wsn-tab-readiness">
          <section className="wsn-card" aria-labelledby="wsn-ready-heading">
            <h2 id="wsn-ready-heading">Non-Identifying Readiness Checklist</h2>
            <p>
              No file uploads, no identity inputs, and no case narratives are requested or accepted here.
              Use this checklist to prepare offline questions and keep originals safely off-app.
            </p>
            <div className="wsn-kpi-row">
              <div className="wsn-kpi"><div className="wsn-kpi__value">{readiness.summary.percent}%</div><div className="wsn-kpi__label">Offline Ready</div></div>
              <div className="wsn-kpi"><div className="wsn-kpi__value">{readiness.summary.completed}</div><div className="wsn-kpi__label">Ready Offline</div></div>
              <div className="wsn-kpi"><div className="wsn-kpi__value">{readiness.summary.needAuthority}</div><div className="wsn-kpi__label">Ask Authority</div></div>
              <div className="wsn-kpi"><div className="wsn-kpi__value">{readiness.summary.pending}</div><div className="wsn-kpi__label">Pending</div></div>
            </div>

            {readiness.items.map((item) => (
              <div key={item.id} className="wsn-checklist-item">
                <div className="wsn-checklist-item__info">
                  <strong>{item.title}</strong>
                  <p>[{item.category}] {item.privacyNote}</p>
                </div>
                <div className="wsn-field" style={{ minWidth: 200 }}>
                  <label htmlFor={`wsn-chk-${item.id}`}>Status</label>
                  <select
                    id={`wsn-chk-${item.id}`}
                    value={item.status}
                    onChange={(e) => handleChecklistChange(item.id, e.target.value)}
                  >
                    <option value="pending">Pending</option>
                    <option value="ready_offline">Ready offline</option>
                    <option value="ask_authority">Ask authority directly</option>
                    <option value="not_applicable">Not applicable</option>
                  </select>
                </div>
              </div>
            ))}

            <div className="wsn-btn-row">
              <button type="button" className="wsn-btn wsn-btn--primary" onClick={handleExportText}>
                {copy.exportTxtBtn}
              </button>
              <button type="button" className="wsn-btn" onClick={handleExportJson}>
                {copy.exportJsonBtn}
              </button>
            </div>
            {downloadPreview && (
              <pre className="wsn-pre" aria-label="Redacted guide preview">{downloadPreview}</pre>
            )}
          </section>
        </div>
      )}

      {activeTab === 'ambiguity' && (
        <div id="wsn-panel-ambiguity" role="tabpanel" aria-labelledby="wsn-tab-ambiguity">
          <AmbiguityReviewPanel
            activeRoleId={activeRoleId}
            jurisdictionId={jurisdictionId}
            ambiguities={ambiguities}
            onAddAmbiguity={handleAddAmbiguity}
            onTransitionAmbiguity={handleTransitionAmbiguity}
          />
        </div>
      )}

      {activeTab === 'roles' && (
        <div id="wsn-panel-roles" role="tabpanel" aria-labelledby="wsn-tab-roles">
          <RolesAndAuthorityPanel activeRoleId={activeRoleId} />
        </div>
      )}

      {activeTab === 'versions' && (
        <div id="wsn-panel-versions" role="tabpanel" aria-labelledby="wsn-tab-versions">
          <VersionHistoryPanel localRevisions={localRevisions} />
        </div>
      )}

      {activeTab === 'sources' && (
        <div id="wsn-panel-sources" role="tabpanel" aria-labelledby="wsn-tab-sources">
          <SourcesPanel referenceDate={NAVIGATOR_META.referenceDate} />
        </div>
      )}

      {activeTab === 'corrections' && (
        <div id="wsn-panel-corrections" role="tabpanel" aria-labelledby="wsn-tab-corrections">
          <CorrectionReportPanel activeRoleId={activeRoleId} jurisdictionId={jurisdictionId} />
        </div>
      )}

      <section className="wsn-card wsn-no-print" aria-labelledby="wsn-storage-heading" style={{ marginTop: '1.5rem' }}>
        <h2 id="wsn-storage-heading">Privacy & Consent-Gated Local Storage</h2>
        <p>
          Default mode is <strong>Session-Only</strong> (zero bytes written to browser storage).
          You may optionally save non-identifying selections locally on this device only.
        </p>
        <label className="wsn-checkbox-row">
          <input
            type="checkbox"
            checked={consentGiven}
            onChange={(e) => setConsentGiven(e.target.checked)}
          />
          <span>{copy.saveConsentLabel}</span>
        </label>
        <div className="wsn-btn-row">
          <button type="button" className="wsn-btn wsn-btn--primary" onClick={handleSaveLocally}>
            {copy.saveBtn}
          </button>
          <button type="button" className="wsn-btn" onClick={handleQuickClear}>
            {copy.purgeBtn}
          </button>
        </div>
        {storageFeedback && (
          <div
            role={storageFeedback.type === 'error' ? 'alert' : 'status'}
            className={`wsn-alert wsn-alert--${storageFeedback.type === 'error' ? 'error' : 'status'}`}
          >
            {storageFeedback.text}
          </div>
        )}
      </section>
    </main>
  );
}
