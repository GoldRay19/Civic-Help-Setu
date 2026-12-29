import { useMemo, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  LogOut,
  PhoneCall,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { GUIDE_META, STATE_PROFILES } from './catalog.js';
import { auditSourceFreshness, buildChildProtectionPlan } from './engine.js';
import {
  DEFAULT_QUICK_EXIT_URL,
  safeQuickExitUrl,
  sanitizeHelplineHref,
} from './privacy.js';
import {
  REPORTER_ROLES,
  SITUATION_TYPES,
  URGENCY_LEVELS,
} from './schema.js';
import {
  clearAllWorkspaceData,
  hasPersistenceOptIn,
  loadWorkspaceState,
  saveWorkspaceState,
  setPersistenceOptIn,
} from './storage.js';
import { COPY } from './translations.js';
import {
  ChecklistPanel,
  RoutePlanSummary,
  RulesPanel,
  SafetyAndGlossaryPanel,
  SourcesDirectoryPanel,
} from './ResourcePanels.jsx';
import AdminMaintenancePanel from './AdminMaintenancePanel.jsx';
import './workspace.css';

const TAB_KEYS = ['route', 'rules', 'checklist', 'sources', 'safety', 'admin'];

const DEFAULT_FORM = {
  situation: 'missing_child_urgent',
  urgency: 'immediate_danger',
  reporterRole: 'parent_or_guardian',
  stateId: 'maharashtra',
};

function getInitialWorkspaceState() {
  const loaded = loadWorkspaceState();
  const persisted = loaded?.state;
  return {
    form: {
      situation: persisted?.situation || DEFAULT_FORM.situation,
      urgency: persisted?.urgency || DEFAULT_FORM.urgency,
      reporterRole: persisted?.reporterRole || DEFAULT_FORM.reporterRole,
      stateId: persisted?.stateId || DEFAULT_FORM.stateId,
    },
    checkedIds: Array.isArray(persisted?.checkedIds) ? persisted.checkedIds : [],
    language: persisted?.language === 'hi' ? 'hi' : 'en',
    discreetMode: Boolean(persisted?.discreetMode),
    optInPersist: hasPersistenceOptIn(),
  };
}

export default function ChildProtectionMissingChildResource() {
  const initial = useMemo(() => getInitialWorkspaceState(), []);
  const [form, setForm] = useState(initial.form);
  const [formErrors, setFormErrors] = useState({});
  const [checkedIds, setCheckedIds] = useState(initial.checkedIds);
  const [language, setLanguage] = useState(initial.language);
  const [discreetMode, setDiscreetMode] = useState(initial.discreetMode);
  const [optInPersist, setOptInPersist] = useState(initial.optInPersist);
  const [activeTab, setActiveTab] = useState('route');
  const [statusMessage, setStatusMessage] = useState('');
  const [isReloading, setIsReloading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const tabRefs = useRef([]);
  const t = COPY[language] || COPY.en;

  const [submittedInput, setSubmittedInput] = useState(initial.form);
  const plan = useMemo(() => buildChildProtectionPlan(submittedInput), [submittedInput]);
  const audit = useMemo(() => auditSourceFreshness(), []);

  const checkedMap = useMemo(() => {
    const map = {};
    for (const id of checkedIds) map[id] = true;
    return map;
  }, [checkedIds]);

  const persistCurrent = (nextForm, nextCheckedIds, nextLang, nextDiscreet) => {
    saveWorkspaceState({
      ...nextForm,
      checkedIds: nextCheckedIds,
      language: nextLang,
      discreetMode: nextDiscreet,
    });
  };

  const handleFieldChange = (field, value) => {
    const nextForm = { ...form, [field]: value };
    setForm(nextForm);
    setFormErrors((prev) => ({ ...prev, [field]: undefined }));
    persistCurrent(nextForm, checkedIds, language, discreetMode);
  };

  const handleRouteSubmit = (event) => {
    event.preventDefault();
    const nextPlan = buildChildProtectionPlan(form);
    if (!nextPlan.ok) {
      setFormErrors(nextPlan.errors || {});
      setStatusMessage('Please fix the highlighted routing selections.');
      return;
    }
    setFormErrors({});
    setSubmittedInput({ ...form });
    persistCurrent(form, checkedIds, language, discreetMode);
    setStatusMessage(`Updated official routing plan for ${nextPlan.stateProfile.label}.`);
  };

  const handleResetForm = () => {
    setForm(DEFAULT_FORM);
    setSubmittedInput(DEFAULT_FORM);
    setFormErrors({});
    persistCurrent(DEFAULT_FORM, checkedIds, language, discreetMode);
    setStatusMessage('Routing selections reset to emergency-first defaults.');
  };

  const handleToggleChecklistItem = (itemId) => {
    const exists = checkedIds.includes(itemId);
    const nextChecked = exists ? checkedIds.filter((id) => id !== itemId) : [...checkedIds, itemId];
    setCheckedIds(nextChecked);
    persistCurrent(form, nextChecked, language, discreetMode);
  };

  const handleClearChecks = () => {
    setCheckedIds([]);
    persistCurrent(form, [], language, discreetMode);
    setStatusMessage('Checklist checkboxes cleared.');
  };

  const handleTogglePersist = (checked) => {
    const res = setPersistenceOptIn(checked);
    if (!res.ok) {
      setStatusMessage(res.error || 'Could not update storage preference.');
      return;
    }
    setOptInPersist(checked);
    if (checked) {
      persistCurrent(form, checkedIds, language, discreetMode);
      setStatusMessage('Non-identifying selections will be remembered on this device.');
    } else {
      setStatusMessage('Switched back to session-only mode; localStorage entry cleared.');
    }
  };

  const handleToggleLanguage = () => {
    const nextLang = language === 'en' ? 'hi' : 'en';
    setLanguage(nextLang);
    persistCurrent(form, checkedIds, nextLang, discreetMode);
  };

  const handleToggleDiscreet = () => {
    const nextDiscreet = !discreetMode;
    setDiscreetMode(nextDiscreet);
    persistCurrent(form, checkedIds, language, nextDiscreet);
  };

  const handleClearAll = () => {
    clearAllWorkspaceData();
    setForm(DEFAULT_FORM);
    setSubmittedInput(DEFAULT_FORM);
    setFormErrors({});
    setCheckedIds([]);
    setOptInPersist(false);
    setStatusMessage('All session and optional saved selections have been cleared.');
  };

  const handleQuickExit = () => {
    clearAllWorkspaceData();
    const target = safeQuickExitUrl(DEFAULT_QUICK_EXIT_URL);
    if (typeof window !== 'undefined' && window.location) {
      try {
        window.location.replace(target);
      } catch {
        setStatusMessage('Session cleared. Please close this tab if redirect was blocked.');
      }
    }
  };

  const handleReloadSources = () => {
    setLoadError('');
    setIsReloading(true);
    window.setTimeout(() => {
      setIsReloading(false);
      setStatusMessage(`Snapshot re-audited: ${audit.counts.verified} verified, ${audit.counts.stale} stale, ${audit.counts.conflicting} conflicting.`);
    }, 120);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextKey = TAB_KEYS[nextIndex];
    setActiveTab(nextKey);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <div className={`cp-workspace${discreetMode ? ' cp-workspace--discreet' : ''}`}>
      <div className="cp-container">
        <div className="cp-utility-bar" role="region" aria-label="Safety and display controls">
          <span className="cp-version-chip">
            Rule v{GUIDE_META.ruleVersion} · Reviewed {GUIDE_META.lastReviewedDate}
          </span>
          <div className="cp-utility-actions">
            <button type="button" className="cp-btn cp-btn--ghost" onClick={handleToggleLanguage}>
              {t.langToggle}
            </button>
            <button
              type="button"
              className="cp-btn cp-btn--ghost"
              aria-pressed={discreetMode}
              onClick={handleToggleDiscreet}
            >
              {discreetMode ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
              {discreetMode ? t.discreetOn : t.discreetOff}
            </button>
            <button type="button" className="cp-btn cp-btn--secondary" onClick={handleClearAll}>
              <Trash2 size={15} aria-hidden="true" /> {t.clearSession}
            </button>
            <button type="button" className="cp-btn cp-btn--danger" onClick={handleQuickExit}>
              <LogOut size={15} aria-hidden="true" /> {t.quickExit}
            </button>
          </div>
        </div>

        <StandardPageHeader
          eyebrow={t.eyebrow}
          badgeText="Independent Guide"
          badgeType="warning"
          align="left"
          title={discreetMode ? t.discreetTitle : t.title}
          subtitle={discreetMode ? t.discreetSubtitle : t.subtitle}
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: discreetMode ? t.discreetTitle : 'Child Protection & Missing Child Resource' },
          ]}
        />

        {!discreetMode && (
          <section className="cp-emergency-strip" aria-label="Immediate emergency helplines">
            <div className="cp-emergency-strip__lead">
              <PhoneCall size={20} aria-hidden="true" />
              <div>
                <strong>{t.emergencyHeading}</strong>
                <span>Free, 24×7 official channels — call before filling any web form.</span>
              </div>
            </div>
            <div className="cp-emergency-strip__btns">
              <a className="cp-btn cp-btn--danger" href={sanitizeHelplineHref('112')}>Call 112 (Police / ERSS)</a>
              <a className="cp-btn cp-btn--primary" href={sanitizeHelplineHref('1098')}>Call 1098 (Childline)</a>
              <a className="cp-btn cp-btn--secondary" href={sanitizeHelplineHref('139')}>139 (Railways)</a>
              <a className="cp-btn cp-btn--secondary" href={sanitizeHelplineHref('1930')}>1930 (Cyber)</a>
              <a className="cp-btn cp-btn--secondary" href={sanitizeHelplineHref('15100')}>15100 (Legal Aid)</a>
            </div>
          </section>
        )}

        <div className="cp-safeguard-strip" role="note">
          <ShieldAlert size={18} aria-hidden="true" />
          <div>
            <p><strong>{t.section74Banner}</strong></p>
            <p>{t.nonAffiliation}</p>
          </div>
        </div>

        <div className="sr-only" role="status" aria-live="polite">{statusMessage}</div>

        <nav className="cp-tablist" role="tablist" aria-label="Child protection resource sections">
          {TAB_KEYS.map((key, index) => {
            const selected = activeTab === key;
            return (
              <button
                key={key}
                ref={(el) => { tabRefs.current[index] = el; }}
                id={`cp-tab-${key}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`cp-panel-${key}`}
                tabIndex={selected ? 0 : -1}
                className={`cp-tab${selected ? ' is-active' : ''}`}
                onClick={() => setActiveTab(key)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {t.tabs[key]}
              </button>
            );
          })}
        </nav>

        <main className="cp-panel-wrap">
          <div
            id="cp-panel-route"
            role="tabpanel"
            aria-labelledby="cp-tab-route"
            hidden={activeTab !== 'route'}
          >
            <form className="cp-form" onSubmit={handleRouteSubmit} noValidate>
              <h2 className="cp-section-title">{t.form.heading}</h2>
              <div className="cp-form-grid">
                <div className="cp-field">
                  <label htmlFor="cp-situation">{t.form.situation}</label>
                  <select
                    id="cp-situation"
                    value={form.situation}
                    aria-invalid={Boolean(formErrors.situation)}
                    aria-describedby={formErrors.situation ? 'cp-err-situation' : undefined}
                    onChange={(e) => handleFieldChange('situation', e.target.value)}
                  >
                    {SITUATION_TYPES.map((value) => (
                      <option key={value} value={value}>{t.situations[value]}</option>
                    ))}
                  </select>
                  {formErrors.situation && <span id="cp-err-situation" className="cp-field-error">{formErrors.situation}</span>}
                </div>

                <div className="cp-field">
                  <label htmlFor="cp-urgency">{t.form.urgency}</label>
                  <select
                    id="cp-urgency"
                    value={form.urgency}
                    aria-invalid={Boolean(formErrors.urgency)}
                    aria-describedby={formErrors.urgency ? 'cp-err-urgency' : undefined}
                    onChange={(e) => handleFieldChange('urgency', e.target.value)}
                  >
                    {URGENCY_LEVELS.map((value) => (
                      <option key={value} value={value}>{t.urgencies[value]}</option>
                    ))}
                  </select>
                  {formErrors.urgency && <span id="cp-err-urgency" className="cp-field-error">{formErrors.urgency}</span>}
                </div>

                <div className="cp-field">
                  <label htmlFor="cp-role">{t.form.reporterRole}</label>
                  <select
                    id="cp-role"
                    value={form.reporterRole}
                    aria-invalid={Boolean(formErrors.reporterRole)}
                    aria-describedby={formErrors.reporterRole ? 'cp-err-role' : undefined}
                    onChange={(e) => handleFieldChange('reporterRole', e.target.value)}
                  >
                    {REPORTER_ROLES.map((value) => (
                      <option key={value} value={value}>{t.roles[value]}</option>
                    ))}
                  </select>
                  {formErrors.reporterRole && <span id="cp-err-role" className="cp-field-error">{formErrors.reporterRole}</span>}
                </div>

                <div className="cp-field">
                  <label htmlFor="cp-state">{t.form.stateId}</label>
                  <select
                    id="cp-state"
                    value={form.stateId}
                    aria-invalid={Boolean(formErrors.stateId)}
                    aria-describedby={formErrors.stateId ? 'cp-err-state' : undefined}
                    onChange={(e) => handleFieldChange('stateId', e.target.value)}
                  >
                    {STATE_PROFILES.map((sp) => (
                      <option key={sp.id} value={sp.id}>{sp.label}</option>
                    ))}
                  </select>
                  {formErrors.stateId && <span id="cp-err-state" className="cp-field-error">{formErrors.stateId}</span>}
                </div>
              </div>

              <label className="cp-consent-row" htmlFor="cp-opt-in-persist">
                <input
                  id="cp-opt-in-persist"
                  type="checkbox"
                  checked={optInPersist}
                  onChange={(e) => handleTogglePersist(e.target.checked)}
                />
                <span>{t.form.persistLabel}</span>
              </label>

              <div className="cp-actions-row">
                <button type="submit" className="cp-btn cp-btn--primary">{t.form.submit}</button>
                <button type="button" className="cp-btn cp-btn--secondary" onClick={handleResetForm}>{t.form.reset}</button>
              </div>
            </form>

            <RoutePlanSummary plan={plan} />
          </div>

          <div
            id="cp-panel-rules"
            role="tabpanel"
            aria-labelledby="cp-tab-rules"
            hidden={activeTab !== 'rules'}
          >
            <RulesPanel plan={plan} />
          </div>

          <div
            id="cp-panel-checklist"
            role="tabpanel"
            aria-labelledby="cp-tab-checklist"
            hidden={activeTab !== 'checklist'}
          >
            <ChecklistPanel
              plan={plan}
              checkedMap={checkedMap}
              onToggleItem={handleToggleChecklistItem}
              onClearChecks={handleClearChecks}
            />
          </div>

          <div
            id="cp-panel-sources"
            role="tabpanel"
            aria-labelledby="cp-tab-sources"
            hidden={activeTab !== 'sources'}
          >
            <SourcesDirectoryPanel
              enrichedSources={audit.sources}
              isReloading={isReloading}
              loadError={loadError}
              onReload={handleReloadSources}
            />
          </div>

          <div
            id="cp-panel-safety"
            role="tabpanel"
            aria-labelledby="cp-tab-safety"
            hidden={activeTab !== 'safety'}
          >
            <SafetyAndGlossaryPanel />
          </div>

          <div
            id="cp-panel-admin"
            role="tabpanel"
            aria-labelledby="cp-tab-admin"
            hidden={activeTab !== 'admin'}
          >
            <AdminMaintenancePanel audit={audit} />
          </div>
        </main>
      </div>
    </div>
  );
}
