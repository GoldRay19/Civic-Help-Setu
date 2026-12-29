/**
 * @file PublicGrievanceRedressalMapping.jsx
 * @description Rules-based, jurisdiction-aware civic complaint navigator,
 * escalation planner, evidence/follow-up log, official source freshness
 * registry, and local administrator versioned mapping workspace (#7307).
 *
 * Independent informational platform — never submits complaints, never implies
 * government affiliation, and never invents fees, deadlines, or live status.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { AdminMaintenancePanel } from './AdminMaintenancePanel.jsx';
import {
  COMPLAINT_CATEGORIES,
  ENGINE_META,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './catalog.js';
import {
  applyAdminRuleUpdate,
  classifyComplaintText,
  resolveGrievanceRoute,
  rollbackToVersion,
} from './engine.js';
import {
  ChecklistAndFollowUpPanel,
  GlossaryPanel,
  RouteResultPanel,
  SourcesRegistryPanel,
} from './NavigatorPanels.jsx';
import { detectSensitiveData, redactCivicText } from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  isValidIsoDate,
  LOCALITY_TYPES,
  PRIOR_FILING_STATUSES,
  validateComplaintIntake,
} from './schema.js';
import {
  clearCitizenState,
  loadAdminMappingState,
  loadCitizenState,
  resetAdminMappingState,
  saveAdminMappingState,
  saveCitizenState,
} from './storage.js';
import { LOCALITY_LABELS, PRIOR_FILING_LABELS } from './translations.js';
import './workspace.css';

const TABS = [
  { id: 'navigate', label: '1. Classify & Route' },
  { id: 'result', label: '2. Escalation Plan' },
  { id: 'checklist', label: '3. Checklist & Log' },
  { id: 'sources', label: '4. Official Sources' },
  { id: 'glossary', label: '5. Glossary' },
  { id: 'admin', label: 'Admin Maintenance', admin: true },
];

export default function PublicGrievanceRedressalMapping({
  initialViewState = 'ready',
  initialTab = 'navigate',
}) {
  const initialCitizen = useMemo(() => loadCitizenState(), []);
  const initialAdmin = useMemo(() => loadAdminMappingState(), []);

  const [viewState, setViewState] = useState(initialViewState);
  const [retryCount, setRetryCount] = useState(0);
  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'navigate',
  );
  const [referenceDate, setReferenceDate] = useState(DEFAULT_REFERENCE_DATE);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  );
  const [announcement, setAnnouncement] = useState('');

  // Citizen state
  const [intake, setIntake] = useState({
    stateId: initialCitizen.stateId,
    localityType: initialCitizen.localityType,
    categoryId: initialCitizen.categoryId,
    priorFilingStatus: initialCitizen.priorFilingStatus,
    daysSinceFiled: initialCitizen.daysSinceFiled,
    isEmergency: initialCitizen.isEmergency,
    description: initialCitizen.description,
  });
  const [checkedChecklistIds, setCheckedChecklistIds] = useState(initialCitizen.checkedChecklistIds);
  const [followUpEntries, setFollowUpEntries] = useState(initialCitizen.followUpEntries);
  const [formErrors, setFormErrors] = useState({});
  const [routeSnapshot, setRouteSnapshot] = useState(null);

  // Admin versioned mapping state (local preview sandbox)
  const [activeVersion, setActiveVersion] = useState(initialAdmin.activeVersion);
  const [mappingRules, setMappingRules] = useState(initialAdmin.rules);
  const [versionHistory, setVersionHistory] = useState(initialAdmin.history);

  const tabRefs = useRef([]);
  const effectiveRefDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    saveCitizenState({
      ...intake,
      checkedChecklistIds,
      followUpEntries,
    });
  }, [intake, checkedChecklistIds, followUpEntries]);

  useEffect(() => {
    saveAdminMappingState({
      activeVersion,
      rules: mappingRules,
      history: versionHistory,
    });
  }, [activeVersion, mappingRules, versionHistory]);

  const classifierSuggestions = useMemo(
    () => classifyComplaintText(intake.description),
    [intake.description],
  );
  const sensitiveFindings = useMemo(
    () => detectSensitiveData(intake.description),
    [intake.description],
  );

  // Recompute active route whenever rules/version/referenceDate change after a route was generated
  const activeRoute = useMemo(() => {
    if (!routeSnapshot) {
      return resolveGrievanceRoute(intake, {
        rules: mappingRules,
        sources: OFFICIAL_SOURCES,
        referenceDate: effectiveRefDate,
        activeVersion,
      });
    }
    return resolveGrievanceRoute(routeSnapshot, {
      rules: mappingRules,
      sources: OFFICIAL_SOURCES,
      referenceDate: effectiveRefDate,
      activeVersion,
    });
  }, [routeSnapshot, intake, mappingRules, effectiveRefDate, activeVersion]);

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleComputeRoute = (e) => {
    e.preventDefault();
    const cleanedIntake = {
      ...intake,
      description: redactCivicText(intake.description, { max: 1000, multiline: true }),
    };
    const validation = validateComplaintIntake(cleanedIntake);
    if (!validation.valid) {
      setFormErrors(validation.errors);
      setAnnouncement('Please fix the highlighted fields before routing.');
      return;
    }
    setFormErrors({});
    setIntake(cleanedIntake);
    setRouteSnapshot(cleanedIntake);
    setActiveTab('result');
    setAnnouncement('Jurisdiction route calculated using version ' + activeVersion);
  };

  const handleToggleChecklist = (id) => {
    setCheckedChecklistIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleAddFollowUp = (entry) => {
    setFollowUpEntries((prev) => [entry, ...prev]);
    setAnnouncement('Follow-up entry saved locally.');
  };

  const handleDeleteFollowUp = (id) => {
    setFollowUpEntries((prev) => prev.filter((e) => e.id !== id));
    setAnnouncement('Follow-up entry removed.');
  };

  const handleResetCitizen = () => {
    clearCitizenState();
    setIntake({
      stateId: 'maharashtra',
      localityType: 'urban_ulb',
      categoryId: 'water_supply',
      priorFilingStatus: 'not_filed',
      daysSinceFiled: '',
      isEmergency: false,
      description: '',
    });
    setCheckedChecklistIds([]);
    setFollowUpEntries([]);
    setRouteSnapshot(null);
    setFormErrors({});
    setAnnouncement('Local workspace cleared.');
  };

  const handleApplyRuleUpdate = (ruleInput) => {
    const res = applyAdminRuleUpdate(mappingRules, versionHistory, ruleInput, {
      effectiveDate: effectiveRefDate,
    });
    if (!res.ok) return res;
    setMappingRules(res.nextRules);
    setVersionHistory(res.nextHistory);
    setActiveVersion(res.nextVersion);
    setAnnouncement(`Local mapping updated to v${res.nextVersion}.`);
    return res;
  };

  const handleRollbackVersion = (targetVersion) => {
    const res = rollbackToVersion(versionHistory, targetVersion);
    if (!res.ok) return res;
    setMappingRules(res.rules);
    setActiveVersion(res.version);
    setAnnouncement(`Rolled back local mapping to v${res.version}.`);
    return res;
  };

  const handleResetFactory = () => {
    const fresh = resetAdminMappingState();
    setActiveVersion(fresh.activeVersion);
    setMappingRules(fresh.rules);
    setVersionHistory(fresh.history);
    setAnnouncement('Factory mapping catalog restored.');
  };

  const storageWarnings = [
    ...(initialCitizen.warnings || []),
    ...(initialAdmin.warnings || []),
  ];

  if (viewState === 'loading') {
    return (
      <main className="pgrem-workspace">
        <LoadingState
          title="Loading Grievance Routing Engine"
          message="Checking versioned jurisdiction rules and official source freshness..."
        />
      </main>
    );
  }

  if (viewState === 'error') {
    return (
      <main className="pgrem-workspace">
        <ErrorState
          title="Unable to load jurisdiction mapping"
          message="A temporary issue prevented reading the local routing catalog."
          errorCode="MAP_LOAD_ERR"
          retryCount={retryCount}
          onRetry={() => {
            setRetryCount((c) => c + 1);
            setViewState('ready');
          }}
        />
      </main>
    );
  }

  return (
    <main className="pgrem-workspace">
      <StandardPageHeader
        eyebrow="Civic Grievance Navigator"
        badgeText={`Rule Engine v${activeVersion}`}
        badgeType="accent"
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Public Grievance Redressal Mapping' },
        ]}
        title="Public Grievance Redressal Escalation & Department Mapping Engine"
        subtitle="Classify civic complaints deterministically, verify department jurisdiction and escalation channels against official sources, prevent unsupported routing, and maintain versioned rules transparently."
      />

      <aside className="pgrem-disclaimer" role="note" aria-label="Independent platform disclaimer">
        <strong>Independent Informational Platform — Not Government Affiliated</strong>
        {ENGINE_META.disclaimer}
      </aside>

      <div className="pgrem-emergency-strip" role="region" aria-label="Emergency helplines">
        <span><strong>Immediate danger or safety emergency?</strong> Call official services directly:</span>
        <a href="tel:112">112 Emergency</a>
        <a href="tel:108">108 Ambulance</a>
        <a href="tel:101">101 Fire</a>
        <a href="tel:100">100 Police</a>
      </div>

      {isOffline && (
        <div className="pgrem-alert pgrem-alert--warning" role="status">
          You appear to be offline. Local routing rules and saved browser notes still work, but
          external official portal links require an internet connection.
        </div>
      )}

      {storageWarnings.length > 0 && (
        <div className="pgrem-alert pgrem-alert--warning" role="status">
          {storageWarnings.join(' ')}
        </div>
      )}

      <div className="pgrem-meta-bar">
        <span>
          Active mapping: <strong>v{activeVersion}</strong> ({mappingRules.length} rules) • No live
          portal status integration
        </span>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <span>Reference date:</span>
          <input
            type="date"
            value={referenceDate}
            onChange={(e) => setReferenceDate(e.target.value)}
            aria-label="Reference date for staleness checks"
          />
        </label>
      </div>

      <div aria-live="polite" className="sr-only" style={{ position: 'absolute', left: '-9999px' }}>
        {announcement}
      </div>

      <div className="pgrem-tablist" role="tablist" aria-label="Grievance routing sections">
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            className={`pgrem-tab${tab.admin ? ' pgrem-tab--admin' : ''}`}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        id="panel-navigate"
        role="tabpanel"
        aria-labelledby="tab-navigate"
        hidden={activeTab !== 'navigate'}
      >
        <section className="pgrem-panel">
          <h2>Classify Your Civic Complaint & Select Jurisdiction</h2>
          <p className="pgrem-hint">
            Describe the issue briefly (no personal data) to get deterministic keyword suggestions,
            or pick the category manually.
          </p>

          <form onSubmit={handleComputeRoute} noValidate>
            <div className="pgrem-field">
              <label htmlFor="intake-desc">
                Complaint summary (optional keyword assist — personal data auto-redacted)
              </label>
              <textarea
                id="intake-desc"
                value={intake.description}
                onChange={(e) => setIntake((p) => ({ ...p, description: e.target.value }))}
                placeholder="Example: Contaminated drinking water coming from ward pipeline for 3 days..."
                aria-invalid={Boolean(formErrors.description)}
              />
              {formErrors.description && (
                <p className="pgrem-error-text">{formErrors.description}</p>
              )}
              {sensitiveFindings.length > 0 && (
                <div className="pgrem-alert pgrem-alert--warning" role="status">
                  Privacy shield detected {sensitiveFindings.join(', ')} — it will be automatically
                  redacted from local storage and drafts.
                </div>
              )}
              {classifierSuggestions.length > 0 && (
                <div>
                  <p className="pgrem-hint">Rule-based suggestions (select one to apply):</p>
                  {classifierSuggestions.slice(0, 3).map((match) => (
                    <div key={match.categoryId} className="pgrem-classifier-match">
                      <div>
                        <strong>{match.label}</strong>
                        <div className="pgrem-hint">
                          Matched keywords: {match.matchedKeywords.join(', ')}
                          {!match.supported ? ' • Out of civic department scope' : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="pgrem-btn"
                        onClick={() =>
                          setIntake((p) => ({ ...p, categoryId: match.categoryId }))
                        }
                      >
                        Use category
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pgrem-grid">
              <div className="pgrem-field">
                <label htmlFor="intake-category">Complaint category *</label>
                <select
                  id="intake-category"
                  value={intake.categoryId}
                  onChange={(e) => setIntake((p) => ({ ...p, categoryId: e.target.value }))}
                  aria-invalid={Boolean(formErrors.categoryId)}
                >
                  <option value="">-- Select a category --</option>
                  {COMPLAINT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                {formErrors.categoryId && (
                  <p className="pgrem-error-text">{formErrors.categoryId}</p>
                )}
              </div>

              <div className="pgrem-field">
                <label htmlFor="intake-state">State / Union Territory *</label>
                <select
                  id="intake-state"
                  value={intake.stateId}
                  onChange={(e) => setIntake((p) => ({ ...p, stateId: e.target.value }))}
                  aria-invalid={Boolean(formErrors.stateId)}
                >
                  <option value="">-- Select state / UT --</option>
                  {STATE_PROFILES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                {formErrors.stateId && (
                  <p className="pgrem-error-text">{formErrors.stateId}</p>
                )}
              </div>

              <div className="pgrem-field">
                <label htmlFor="intake-locality">Locality / authority type *</label>
                <select
                  id="intake-locality"
                  value={intake.localityType}
                  onChange={(e) => setIntake((p) => ({ ...p, localityType: e.target.value }))}
                  aria-invalid={Boolean(formErrors.localityType)}
                >
                  {LOCALITY_TYPES.map((loc) => (
                    <option key={loc} value={loc}>
                      {LOCALITY_LABELS[loc]}
                    </option>
                  ))}
                </select>
                {formErrors.localityType && (
                  <p className="pgrem-error-text">{formErrors.localityType}</p>
                )}
              </div>

              <div className="pgrem-field">
                <label htmlFor="intake-prior">Prior filing status</label>
                <select
                  id="intake-prior"
                  value={intake.priorFilingStatus}
                  onChange={(e) => setIntake((p) => ({ ...p, priorFilingStatus: e.target.value }))}
                  aria-invalid={Boolean(formErrors.priorFilingStatus)}
                >
                  {PRIOR_FILING_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {PRIOR_FILING_LABELS[st]}
                    </option>
                  ))}
                </select>
                {formErrors.priorFilingStatus && (
                  <p className="pgrem-error-text">{formErrors.priorFilingStatus}</p>
                )}
              </div>

              <div className="pgrem-field">
                <label htmlFor="intake-days">Days since prior complaint (optional)</label>
                <input
                  id="intake-days"
                  type="number"
                  min="0"
                  max="3650"
                  value={intake.daysSinceFiled}
                  onChange={(e) => setIntake((p) => ({ ...p, daysSinceFiled: e.target.value }))}
                  placeholder="Leave blank if not filed yet"
                  aria-invalid={Boolean(formErrors.daysSinceFiled)}
                />
                {formErrors.daysSinceFiled && (
                  <p className="pgrem-error-text">{formErrors.daysSinceFiled}</p>
                )}
              </div>
            </div>

            <label className="pgrem-checkbox-row">
              <input
                type="checkbox"
                checked={intake.isEmergency}
                onChange={(e) => setIntake((p) => ({ ...p, isEmergency: e.target.checked }))}
              />
              <span>
                <strong>Immediate life/safety hazard</strong> (live wires, fire, medical emergency, or
                active crime — redirects immediately to 112/108/101/100)
              </span>
            </label>

            <div className="pgrem-btn-row">
              <button type="submit" className="pgrem-btn pgrem-btn--primary">
                Find Department & Escalation Route
              </button>
              <button type="button" className="pgrem-btn" onClick={handleResetCitizen}>
                Clear Local Draft
              </button>
            </div>
          </form>
        </section>
      </div>

      <div
        id="panel-result"
        role="tabpanel"
        aria-labelledby="tab-result"
        hidden={activeTab !== 'result'}
      >
        <RouteResultPanel
          routeResult={activeRoute}
          intake={routeSnapshot || intake}
          onJumpToChecklist={() => setActiveTab('checklist')}
        />
      </div>

      <div
        id="panel-checklist"
        role="tabpanel"
        aria-labelledby="tab-checklist"
        hidden={activeTab !== 'checklist'}
      >
        <ChecklistAndFollowUpPanel
          routeResult={activeRoute}
          checkedChecklistIds={checkedChecklistIds}
          onToggleChecklist={handleToggleChecklist}
          followUpEntries={followUpEntries}
          onAddFollowUp={handleAddFollowUp}
          onDeleteFollowUp={handleDeleteFollowUp}
          referenceDate={effectiveRefDate}
        />
      </div>

      <div
        id="panel-sources"
        role="tabpanel"
        aria-labelledby="tab-sources"
        hidden={activeTab !== 'sources'}
      >
        <SourcesRegistryPanel
          sources={OFFICIAL_SOURCES}
          rules={mappingRules}
          referenceDate={effectiveRefDate}
          activeVersion={activeVersion}
        />
      </div>

      <div
        id="panel-glossary"
        role="tabpanel"
        aria-labelledby="tab-glossary"
        hidden={activeTab !== 'glossary'}
      >
        <GlossaryPanel />
      </div>

      <div
        id="panel-admin"
        role="tabpanel"
        aria-labelledby="tab-admin"
        hidden={activeTab !== 'admin'}
      >
        <AdminMaintenancePanel
          activeVersion={activeVersion}
          rules={mappingRules}
          history={versionHistory}
          referenceDate={effectiveRefDate}
          onApplyRuleUpdate={handleApplyRuleUpdate}
          onRollbackVersion={handleRollbackVersion}
          onResetFactory={handleResetFactory}
        />
      </div>
    </main>
  );
}
