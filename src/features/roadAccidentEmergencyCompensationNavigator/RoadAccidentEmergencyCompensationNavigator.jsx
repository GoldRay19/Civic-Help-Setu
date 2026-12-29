import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { EMERGENCY_HELPLINES, GUIDE_META, JURISDICTIONS, OFFICIAL_SOURCES } from './catalog.js';
import { evaluateAccidentPathways, getJurisdictionProfile } from './engine.js';
import { safeHelplineHref, safeOfficialHttpsUrl } from './privacy.js';
import {
  loadLocalDraft,
  saveLocalDraft,
  withdrawConsentAndClearStorage,
} from './storage.js';
import { COPY } from './translations.js';
import {
  AssistancePanel,
  CompareRoutesPanel,
  DocumentsPanel,
  PrivacyAndGapsPanel,
  SourcesPanel,
  TimelinePanel,
} from './NavigatorPanels.jsx';
import './workspace.css';

const TAB_ORDER = ['route', 'docs', 'compare', 'timeline', 'channels', 'sources', 'privacy'];
const SOURCE_MAP = Object.fromEntries(OFFICIAL_SOURCES.map((s) => [s.id, s]));

const DEFAULT_SCENARIO = {
  jurisdiction: 'ALL',
  emergencySignal: 'stable_post_care',
  incidentType: 'grievous_hurt',
  vehicleStatus: 'unknown',
  employmentNexus: 'unknown',
  hospitalType: 'unknown',
  admittedWithin24h: 'unknown',
  accidentDate: '',
};

