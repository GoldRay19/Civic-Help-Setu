import { useMemo, useRef, useState } from 'react';
import { ErrorState } from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  DEFAULT_AS_OF_DATE,
  ENGINE_CONFIG,
  ILLUSTRATIVE_COMMUNITY_EXAMPLES,
  ISSUE_CATEGORIES,
  JURISDICTION_PROFILES,
  SCHOOL_MANAGEMENT_TYPES,
  SEVERITY_LEVELS,
  WORKFLOW_STAGES,
} from './catalog.js';
import {
  ActionPacketPanel,
  AuthorityTiersPanel,
  CommunityReportsPanel,
  EvidenceChecklistPanel,
  MissingDataPanel,
  PrivacyGlossaryNotesPanel,
  RoutingWarningsPanel,
  SourcesExplorerPanel,
  StatusBadge,
} from './EnginePanels.jsx';
import { buildRedactedExportPacket, resolveAuthorityMapping } from './engine.js';
import { redactSchoolInfraText } from './privacy.js';
import {
  createEmptyState,
  loadPersistedState,
  purgePersistedState,
  savePersistedState,
} from './storage.js';
import { getTranslations } from './translations.js';
import './workspace.css';

const TAB_ORDER = ['workflow', 'sources', 'community', 'safety'];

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

