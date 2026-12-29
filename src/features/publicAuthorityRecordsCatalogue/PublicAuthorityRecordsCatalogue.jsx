/**
 * @file PublicAuthorityRecordsCatalogue.jsx
 * @description Main accessible, responsive workspace for Public Authority
 * Records Request and Disclosure Catalogue (#7508).
 * Informational guidance only — never submits official requests or issues
 * government decisions. Zero network requests or telemetry emitted.
 */

import { useEffect, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  CATALOGUE_META,
  DEFAULT_JURISDICTION_CONFIGS,
  INITIAL_CATALOGUE_RECORDS,
} from './catalog.js';
import {
  CatalogueExplorerPanel,
  GlossaryPanel,
  JurisdictionAndRolesPanel,
  NewEntryAndCorrectionPanel,
  RecordDetailAndGovernancePanel,
  StatusBadge,
  VersionHistoryPanel,
} from './CataloguePanels.jsx';
import {
  approveReviewGate,
  createCatalogueDraftEntry,
  createRollbackDraft,
  raiseAmbiguityHold,
  resolveAmbiguityHold,
  transitionRecordStage,
  updateJurisdictionConfig,
} from './engine.js';
import { isOfficialGovUrl } from './privacy.js';
import { ROLE_DEFINITIONS, ROLE_LIST, ROLES, SCHEMA_VERSION } from './schema.js';
import {
  clearCatalogueState,
  loadCatalogueState,
  saveCatalogueState,
} from './storage.js';
import { TRANSLATIONS } from './translations.js';
import './workspace.css';

const TAB_KEYS = ['catalogue', 'workbench', 'versions', 'config', 'intake', 'glossary'];

function cloneDefaults() {
  return {
    records: JSON.parse(JSON.stringify(INITIAL_CATALOGUE_RECORDS)),
    jurisdictionConfigs: JSON.parse(JSON.stringify(DEFAULT_JURISDICTION_CONFIGS)),
  };
}

