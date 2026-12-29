import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EMERGENCY_CONTACTS,
  HUB_LAST_REVIEWED_AT,
  HUB_RULE_VERSION,
  LEGAL_AID_HELPLINE,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  DEFAULT_INTAKE,
  buildCorrectionReportPreview,
  buildDocumentChecklist,
  buildEscalationOptions,
  buildProcessStages,
  enrichSources,
  filterSources,
  resolveJurisdictionPlan,
} from './engine.js';
import {
  AuthoritiesPanel,
  CorrectionPanel,
  DocumentsPanel,
  IntakePanel,
  ProcessPanel,
  SourcesAndEscalationPanel,
} from './HubPanels.jsx';
import { validateIntakeInput } from './schema.js';
import { clearDraft, loadDraft, saveDraft } from './storage.js';
import { getHubText } from './translations.js';
import './workspace.css';

const STEPS = Object.freeze([
  { id: 'intake', labelKey: 'stepIntake' },
  { id: 'authorities', labelKey: 'stepAuthorities' },
  { id: 'documents', labelKey: 'stepDocuments' },
  { id: 'process', labelKey: 'stepProcess' },
  { id: 'sources', labelKey: 'stepSources' },
  { id: 'correction', labelKey: 'stepCorrection' },
]);

const DEFAULT_FILTERS = Object.freeze({
  tier: 'all',
  freshness: 'all',
  scenario: 'normal',
  query: '',
});

const DEFAULT_CORRECTION = Object.freeze({
  issueType: 'outdated_rule',
  tier: 'district',
  geography: '',
  officialUrl: '',
  summary: '',
});

const defaultLoadSources = async () => OFFICIAL_SOURCES;