export default function PublicSchoolInfraGrievanceEngine({ asOfDate = DEFAULT_AS_OF_DATE }) {
  const initial = useMemo(() => loadPersistedState(), []);
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('workflow');
  const [draft, setDraft] = useState(initial.draft);
  const [checklistDoneIds, setChecklistDoneIds] = useState(initial.checklistDoneIds);
  const [communityReports, setCommunityReports] = useState(initial.communityReports);
  const [correctionNotes, setCorrectionNotes] = useState(initial.correctionNotes);
  const [consentToPersist, setConsentToPersist] = useState(initial.consentToPersist);
  const [announcement, setAnnouncement] = useState('');
  const [simulatedError, setSimulatedError] = useState(false);

  const tabRefs = useRef([]);
  const copy = getTranslations(lang);

  const mapping = useMemo(
    () => resolveAuthorityMapping(draft, { asOfDate, checklistDoneIds }),
    [draft, asOfDate, checklistDoneIds],
  );

  const packet = useMemo(
    () => buildRedactedExportPacket(draft, mapping, { lang }),
    [draft, mapping, lang],
  );

  const persistIfConsented = (next) => {
    if (next.consentToPersist) {
      savePersistedState(next);
    }
  };

  const updateDraftField = (field, value) => {
    setDraft((prev) => {
      const updated = { ...prev, [field]: value };
      persistIfConsented({
        consentToPersist,
        draft: updated,
        checklistDoneIds,
        communityReports,
        correctionNotes,
      });
      return updated;
    });
  };

  const handleToggleChecklist = (key) => {
    setChecklistDoneIds((prev) => {
      const nextIds = prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key];
      persistIfConsented({
        consentToPersist,
        draft,
        checklistDoneIds: nextIds,
        communityReports,
        correctionNotes,
      });
      return nextIds;
    });
  };

  const handleConsentToggle = (checked) => {
    setConsentToPersist(checked);
    if (checked) {
      savePersistedState({
        consentToPersist: true,
        draft,
        checklistDoneIds,
        communityReports,
        correctionNotes,
      });
      setAnnouncement('Opt-in local device persistence enabled. All text fields are redacted before saving.');
    } else {
      purgePersistedState();
      setAnnouncement('Consent withdrawn. Local browser storage for this tool has been cleared.');
    }
  };

  const handleResetDraft = () => {
    const empty = createEmptyState();
    setDraft(empty.draft);
    setChecklistDoneIds([]);
    persistIfConsented({
      consentToPersist,
      draft: empty.draft,
      checklistDoneIds: [],
      communityReports,
      correctionNotes,
    });
    setAnnouncement('Draft inputs and checklist reset.');
  };

  const handlePurgeLocal = () => {
    purgePersistedState();
    const empty = createEmptyState();
    setConsentToPersist(false);
    setDraft(empty.draft);
    setChecklistDoneIds([]);
    setCommunityReports([]);
    setCorrectionNotes([]);
    setAnnouncement('All local data and unverified notes saved by this tool have been wiped.');
  };

  const handleAddCommunityReport = (reportInput) => {
    const newEntry = {
      id: `COMM-LOCAL-${communityReports.length + 1}`,
      recordKind: 'community_report',
      verificationState: 'unverified_community_report',
      isOfficial: false,
      jurisdictionId: reportInput.jurisdictionId,
      issueCategoryId: reportInput.issueCategoryId,
      schoolTypeId: reportInput.schoolTypeId,
      observedOn: reportInput.observedOn,
      zoneLabel: redactSchoolInfraText(reportInput.zoneLabel, { max: 120, multiline: false }),
      summary: redactSchoolInfraText(reportInput.summary, { max: 600, multiline: true }),
      createdAt: new Date().toISOString(),
      isDemoExample: false,
    };
    const nextReports = [newEntry, ...communityReports];
    setCommunityReports(nextReports);
    persistIfConsented({
      consentToPersist,
      draft,
      checklistDoneIds,
      communityReports: nextReports,
      correctionNotes,
    });
    setAnnouncement('Unverified community note saved separately. Official authority routing was not changed.');
  };

  const handleClearUserCommunityReports = () => {
    setCommunityReports([]);
    persistIfConsented({
      consentToPersist,
      draft,
      checklistDoneIds,
      communityReports: [],
      correctionNotes,
    });
    setAnnouncement('User-added unverified community reports cleared.');
  };

  const handleSaveCorrectionNote = (noteInput) => {
    const entry = {
      id: `CORR-${correctionNotes.length + 1}`,
      issueType: noteInput.issueType,
      detail: redactSchoolInfraText(noteInput.detail, { max: 500, multiline: true }),
      suggestedOfficialUrl: noteInput.suggestedOfficialUrl || '',
      savedAt: new Date().toISOString(),
      sentStatus: 'unsent_local_note',
    };
    const nextNotes = [entry, ...correctionNotes];
    setCorrectionNotes(nextNotes);
    persistIfConsented({
      consentToPersist,
      draft,
      checklistDoneIds,
      communityReports,
      correctionNotes: nextNotes,
    });
    setAnnouncement('Unsent source-audit note saved locally.');
  };

  const handleCopyPacket = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(packet.text);
        setAnnouncement('Redacted packet copied to clipboard.');
      } else {
        setAnnouncement('Clipboard unavailable; use the download buttons instead.');
      }
    } catch {
      setAnnouncement('Unable to copy automatically; use the download buttons instead.');
    }
  };

  const handleTabKeyDown = (event, idx) => {
    let targetIdx = null;
    if (event.key === 'ArrowRight') targetIdx = (idx + 1) % TAB_ORDER.length;
    if (event.key === 'ArrowLeft') targetIdx = (idx - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    if (event.key === 'Home') targetIdx = 0;
    if (event.key === 'End') targetIdx = TAB_ORDER.length - 1;
    if (targetIdx !== null) {
      event.preventDefault();
      setActiveTab(TAB_ORDER[targetIdx]);
      tabRefs.current[targetIdx]?.focus();
    }
  };

  return (
    <main className="psig-shell" lang={lang}>
      <StandardPageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        subtitle={copy.subtitle}
        badgeText={copy.badgeText}
        badgeType="neutral"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'School Infrastructure Grievance Engine' },
        ]}
      >
        <div className="psig-toolbar psig-no-print">
          <div className="psig-field psig-field--inline">
            <label htmlFor="psig-lang">{copy.labels.language}:</label>
            <select
              id="psig-lang"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              style={{ width: 'auto', minHeight: 44 }}
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </select>
          </div>
          <span className="psig-badge">Config v{ENGINE_CONFIG.configVersion}</span>
          <StatusBadge status={mapping.overallProvenance} />
        </div>
      </StandardPageHeader>

      <div className="psig-banner psig-banner--disclaimer" role="note">
        <h2>{copy.disclaimerTitle}</h2>
        <p>{ENGINE_CONFIG.disclaimerText}</p>
      </div>

      <div className="psig-banner psig-banner--emergency" role="region" aria-label={copy.emergencyTitle}>
        <h2>
          <StatusBadge status="emergency" /> {copy.emergencyTitle}
        </h2>
        <p>{copy.emergencyBody}</p>
      </div>

      <div className="psig-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <ol className="psig-stage-strip" aria-label="Workflow stages">
        {WORKFLOW_STAGES.map((stage) => (
          <li key={stage.id} className="psig-stage-item">
            <strong>{stage.title}</strong>
            <span>{stage.description}</span>
          </li>
        ))}
      </ol>

      <div className="psig-tablist" role="tablist" aria-label="School infrastructure engine sections">
        {TAB_ORDER.map((tabId, idx) => (
          <button
            key={tabId}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            id={`psig-tab-${tabId}`}
            type="button"
            role="tab"
            className="psig-tab"
            aria-selected={activeTab === tabId}
            aria-controls={`psig-panel-${tabId}`}
            tabIndex={activeTab === tabId ? 0 : -1}
            onClick={() => setActiveTab(tabId)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {copy.tabs[tabId]}
          </button>
        ))}
      </div>

      {simulatedError ? (
        <ErrorState
          title="Unable to refresh source catalog"
          message="Simulated recovery state: official local catalog remains intact below once retried."
          errorCode="DEMO-RETRY"
          onRetry={() => setSimulatedError(false)}
          retryLabel="Recover Engine View"
        />
      ) : (
        <>
          <div
            id="psig-panel-workflow"
            role="tabpanel"
            aria-labelledby="psig-tab-workflow"
            hidden={activeTab !== 'workflow'}
          >
            <section className="psig-panel" aria-labelledby="psig-intake-heading">
              <div className="psig-section-head">
                <h2 id="psig-intake-heading">Configure Case & Jurisdiction Context</h2>
                <button
                  type="button"
                  className="psig-btn psig-no-print"
                  onClick={handleResetDraft}
                >
                  {copy.buttons.resetDraft}
                </button>
              </div>

              <div className="psig-controls-grid">
                <div className="psig-field">
                  <label htmlFor="psig-jurisdiction">{copy.labels.jurisdiction}</label>
                  <select
                    id="psig-jurisdiction"
                    value={draft.jurisdictionId}
                    onChange={(e) => updateDraftField('jurisdictionId', e.target.value)}
                    aria-invalid={Boolean(mapping.validation.errors.jurisdictionId)}
                  >
                    {JURISDICTION_PROFILES.map((j) => (
                      <option key={j.id} value={j.id}>{j.label}</option>
                    ))}
                  </select>
                  {mapping.validation.errors.jurisdictionId && (
                    <p className="psig-error">{mapping.validation.errors.jurisdictionId}</p>
                  )}
                </div>

                <div className="psig-field">
                  <label htmlFor="psig-school-type">{copy.labels.schoolType}</label>
                  <select
                    id="psig-school-type"
                    value={draft.schoolTypeId}
                    onChange={(e) => updateDraftField('schoolTypeId', e.target.value)}
                  >
                    {SCHOOL_MANAGEMENT_TYPES.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                  <p className="psig-help">{mapping.schoolType.scopeNote}</p>
                </div>

                <div className="psig-field">
                  <label htmlFor="psig-issue">{copy.labels.issueCategory}</label>
                  <select
                    id="psig-issue"
                    value={draft.issueCategoryId}
                    onChange={(e) => updateDraftField('issueCategoryId', e.target.value)}
                  >
                    {ISSUE_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                  <p className="psig-help">{mapping.issue.summary}</p>
                </div>

                <div className="psig-field">
                  <label htmlFor="psig-severity">{copy.labels.severity}</label>
                  <select
                    id="psig-severity"
                    value={draft.severityId}
                    onChange={(e) => updateDraftField('severityId', e.target.value)}
                  >
                    {SEVERITY_LEVELS.map((level) => (
                      <option key={level.id} value={level.id}>{level.label}</option>
                    ))}
                  </select>
                </div>

                <div className="psig-field">
                  <label htmlFor="psig-observed">{copy.labels.observedOn}</label>
                  <input
                    id="psig-observed"
                    type="date"
                    value={draft.observedOn}
                    onChange={(e) => updateDraftField('observedOn', e.target.value)}
                    aria-invalid={Boolean(mapping.validation.errors.observedOn)}
                    aria-describedby={mapping.validation.errors.observedOn ? 'psig-observed-err' : undefined}
                  />
                  {mapping.validation.errors.observedOn && (
                    <p id="psig-observed-err" className="psig-error">{mapping.validation.errors.observedOn}</p>
                  )}
                </div>

                <div className="psig-field">
                  <label htmlFor="psig-ref">{copy.labels.referenceCode}</label>
                  <input
                    id="psig-ref"
                    type="text"
                    value={draft.referenceCode}
                    onChange={(e) => updateDraftField('referenceCode', e.target.value)}
                    placeholder="Auto-masked to last 4 chars in export"
                    aria-invalid={Boolean(mapping.validation.errors.referenceCode)}
                  />
                  {mapping.validation.errors.referenceCode && (
                    <p className="psig-error">{mapping.validation.errors.referenceCode}</p>
                  )}
                </div>

                <div className="psig-field psig-field--full">
                  <label htmlFor="psig-zone">{copy.labels.zoneLabel}</label>
                  <input
                    id="psig-zone"
                    type="text"
                    value={draft.zoneLabel}
                    onChange={(e) => updateDraftField('zoneLabel', e.target.value)}
                    placeholder="e.g. East wing corridor, ground floor water point"
                    aria-invalid={Boolean(mapping.validation.errors.zoneLabel)}
                  />
                  {mapping.validation.errors.zoneLabel && (
                    <p className="psig-error">{mapping.validation.errors.zoneLabel}</p>
                  )}
                </div>

                <div className="psig-field psig-field--full">
                  <label htmlFor="psig-summary">{copy.labels.summary}</label>
                  <textarea
                    id="psig-summary"
                    value={draft.summary}
                    onChange={(e) => updateDraftField('summary', e.target.value)}
                    placeholder="Describe factual infrastructure condition only. Student names, IDs, phones, emails, and accounts are redacted automatically."
                    aria-invalid={Boolean(mapping.validation.errors.summary)}
                  />
                  {mapping.validation.errors.summary && (
                    <p className="psig-error">{mapping.validation.errors.summary}</p>
                  )}
                </div>

                <div className="psig-field psig-field--full psig-field--inline">
                  <input
                    id="psig-consent"
                    type="checkbox"
                    checked={consentToPersist}
                    onChange={(e) => handleConsentToggle(e.target.checked)}
                  />
                  <label htmlFor="psig-consent" style={{ fontWeight: 500 }}>
                    {copy.labels.consentSave}
                  </label>
                </div>
              </div>

              {!mapping.validation.valid && (
                <div className="psig-banner psig-banner--emergency" role="alert">
                  <h3>Please fix the highlighted input issues</h3>
                  <ul>
                    {mapping.validation.errorList.map((err) => (
                      <li key={err}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            <RoutingWarningsPanel warnings={mapping.warnings} conflicts={mapping.conflicts} />
            <AuthorityTiersPanel mapping={mapping} />
            <MissingDataPanel items={mapping.missingDataItems} />
            <EvidenceChecklistPanel
              checklist={mapping.checklist}
              readiness={mapping.readiness}
              onToggleItem={handleToggleChecklist}
            />
            <ActionPacketPanel
              packet={packet}
              buttons={copy.buttons}
              onDownloadTxt={() => triggerDownload('school-infra-grievance-packet.txt', packet.text, 'text/plain;charset=utf-8')}
              onDownloadJson={() => triggerDownload('school-infra-grievance-packet.json', packet.json, 'application/json;charset=utf-8')}
              onCopy={handleCopyPacket}
            />
          </div>

          <div
            id="psig-panel-sources"
            role="tabpanel"
            aria-labelledby="psig-tab-sources"
            hidden={activeTab !== 'sources'}
          >
            <SourcesExplorerPanel
              evaluatedSources={mapping.evaluatedSources}
              counts={mapping.sourceHealth}
              asOfDate={mapping.asOfDate}
            />
            <div className="psig-btn-row psig-no-print">
              <button type="button" className="psig-btn" onClick={() => setSimulatedError(true)}>
                {copy.buttons.simulateError}
              </button>
            </div>
          </div>

          <div
            id="psig-panel-community"
            role="tabpanel"
            aria-labelledby="psig-tab-community"
            hidden={activeTab !== 'community'}
          >
            <CommunityReportsPanel
              illustrativeExamples={ILLUSTRATIVE_COMMUNITY_EXAMPLES}
              userReports={communityReports}
              asOfDate={asOfDate}
              copy={copy}
              onAddReport={handleAddCommunityReport}
              onClearUserReports={handleClearUserCommunityReports}
            />
          </div>

          <div
            id="psig-panel-safety"
            role="tabpanel"
            aria-labelledby="psig-tab-safety"
            hidden={activeTab !== 'safety'}
          >
            <PrivacyGlossaryNotesPanel
              correctionNotes={correctionNotes}
              copy={copy}
              onSaveCorrectionNote={handleSaveCorrectionNote}
              onPurgeLocal={handlePurgeLocal}
              consentToPersist={consentToPersist}
            />
          </div>
        </>
      )}
    </main>
  );
}