export default function RoadAccidentEmergencyCompensationNavigator({
  initialTab = 'route',
  initialLoadState = 'ready',
  simulateLoadError = false,
  simulateOffline = false,
}) {
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState(TAB_ORDER.includes(initialTab) ? initialTab : 'route');
  const [loadState, setLoadState] = useState(simulateLoadError ? 'error' : initialLoadState);
  const [isOffline, setIsOffline] = useState(
    simulateOffline || (typeof navigator !== 'undefined' ? navigator.onLine === false : false),
  );
  const [consentGranted, setConsentGranted] = useState(false);
  const [storageMessage, setStorageMessage] = useState('');
  const [scenario, setScenario] = useState(() => {
    const saved = loadLocalDraft();
    if (!saved) return DEFAULT_SCENARIO;
    return { ...DEFAULT_SCENARIO, ...saved };
  });
  const [checkedIds, setCheckedIds] = useState(() => {
    const saved = loadLocalDraft();
    return saved?.checkedIds || [];
  });

  const tabRefs = useRef({});
  const copy = COPY[lang] || COPY.en;

  useEffect(() => {
    if (simulateOffline || typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [simulateOffline]);

  const routing = useMemo(
    () => evaluateAccidentPathways(scenario, GUIDE_META.referenceDate),
    [scenario],
  );
  const jurisdiction = useMemo(
    () => getJurisdictionProfile(scenario.jurisdiction),
    [scenario.jurisdiction],
  );

  const updateField = (key, value) => {
    setScenario((prev) => ({ ...prev, [key]: value }));
  };

  const toggleDoc = (docId) => {
    setCheckedIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId],
    );
  };

  const handleSaveDraft = () => {
    if (!consentGranted) {
      setStorageMessage('Tick the consent checkbox first to save locally. Nothing was written.');
      return;
    }
    const res = saveLocalDraft({ ...scenario, checkedIds }, true);
    if (res.saved) {
      setStorageMessage(
        res.storage === 'localStorage'
          ? 'Saved non-identifying choices locally in this browser.'
          : 'Browser storage unavailable — kept in temporary memory for this session only.',
      );
    } else {
      setStorageMessage('Could not save draft. No personal data was sent anywhere.');
    }
  };

  const handleWithdrawConsent = () => {
    withdrawConsentAndClearStorage();
    setConsentGranted(false);
    setStorageMessage('Consent withdrawn and saved local draft deleted.');
  };

  const handleTabKeyDown = (e, index) => {
    let nextIndex = null;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % TAB_ORDER.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = TAB_ORDER.length - 1;
    if (nextIndex !== null) {
      e.preventDefault();
      const nextTab = TAB_ORDER[nextIndex];
      setActiveTab(nextTab);
      tabRefs.current[nextTab]?.focus();
    }
  };

  if (loadState === 'loading') {
    return (
      <main className="ran-workspace">
        <StandardPageHeader eyebrow={copy.eyebrow} title={copy.title} subtitle={copy.subtitle} align="left" />
        <LoadingState title={copy.loadingTitle} message={copy.loadingText} />
      </main>
    );
  }

  if (loadState === 'error') {
    return (
      <main className="ran-workspace">
        <StandardPageHeader eyebrow={copy.eyebrow} title={copy.title} subtitle={copy.subtitle} align="left" />
        <ErrorState
          title={copy.errorTitle}
          message={copy.errorText}
          retryLabel={copy.retryBtn}
          onRetry={() => setLoadState('ready')}
        />
      </main>
    );
  }

  return (
    <main className="ran-workspace" lang={lang}>
      <div className="ran-top-controls">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          title={copy.title}
          subtitle={copy.subtitle}
          align="left"
        />
        <div className="ran-lang-box">
          <label htmlFor="ran-lang-select">{copy.languageLabel}</label>
          <select
            id="ran-lang-select"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी (Hindi)</option>
          </select>
        </div>
      </div>

      <section className="ran-disclaimer" aria-label="Independent service notice">
        <p>
          <strong>{copy.disclaimerStrong}</strong> {copy.disclaimerBody}
        </p>
        <p className="ran-small ran-muted">
          Rule catalog version <strong>{GUIDE_META.ruleVersion}</strong> · Reference date:{' '}
          <strong>{GUIDE_META.referenceDate}</strong> · Applies across India with State-specific
          caveats clearly flagged.
        </p>
      </section>

      {isOffline && (
        <div className="ran-callout ran-callout--warning" role="status" aria-live="polite">
          {copy.offlineBanner}
        </div>
      )}

      <section className="ran-emergency-banner" aria-label="Emergency helplines">
        <h2>{copy.emergencyStripTitle}</h2>
        <div className="ran-helpline-grid">
          {EMERGENCY_HELPLINES.map((hl) => (
            <div
              key={hl.id}
              className={`ran-helpline-card ${hl.priority === 'primary' ? 'ran-helpline-card--primary' : ''}`}
            >
              <a className="ran-helpline-num" href={safeHelplineHref(hl.number)}>
                {hl.number}
              </a>
              <div className="ran-helpline-body">
                <strong>{lang === 'hi' ? hl.labelHi : hl.label}</strong>
                <span>{lang === 'hi' ? hl.roleHi : hl.role}</span>
              </div>
            </div>
          ))}
        </div>
        <p className="ran-small">
          Good Samaritan (<em>Rah-Veer</em>) protection under Section 134A MV Act: bystanders who
          help accident victims cannot be forced to pay hospital bills, disclose personal details, or
          face civil/criminal liability for good-faith rescue.
        </p>
      </section>

      <nav aria-label="Navigator sections">
        <div className="ran-tablist" role="tablist" aria-label="Road accident guidance steps">
          {TAB_ORDER.map((tabKey, idx) => {
            const isSelected = activeTab === tabKey;
            return (
              <button
                key={tabKey}
                ref={(el) => {
                  tabRefs.current[tabKey] = el;
                }}
                type="button"
                role="tab"
                id={`ran-tab-${tabKey}`}
                aria-selected={isSelected}
                aria-controls={`ran-panel-${tabKey}`}
                tabIndex={isSelected ? 0 : -1}
                className={`ran-tab ${isSelected ? 'ran-tab--active' : ''}`}
                onClick={() => setActiveTab(tabKey)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {copy.tabs[tabKey]}
              </button>
            );
          })}
        </div>
      </nav>

      <section
        id="ran-panel-route"
        role="tabpanel"
        aria-labelledby="ran-tab-route"
        hidden={activeTab !== 'route'}
        className="ran-tabpanel"
      >
        <div className="ran-stack">
          <div className="ran-card">
            <h3>Tell Us Only the Non-Identifying Scenario Details</h3>
            <p className="ran-muted">
              No names, phone numbers, FIR numbers, vehicle numbers, or medical uploads are asked.
            </p>
            <div className="ran-form-grid">
              <div className="ran-field">
                <label htmlFor="ran-emergency-signal">Current safety / emergency status</label>
                <select
                  id="ran-emergency-signal"
                  value={scenario.emergencySignal}
                  onChange={(e) => updateField('emergencySignal', e.target.value)}
                >
                  <option value="stable_post_care">Injured person is safe / already receiving medical care</option>
                  <option value="active_emergency">Active emergency right now (need urgent care / ambulance)</option>
                  <option value="unsure">Not sure if everyone is safe / stabilized</option>
                </select>
              </div>

              <div className="ran-field">
                <label htmlFor="ran-jurisdiction">State / Union Territory</label>
                <select
                  id="ran-jurisdiction"
                  value={scenario.jurisdiction}
                  onChange={(e) => updateField('jurisdiction', e.target.value)}
                >
                  {JURISDICTIONS.map((j) => (
                    <option key={j.code} value={j.code}>
                      {lang === 'hi' ? j.nameHi : j.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ran-field">
                <label htmlFor="ran-incident-type">Injury / incident category (as documented by doctor)</label>
                <select
                  id="ran-incident-type"
                  value={scenario.incidentType}
                  onChange={(e) => updateField('incidentType', e.target.value)}
                >
                  <option value="grievous_hurt">Grievous hurt (confirmed/suspected)</option>
                  <option value="fatal">Fatal accident (claim by legal heirs)</option>
                  <option value="injury_non_grievous">Injury (non-grievous / minor)</option>
                  <option value="property_damage_only">Vehicle / property damage only (no injury)</option>
                  <option value="uncertain">Uncertain / awaiting medical assessment</option>
                </select>
              </div>

              <div className="ran-field">
                <label htmlFor="ran-vehicle-status">Offending vehicle identification status</label>
                <select
                  id="ran-vehicle-status"
                  value={scenario.vehicleStatus}
                  onChange={(e) => updateField('vehicleStatus', e.target.value)}
                >
                  <option value="unknown">Unknown / police investigation ongoing</option>
                  <option value="identified_insured">Identified vehicle (reported insured)</option>
                  <option value="identified_uninsured">Identified vehicle (uninsured / insurer unknown)</option>
                  <option value="untraced_hit_and_run">Untraced hit-and-run vehicle</option>
                  <option value="self_or_single_vehicle">Self / single-vehicle accident</option>
                </select>
              </div>

              <div className="ran-field">
                <label htmlFor="ran-hospital-type">Hospital category (for PM-RAHAT cashless check)</label>
                <select
                  id="ran-hospital-type"
                  value={scenario.hospitalType}
                  onChange={(e) => updateField('hospitalType', e.target.value)}
                >
                  <option value="unknown">Not sure (verify via 14555)</option>
                  <option value="designated_pm_jay">Designated / AB PM-JAY (TMS 2.0) hospital</option>
                  <option value="non_designated">Non-designated hospital</option>
                </select>
              </div>

              <div className="ran-field">
                <label htmlFor="ran-24h-admission">First hospitalization within 24 hours?</label>
                <select
                  id="ran-24h-admission"
                  value={scenario.admittedWithin24h}
                  onChange={(e) => updateField('admittedWithin24h', e.target.value)}
                >
                  <option value="unknown">Unknown</option>
                  <option value="yes">Yes — within 24 hours</option>
                  <option value="no">No — after 24 hours</option>
                </select>
              </div>

              <div className="ran-field">
                <label htmlFor="ran-employment">Did this happen during work / employment travel?</label>
                <select
                  id="ran-employment"
                  value={scenario.employmentNexus}
                  onChange={(e) => updateField('employmentNexus', e.target.value)}
                >
                  <option value="unknown">Unknown / unsure</option>
                  <option value="yes">Yes — work-related travel</option>
                  <option value="no">No</option>
                </select>
              </div>
            </div>
          </div>

          {routing.warnings.length > 0 && (
            <div
              className={`ran-callout ${routing.emergencyHalted ? 'ran-callout--emergency' : 'ran-callout--warning'}`}
              role={routing.emergencyHalted ? 'alert' : 'status'}
              aria-live="polite"
            >
              <ul className="ran-warning-list">
                {routing.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {routing.emergencyHalted ? (
            <section className="ran-card ran-card--emergency" aria-label="Emergency action required">
              <h3>Pause Paperwork — Get Emergency Care Now</h3>
              <p>
                Dial <a href={safeHelplineHref('112')}>112</a> (ERSS),{' '}
                <a href={safeHelplineHref('108')}>108</a> (Ambulance), or{' '}
                <a href={safeHelplineHref('1033')}>1033</a> (National Highways). Return to this
                compensation guide only after emergency care is secured.
              </p>
            </section>
          ) : (
            <>
              <section className="ran-stack" aria-labelledby="ran-primary-heading">
                <h3 id="ran-primary-heading">
                  Primary Pathways to Verify ({jurisdiction.name})
                </h3>
                <div className="ran-grid">
                  {routing.recommended.map((item) => (
                    <article key={item.id} className="ran-card ran-card--primary">
                      <div className="ran-card__head">
                        <h4>{item.title}</h4>
                        <span className="ran-badge ran-badge--verified">[CHECK FIRST]</span>
                      </div>
                      <p className="ran-small ran-muted">{item.statutoryBasis}</p>
                      <p>{item.relevanceNote}</p>
                      <p className="ran-small">
                        <strong>Amount / Cover:</strong> {item.amountSummary}
                      </p>
                      <p className="ran-small">
                        <strong>Fee status:</strong> {item.feeSummary}
                      </p>
                      <div className="ran-source-links">
                        {item.sourceIds.map((sid) => {
                          const src = SOURCE_MAP[sid];
                          if (!src) return null;
                          const href = safeOfficialHttpsUrl(src.url);
                          return href ? (
                            <span key={sid} className="ran-source-chip">
                              <a href={href} target="_blank" rel="noopener noreferrer">
                                {src.authority} ({src.lastVerifiedDate})
                              </a>
                            </span>
                          ) : (
                            <span key={sid} className="ran-unavailable-text">
                              {src.title} [UNAVAILABLE]
                            </span>
                          );
                        })}
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              {routing.secondary.length > 0 && (
                <section className="ran-stack" aria-labelledby="ran-secondary-heading">
                  <h3 id="ran-secondary-heading">Secondary / Conditional Routes to Keep in Mind</h3>
                  <ul className="ran-simple-list">
                    {routing.secondary.map((item) => (
                      <li key={item.id} className="ran-card">
                        <strong>{item.title}</strong>
                        <p className="ran-small">{item.relevanceNote}</p>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {routing.notApplicable.length > 0 && (
                <section className="ran-card" aria-labelledby="ran-na-heading">
                  <h3 id="ran-na-heading">Likely Not Applicable Under Current Choices</h3>
                  <ul className="ran-simple-list">
                    {routing.notApplicable.map((item) => (
                      <li key={item.id} className="ran-small">
                        <strong>{item.title}:</strong> {item.relevanceNote}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}

          <p className="ran-small ran-muted">{routing.disclaimer}</p>
        </div>
      </section>

      <section
        id="ran-panel-docs"
        role="tabpanel"
        aria-labelledby="ran-tab-docs"
        hidden={activeTab !== 'docs'}
        className="ran-tabpanel"
      >
        <DocumentsPanel
          scenario={scenario}
          checkedIds={checkedIds}
          onToggleDoc={toggleDoc}
          onClearDocs={() => setCheckedIds([])}
        />
      </section>

      <section
        id="ran-panel-compare"
        role="tabpanel"
        aria-labelledby="ran-tab-compare"
        hidden={activeTab !== 'compare'}
        className="ran-tabpanel"
      >
        <CompareRoutesPanel />
      </section>

      <section
        id="ran-panel-timeline"
        role="tabpanel"
        aria-labelledby="ran-tab-timeline"
        hidden={activeTab !== 'timeline'}
        className="ran-tabpanel"
      >
        <TimelinePanel
          accidentDate={scenario.accidentDate}
          onAccidentDateChange={(val) => updateField('accidentDate', val)}
        />
      </section>

      <section
        id="ran-panel-channels"
        role="tabpanel"
        aria-labelledby="ran-tab-channels"
        hidden={activeTab !== 'channels'}
        className="ran-tabpanel"
      >
        <AssistancePanel jurisdiction={jurisdiction} />
      </section>

      <section
        id="ran-panel-sources"
        role="tabpanel"
        aria-labelledby="ran-tab-sources"
        hidden={activeTab !== 'sources'}
        className="ran-tabpanel"
      >
        <SourcesPanel />
      </section>

      <section
        id="ran-panel-privacy"
        role="tabpanel"
        aria-labelledby="ran-tab-privacy"
        hidden={activeTab !== 'privacy'}
        className="ran-tabpanel"
      >
        <PrivacyAndGapsPanel
          consentGranted={consentGranted}
          onConsentChange={setConsentGranted}
          onSaveDraft={handleSaveDraft}
          onWithdrawConsent={handleWithdrawConsent}
          storageMessage={storageMessage}
          copy={copy}
        />
      </section>
    </main>
  );
}