export default function PublicEventPermissionTrafficDiversionHub({
  loadSources = defaultLoadSources,
  initialOffline,
  nowMs,
}) {
  const [activeStep, setActiveStep] = useState(0);
  const [intake, setIntake] = useState(DEFAULT_INTAKE);
  const [checkedIds, setCheckedIds] = useState([]);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [storageMessage, setStorageMessage] = useState('');

  const [sourceState, setSourceState] = useState({
    status: 'ready',
    data: OFFICIAL_SOURCES,
  });

  const [isOffline, setIsOffline] = useState(() => {
    if (typeof initialOffline === 'boolean') return initialOffline;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const [corrForm, setCorrForm] = useState(DEFAULT_CORRECTION);
  const [corrErrors, setCorrErrors] = useState({});
  const [corrPreview, setCorrPreview] = useState('');
  const [corrFindings, setCorrFindings] = useState([]);
  const [copiedMsg, setCopiedMsg] = useState('');

  const tabRefs = useRef([]);
  const isCustomLoader = loadSources !== defaultLoadSources;

  useEffect(() => {
    if (!isCustomLoader) return undefined;
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) setSourceState({ status: 'loading', data: [] });
        return loadSources();
      })
      .then((rows) => {
        if (cancelled) return;
        if (!Array.isArray(rows)) {
          setSourceState({ status: 'error', data: [] });
        } else {
          setSourceState({ status: 'ready', data: rows });
        }
      })
      .catch(() => {
        if (!cancelled) setSourceState({ status: 'error', data: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [isCustomLoader, loadSources]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof initialOffline === 'boolean') {
      return undefined;
    }
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [initialOffline]);

  const effectiveNowMs = nowMs ?? Date.parse(`${HUB_LAST_REVIEWED_AT}T12:00:00Z`);

  const enrichedSources = useMemo(
    () => enrichSources(sourceState.data, effectiveNowMs),
    [sourceState.data, effectiveNowMs],
  );

  const intakeValidation = useMemo(() => validateIntakeInput(intake), [intake]);
  const plan = useMemo(() => resolveJurisdictionPlan(intake), [intake]);
  const checklistItems = useMemo(() => buildDocumentChecklist(intake), [intake]);
  const processStages = useMemo(() => buildProcessStages(intake), [intake]);
  const escalations = useMemo(() => buildEscalationOptions(intake), [intake]);

  const relevantSources = useMemo(
    () =>
      filterSources(enrichedSources, {
        geographyProfile: intake.geographyProfile,
      }),
    [enrichedSources, intake.geographyProfile],
  );

  const filteredSources = useMemo(
    () => filterSources(enrichedSources, filters),
    [enrichedSources, filters],
  );

  function retryLoadSources() {
    setSourceState({ status: 'loading', data: [] });
    Promise.resolve()
      .then(() => loadSources())
      .then((rows) => {
        if (!Array.isArray(rows)) setSourceState({ status: 'error', data: [] });
        else setSourceState({ status: 'ready', data: rows });
      })
      .catch(() => setSourceState({ status: 'error', data: [] }));
  }

  function handleIntakeChange(field, value) {
    setIntake((prev) => ({ ...prev, [field]: value }));
  }

  function handleToggleCheck(id) {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function handleFilterChange(field, value) {
    setFilters((prev) => ({ ...prev, [field]: value }));
  }

  function handleResetFilters() {
    setFilters(DEFAULT_FILTERS);
  }

  function handleSaveDraft() {
    const res = saveDraft({ intake, checkedIds });
    setStorageMessage(res.message);
  }

  function handleRestoreDraft() {
    const res = loadDraft();
    setStorageMessage(res.message);
    if (res.ok && res.draft) {
      setIntake(res.draft.intake);
      setCheckedIds(res.draft.checkedIds);
    }
  }

  function handleClearDraft() {
    const res = clearDraft();
    setStorageMessage(res.message);
    if (res.ok) {
      setIntake(DEFAULT_INTAKE);
      setCheckedIds([]);
    }
  }

  function handleCorrFieldChange(field, value) {
    setCorrForm((prev) => ({ ...prev, [field]: value }));
    setCorrErrors((prev) => ({ ...prev, [field]: undefined }));
    setCopiedMsg('');
  }

  function handleGenerateCorrection() {
    const result = buildCorrectionReportPreview(corrForm);
    setCorrErrors(result.errors);
    if (!result.ok) {
      setCorrPreview('');
      setCorrFindings([]);
      return;
    }
    setCorrPreview(result.preview);
    setCorrFindings(result.findings);
  }

  async function handleCopyCorrection() {
    if (!corrPreview) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(corrPreview);
        setCopiedMsg('Redacted draft copied to clipboard.');
      } else {
        setCopiedMsg('Clipboard unavailable. Select and copy the text box manually.');
      }
    } catch {
      setCopiedMsg('Clipboard blocked. Select and copy the text box manually.');
    }
  }

  function handleResetCorrection() {
    setCorrForm(DEFAULT_CORRECTION);
    setCorrErrors({});
    setCorrPreview('');
    setCorrFindings([]);
    setCopiedMsg('');
  }

  function handleTabKeyDown(e, index) {
    let nextIndex = null;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % STEPS.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + STEPS.length) % STEPS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = STEPS.length - 1;
    if (nextIndex !== null) {
      e.preventDefault();
      setActiveStep(nextIndex);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <div className="pe-hub">
      <a href="#pe-main-panel" className="pe-skip-link">
        Skip to workflow step
      </a>

      <header className="pe-header">
        <div className="pe-scope-pill">{getHubText('scopeBadge')}</div>
        <h1 className="pe-title">{getHubText('pageTitle')}</h1>
        <p className="pe-subtitle">{getHubText('subtitle')}</p>
        <p className="pe-meta-summary">
          <strong>Rule index version:</strong> {HUB_RULE_VERSION} ·{' '}
          <strong>Last reviewed:</strong> {HUB_LAST_REVIEWED_AT} ·{' '}
          <strong>Scope:</strong> Curated India reference (verify locally)
        </p>

        <aside className="pe-safety-banner" aria-label="Scope boundary and emergency numbers">
          <p>
            <strong>Important:</strong> {getHubText('scopeWarning')}
          </p>
          <p className="pe-emergency-line">
            <strong>Emergencies:</strong>{' '}
            {EMERGENCY_CONTACTS.map((c, idx) => (
              <span key={c.number}>
                {idx > 0 ? ' · ' : ''}
                <strong>{c.number}</strong> ({c.label.split(' (')[0]})
              </span>
            ))}
            {' · '}
            <strong>{LEGAL_AID_HELPLINE.number}</strong> (Legal aid helpline — verify locally)
          </p>
        </aside>

        {isOffline && (
          <div className="pe-offline-banner" role="status" aria-live="polite">
            {getHubText('offlineBanner')}
          </div>
        )}
      </header>

      <nav className="pe-stepper" role="tablist" aria-label="Guided workflow steps">
        {STEPS.map((step, idx) => {
          const selected = activeStep === idx;
          return (
            <button
              key={step.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              id={`pe-tab-${step.id}`}
              aria-selected={selected}
              aria-controls="pe-main-panel"
              tabIndex={selected ? 0 : -1}
              className={`pe-tab ${selected ? 'pe-tab-active' : ''}`}
              onClick={() => setActiveStep(idx)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {getHubText(step.labelKey)}
            </button>
          );
        })}
      </nav>

      <main id="pe-main-panel" tabIndex={-1} className="pe-main">
        {sourceState.status === 'loading' && (
          <div className="pe-state-box" role="status" aria-live="polite">
            {getHubText('loadingLabel')}
          </div>
        )}

        {sourceState.status === 'error' && (
          <div className="pe-state-box pe-state-error" role="alert">
            <p>{getHubText('errorLabel')}</p>
            <button type="button" className="pe-btn" onClick={retryLoadSources}>
              Retry loading sources
            </button>
          </div>
        )}

        {activeStep === 0 && (
          <IntakePanel
            intake={intake}
            errors={intakeValidation.errors}
            warnings={plan.warnings}
            onChange={handleIntakeChange}
            onNext={() => setActiveStep(1)}
          />
        )}

        {activeStep === 1 && (
          <AuthoritiesPanel
            plan={plan}
            relevantSources={relevantSources}
            onPrev={() => setActiveStep(0)}
            onNext={() => setActiveStep(2)}
          />
        )}

        {activeStep === 2 && (
          <DocumentsPanel
            items={checklistItems}
            checkedIds={checkedIds}
            onToggle={handleToggleCheck}
            onSaveDraft={handleSaveDraft}
            onRestoreDraft={handleRestoreDraft}
            onClearDraft={handleClearDraft}
            storageMessage={storageMessage}
            onPrev={() => setActiveStep(1)}
            onNext={() => setActiveStep(3)}
          />
        )}

        {activeStep === 3 && (
          <ProcessPanel
            stages={processStages}
            onPrev={() => setActiveStep(2)}
            onNext={() => setActiveStep(4)}
          />
        )}

        {activeStep === 4 && (
          <SourcesAndEscalationPanel
            filteredSources={filteredSources}
            escalations={escalations}
            filters={filters}
            onFilterChange={handleFilterChange}
            onResetFilters={handleResetFilters}
            onPrev={() => setActiveStep(3)}
            onNext={() => setActiveStep(5)}
          />
        )}

        {activeStep === 5 && (
          <CorrectionPanel
            form={corrForm}
            errors={corrErrors}
            preview={corrPreview}
            findings={corrFindings}
            copiedMsg={copiedMsg}
            onFieldChange={handleCorrFieldChange}
            onGenerate={handleGenerateCorrection}
            onCopy={handleCopyCorrection}
            onReset={handleResetCorrection}
            onPrev={() => setActiveStep(4)}
          />
        )}
      </main>
    </div>
  );
}