export default function PublicAuthorityRecordsCatalogue({
  initialOffline = false,
  initialStatus = 'ready',
  initialError = '',
}) {
  const [persisted] = useState(() => loadCatalogueState({ isOfficialUrl: isOfficialGovUrl }));
  const [defaults] = useState(() => cloneDefaults());

  const [records, setRecords] = useState(() =>
    Array.isArray(persisted?.records) && persisted.records.length > 0
      ? persisted.records
      : defaults.records,
  );
  const [configs, setConfigs] = useState(
    () => persisted?.jurisdictionConfigs || defaults.jurisdictionConfigs,
  );
  const [consentAccepted, setConsentAccepted] = useState(() => persisted?.consentAccepted === true);

  const [language, setLanguage] = useState('en');
  const [activeTab, setActiveTab] = useState('catalogue');
  const [activeRole, setActiveRole] = useState(ROLES.SOURCE_VERIFIER);
  const [selectedRecordId, setSelectedRecordId] = useState(
    () => (Array.isArray(persisted?.records) && persisted.records[0]?.id) || INITIAL_CATALOGUE_RECORDS[0].id,
  );
  const [filters, setFilters] = useState({
    query: '',
    tier: 'all',
    disclosureClass: 'all',
    stage: 'all',
    uncertainty: 'all',
  });
  const [compactPrint, setCompactPrint] = useState(false);
  const [isOffline, setIsOffline] = useState(initialOffline);
  const [uiStatus, setUiStatus] = useState(initialStatus);
  const [uiError, setUiError] = useState(initialError);

  const [statusFeedback, setStatusFeedback] = useState(null);
  const [configFeedback, setConfigFeedback] = useState(null);
  const [draftFeedback, setDraftFeedback] = useState(null);
  const [announcement, setAnnouncement] = useState('');

  const tabRefs = useRef({});
  const t = TRANSLATIONS[language] || TRANSLATIONS.en;
  const selectedRecord = records.find((r) => r.id === selectedRecordId) || records[0] || null;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOffline = () => setIsOffline(true);
    const onOnline = () => setIsOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  useEffect(() => {
    if (consentAccepted) {
      saveCatalogueState({
        schemaVersion: SCHEMA_VERSION,
        consentAccepted: true,
        records,
        jurisdictionConfigs: configs,
      });
    }
  }, [consentAccepted, records, configs]);

  const announce = (message) => setAnnouncement(message);

  const handleEnableConsent = () => {
    setConsentAccepted(true);
    saveCatalogueState({
      schemaVersion: SCHEMA_VERSION,
      consentAccepted: true,
      records,
      jurisdictionConfigs: configs,
    });
    announce('Local consent-gated saving enabled.');
  };

  const handleWithdrawConsent = () => {
    setConsentAccepted(false);
    clearCatalogueState();
    announce('Consent withdrawn and saved local browser data purged.');
  };

  const handleResetWorkspace = () => {
    const fresh = cloneDefaults();
    setRecords(fresh.records);
    setConfigs(fresh.jurisdictionConfigs);
    setSelectedRecordId(fresh.records[0].id);
    setStatusFeedback({ ok: true, message: 'Catalogue reset to default seed entries.' });
    setConfigFeedback(null);
    setDraftFeedback(null);
    announce('Catalogue reset to defaults.');
  };

  const replaceRecord = (updated) => {
    setRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  };

  const handleApproveGate = (recId, gateId, note) => {
    const target = records.find((r) => r.id === recId);
    if (!target) return;
    const res = approveReviewGate(target, {
      gateId,
      roleId: activeRole,
      actorHandle: ROLE_DEFINITIONS[activeRole].handle,
      note,
      referenceDate: CATALOGUE_META.referenceDate,
    });
    if (!res.ok) {
      setStatusFeedback({ ok: false, message: res.error });
      announce(res.error);
      return;
    }
    replaceRecord(res.record);
    const msg = `Approved ${gateId} on ${recId}.`;
    setStatusFeedback({ ok: true, message: msg });
    announce(msg);
  };

  const handleTransition = (recId, toStage, note, allowCaveatPublication) => {
    const target = records.find((r) => r.id === recId);
    if (!target) return;
    const cfg = configs[target.jurisdictionTier];
    const res = transitionRecordStage(target, {
      toStage,
      roleId: activeRole,
      actorHandle: ROLE_DEFINITIONS[activeRole].handle,
      note,
      allowCaveatPublication,
      config: cfg,
      referenceDate: CATALOGUE_META.referenceDate,
    });
    if (!res.ok) {
      setStatusFeedback({ ok: false, message: res.error });
      announce(res.error);
      return;
    }
    replaceRecord(res.record);
    const msg = `Transitioned ${recId} to ${toStage}.`;
    setStatusFeedback({ ok: true, message: msg });
    announce(msg);
  };

  const handleRaiseAmbiguity = (recId, type, summary) => {
    const target = records.find((r) => r.id === recId);
    if (!target) return;
    const res = raiseAmbiguityHold(target, {
      type,
      summary,
      roleId: activeRole,
      actorHandle: ROLE_DEFINITIONS[activeRole].handle,
      referenceDate: CATALOGUE_META.referenceDate,
    });
    if (!res.ok) {
      setStatusFeedback({ ok: false, message: res.error });
      announce(res.error);
      return;
    }
    replaceRecord(res.record);
    const msg = `Placed ${recId} on ambiguity review hold.`;
    setStatusFeedback({ ok: true, message: msg });
    announce(msg);
  };

  const handleResolveAmbiguity = (recId, ambiguityId, resolution, caveatText) => {
    const target = records.find((r) => r.id === recId);
    if (!target) return;
    const res = resolveAmbiguityHold(target, {
      ambiguityId,
      resolution,
      caveatText,
      roleId: activeRole,
      actorHandle: ROLE_DEFINITIONS[activeRole].handle,
      referenceDate: CATALOGUE_META.referenceDate,
    });
    if (!res.ok) {
      setStatusFeedback({ ok: false, message: res.error });
      announce(res.error);
      return;
    }
    replaceRecord(res.record);
    const msg = `Resolved ${ambiguityId} on ${recId}.`;
    setStatusFeedback({ ok: true, message: msg });
    announce(msg);
  };

  const handleRollback = (recId, versionNumber) => {
    const target = records.find((r) => r.id === recId);
    if (!target) return;
    const res = createRollbackDraft(target, versionNumber, {
      roleId: activeRole,
      actorHandle: ROLE_DEFINITIONS[activeRole].handle,
      referenceDate: CATALOGUE_META.referenceDate,
    });
    if (!res.ok) {
      setStatusFeedback({ ok: false, message: res.error });
      announce(res.error);
      return;
    }
    replaceRecord(res.record);
    setActiveTab('workbench');
    const msg = `Opened non-destructive rollback draft from v${versionNumber} on ${recId}.`;
    setStatusFeedback({ ok: true, message: msg });
    announce(msg);
  };

  const handleUpdateConfig = (tierId, patch) => {
    const res = updateJurisdictionConfig(configs, tierId, patch, { roleId: activeRole });
    if (!res.ok) {
      setConfigFeedback({ ok: false, message: res.error });
      announce(res.error);
      return;
    }
    setConfigs(res.configs);
    const msg = `Updated ${tierId} jurisdiction configuration.`;
    setConfigFeedback({ ok: true, message: msg });
    announce(msg);
  };

  const handleResetConfigs = () => {
    setConfigs(JSON.parse(JSON.stringify(DEFAULT_JURISDICTION_CONFIGS)));
    setConfigFeedback({ ok: true, message: 'Jurisdiction configurations reset to defaults.' });
    announce('Jurisdiction policies reset.');
  };

  const handleCreateDraft = (input) => {
    const res = createCatalogueDraftEntry(input, {
      roleId: activeRole,
      actorHandle: ROLE_DEFINITIONS[activeRole].handle,
      referenceDate: CATALOGUE_META.referenceDate,
      existingCount: records.length,
    });
    if (!res.ok) {
      setDraftFeedback({ ok: false, message: res.error });
      announce(res.error);
      return;
    }
    setRecords((prev) => [res.record, ...prev]);
    setSelectedRecordId(res.record.id);
    const msg = `Created draft entry ${res.record.id}. Switch to Authority & Review to verify.`;
    setDraftFeedback({ ok: true, message: msg });
    announce(msg);
  };

  const handleTabKeyDown = (e, idx) => {
    let nextIdx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_KEYS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = TAB_KEYS.length - 1;
    else return;
    e.preventDefault();
    const nextKey = TAB_KEYS[nextIdx];
    setActiveTab(nextKey);
    tabRefs.current[nextKey]?.focus();
  };

  return (
    <main className={`parc-root${compactPrint ? ' parc-root--compact' : ''}`}>
      <div className="parc-sr-only" aria-live="polite">
        {announcement}
      </div>

      <StandardPageHeader
        eyebrow={t.eyebrow}
        badgeText={t.badge}
        badgeType="accent"
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Public Authority Records Catalogue' },
        ]}
        title={t.title}
        subtitle={t.subtitle}
      >
        <StatusBadge label={`Rule Version: ${CATALOGUE_META.ruleVersion}`} tone="neutral" />
        <StatusBadge label={`Last Verified Ref: ${CATALOGUE_META.referenceDate}`} tone="neutral" />
      </StandardPageHeader>

      <section className="parc-scope-banner" aria-label="Scope boundary notice">
        <h2>{t.scopeBannerTitle}</h2>
        <p>{t.scopeBannerBody}</p>
      </section>

      {isOffline && (
        <div className="parc-inline-alert parc-inline-alert--warning" role="status">
          {t.offlineNotice}
        </div>
      )}

      <section className="parc-controls-bar" aria-label="Workspace controls">
        <div className="parc-field">
          <label htmlFor="parc-role-select">{t.roleLabel}</label>
          <select
            id="parc-role-select"
            value={activeRole}
            onChange={(e) => {
              setActiveRole(e.target.value);
              setStatusFeedback(null);
              setConfigFeedback(null);
            }}
          >
            {ROLE_LIST.map((role) => (
              <option key={role.id} value={role.id}>
                {role.label} ({role.handle})
              </option>
            ))}
          </select>
        </div>
        <div className="parc-field">
          <label htmlFor="parc-lang-select">{t.languageLabel}</label>
          <select
            id="parc-lang-select"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी (Hindi)</option>
          </select>
        </div>
        <div className="parc-btn-group">
          <button
            type="button"
            className="parc-btn parc-btn--secondary"
            aria-pressed={compactPrint}
            onClick={() => setCompactPrint((prev) => !prev)}
          >
            {t.compactPrint}
          </button>
          <button
            type="button"
            className="parc-btn parc-btn--secondary"
            onClick={handleResetWorkspace}
          >
            {t.resetWorkspace}
          </button>
        </div>
      </section>

      <section className="parc-consent-bar" aria-label={t.privacyTitle}>
        <div>
          <strong>{t.privacyTitle}:</strong> {t.privacyHint}
        </div>
        <div className="parc-btn-group">
          {consentAccepted ? (
            <>
              <StatusBadge label={t.consentEnabled} tone="success" />
              <button
                type="button"
                className="parc-btn parc-btn--secondary"
                onClick={handleWithdrawConsent}
              >
                {t.consentWithdraw}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="parc-btn parc-btn--primary"
              onClick={handleEnableConsent}
            >
              {t.consentEnable}
            </button>
          )}
        </div>
      </section>

      <div className="parc-tablist" role="tablist" aria-label="Records catalogue sections">
        {TAB_KEYS.map((key, idx) => (
          <button
            key={key}
            ref={(el) => {
              tabRefs.current[key] = el;
            }}
            id={`parc-tab-${key}`}
            type="button"
            role="tab"
            aria-selected={activeTab === key}
            aria-controls={`parc-panel-${key}`}
            tabIndex={activeTab === key ? 0 : -1}
            className={`parc-tab${activeTab === key ? ' parc-tab--active' : ''}`}
            onClick={() => setActiveTab(key)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {t.tabs[key]}
          </button>
        ))}
      </div>

      <div
        id={`parc-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`parc-tab-${activeTab}`}
        className="parc-tabpanel"
      >
        {uiStatus === 'loading' ? (
          <LoadingState
            title="Loading records catalogue"
            message="Preparing local authority mappings and provenance metadata..."
          />
        ) : uiStatus === 'error' ? (
          <ErrorState
            title="Unable to display catalogue"
            message={uiError || 'An unexpected local state error occurred.'}
            onRetry={() => {
              setUiError('');
              setUiStatus('ready');
            }}
          />
        ) : records.length === 0 ? (
          <EmptyState
            title="Catalogue is empty"
            message="Restore default records or add a new draft entry."
            actionLabel={t.resetWorkspace}
            onAction={handleResetWorkspace}
          />
        ) : (
          <>
            {activeTab === 'catalogue' && (
              <CatalogueExplorerPanel
                records={records}
                configs={configs}
                selectedRecordId={selectedRecordId}
                onSelectRecord={setSelectedRecordId}
                onOpenWorkbench={() => setActiveTab('workbench')}
                filters={filters}
                onFiltersChange={setFilters}
              />
            )}
            {activeTab === 'workbench' && (
              <RecordDetailAndGovernancePanel
                record={selectedRecord}
                configs={configs}
                activeRole={activeRole}
                onApproveGate={handleApproveGate}
                onTransition={handleTransition}
                onRaiseAmbiguity={handleRaiseAmbiguity}
                onResolveAmbiguity={handleResolveAmbiguity}
                statusFeedback={statusFeedback}
              />
            )}
            {activeTab === 'versions' && (
              <VersionHistoryPanel
                record={selectedRecord}
                activeRole={activeRole}
                onRollback={handleRollback}
              />
            )}
            {activeTab === 'config' && (
              <JurisdictionAndRolesPanel
                configs={configs}
                activeRole={activeRole}
                onUpdateConfig={handleUpdateConfig}
                onResetConfigs={handleResetConfigs}
                configFeedback={configFeedback}
              />
            )}
            {activeTab === 'intake' && (
              <NewEntryAndCorrectionPanel
                onCreateDraft={handleCreateDraft}
                draftFeedback={draftFeedback}
                records={records}
              />
            )}
            {activeTab === 'glossary' && <GlossaryPanel />}
          </>
        )}
      </div>
    </main>
  );
}
