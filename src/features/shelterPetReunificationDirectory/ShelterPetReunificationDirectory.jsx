import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  CATALOG_REFERENCE_DATE,
  OFFICIAL_HELPLINES,
  OFFICIAL_SOURCES,
  PROVIDER_DIRECTORY,
  PROVIDER_TYPE_META,
  SPECIES_LABELS,
  STATES_UT,
  VERIFICATION_TIER_META,
} from './catalog.js';
import {
  buildChecklistExport,
  computeDirectoryHealth,
  filterProviders,
} from './engine.js';
import { clearDraft, loadDraft, saveDraft } from './storage.js';
import { SUPPORTED_LANGUAGES, t } from './translations.js';
import {
  AuthoritiesPanel,
  ChecklistPanel,
  CommunityReportPanel,
  GlossaryAndPrivacyPanel,
  ProviderCard,
  ReunificationAndBoardingPanel,
} from './DirectoryPanels.jsx';
import './workspace.css';

const TAB_ORDER = [
  'directory',
  'reunification',
  'checklist',
  'authorities',
  'report',
  'glossary',
];

function triggerDownload(content, filename, mimeType) {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function ShelterPetReunificationDirectory({ initialState = 'ready' } = {}) {
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('directory');
  const [viewState, setViewState] = useState(initialState);
  const [compactPrint, setCompactPrint] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  );

  // Opt-in local persistence (disabled by default)
  const initialDraft = useMemo(() => loadDraft(), []);
  const [consent, setConsent] = useState(Boolean(initialDraft?.consent));
  const [checkedIds, setCheckedIds] = useState(
    Array.isArray(initialDraft?.checkedIds) ? initialDraft.checkedIds : [],
  );
  const [checklistNote, setChecklistNote] = useState(initialDraft?.checklistNote || '');
  const [storageStatus, setStorageStatus] = useState('');

  // Directory filters
  const [stateId, setStateId] = useState('all');
  const [includeNational, setIncludeNational] = useState(true);
  const [verificationTier, setVerificationTier] = useState('all');
  const [providerType, setProviderType] = useState('all');
  const [species, setSpecies] = useState('all');
  const [freshnessState, setFreshnessState] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const tabRefs = useRef({});
  const labels = t(lang);
  const langMeta = SUPPORTED_LANGUAGES.find((entry) => entry.code === lang) || SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (!consent) return;
    saveDraft({ checkedIds, checklistNote }, { consent: true });
  }, [consent, checkedIds, checklistNote]);

  const filteredProviders = useMemo(
    () =>
      filterProviders(
        PROVIDER_DIRECTORY,
        {
          stateId,
          includeNational,
          verificationTier,
          providerType,
          species,
          freshnessState,
          searchQuery,
        },
        CATALOG_REFERENCE_DATE,
      ),
    [stateId, includeNational, verificationTier, providerType, species, freshnessState, searchQuery],
  );

  const health = useMemo(
    () => computeDirectoryHealth(PROVIDER_DIRECTORY, CATALOG_REFERENCE_DATE),
    [],
  );

  const handleEnableConsent = () => {
    setConsent(true);
    const res = saveDraft({ checkedIds, checklistNote }, { consent: true });
    setStorageStatus(
      res.storage === 'localStorage'
        ? 'Local saving enabled. Redacted data stays on this device only.'
        : 'LocalStorage unavailable; keeping redacted data in memory only.',
    );
  };

  const handleDisableConsent = () => {
    setConsent(false);
    clearDraft();
    setStorageStatus('Local saving disabled and stored browser data wiped.');
  };

  const handleToggleChecklist = (itemId) => {
    setCheckedIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    );
  };

  const handleClearFilters = () => {
    setStateId('all');
    setIncludeNational(true);
    setVerificationTier('all');
    setProviderType('all');
    setSpecies('all');
    setFreshnessState('all');
    setSearchQuery('');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_ORDER.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_ORDER.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = TAB_ORDER[nextIndex];
    setActiveTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  };

  return (
    <main
      className={`sprd-page${compactPrint ? ' sprd-page--print' : ''}`}
      lang={langMeta.htmlLang}
    >
      <a href="#sprd-main-content" className="sprd-skip-link">
        {labels.skipToContent}
      </a>

      <div className="sprd-container">
        <StandardPageHeader
          eyebrow={labels.eyebrow}
          title={labels.title}
          subtitle={labels.subtitle}
          badgeText="Issue #8093"
          badgeType="accent"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Shelter Pet Accommodation & Reunification' },
          ]}
        >
          <div className="sprd-toolbar" role="group" aria-label="Language and layout controls">
            <div className="sprd-lang-switch" role="group" aria-label="Select language">
              {SUPPORTED_LANGUAGES.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  className={`sprd-btn sprd-btn--sm${lang === item.code ? ' sprd-btn--active' : ''}`}
                  aria-pressed={lang === item.code}
                  onClick={() => setLang(item.code)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="sprd-btn sprd-btn--sm"
              aria-pressed={compactPrint}
              onClick={() => setCompactPrint((prev) => !prev)}
            >
              {compactPrint ? labels.printStandard : labels.printCompact}
            </button>
          </div>
        </StandardPageHeader>

        {!isOnline && (
          <div className="sprd-callout sprd-callout--warn" role="status" aria-live="polite">
            {labels.offlineBanner}
          </div>
        )}

        <div className="sprd-notice-grid">
          <aside className="sprd-callout sprd-callout--scope" aria-label={labels.scopeNoticeTitle}>
            <strong>{labels.scopeNoticeTitle}:</strong> {labels.scopeNoticeBody}
          </aside>
          <aside className="sprd-callout sprd-callout--privacy" aria-label={labels.privacyGuardTitle}>
            <strong>{labels.privacyGuardTitle}:</strong> {labels.privacyGuardBody}
          </aside>
        </div>

        <section className="sprd-card sprd-helplines" aria-label={labels.emergencyHeading}>
          <h2>{labels.emergencyHeading}</h2>
          <div className="sprd-helpline-grid">
            {OFFICIAL_HELPLINES.map((line) => (
              <div key={line.id} className="sprd-helpline-card">
                <strong className="sprd-helpline-num">{line.number}</strong>
                <span className="sprd-helpline-label">{line.label}</span>
                <p className="sprd-detail-sub">{line.note}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="sprd-card sprd-consent-bar" aria-label={labels.consentTitle}>
          <div>
            <strong>{labels.consentTitle}</strong>
            <p className="sprd-detail-sub">{labels.consentBody}</p>
            <p className="sprd-detail-sub">
              <em>{consent ? labels.storageLocalNote : labels.storageMemoryNote}</em>
              {storageStatus ? ` — ${storageStatus}` : ''}
            </p>
          </div>
          <div className="sprd-actions">
            {!consent ? (
              <button type="button" className="sprd-btn sprd-btn--primary" onClick={handleEnableConsent}>
                {labels.consentEnable}
              </button>
            ) : (
              <button type="button" className="sprd-btn" onClick={handleDisableConsent}>
                {labels.consentDisable}
              </button>
            )}
          </div>
        </section>

        <nav className="sprd-tabs" role="tablist" aria-label="Directory sections">
          {TAB_ORDER.map((tabId, idx) => {
            const isSelected = activeTab === tabId;
            return (
              <button
                key={tabId}
                ref={(el) => {
                  tabRefs.current[tabId] = el;
                }}
                id={`sprd-tab-${tabId}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`sprd-panel-${tabId}`}
                tabIndex={isSelected ? 0 : -1}
                className={`sprd-tab${isSelected ? ' sprd-tab--active' : ''}`}
                onClick={() => setActiveTab(tabId)}
                onKeyDown={(event) => handleTabKeyDown(event, idx)}
              >
                {labels.tabs[tabId]}
              </button>
            );
          })}
        </nav>

        <div
          id="sprd-main-content"
          tabIndex={-1}
          className="sprd-main-panel"
        >
          {viewState === 'loading' && (
            <LoadingState title={labels.loadingTitle} message={labels.loadingMessage} />
          )}

          {viewState === 'error' && (
            <ErrorState
              title={labels.errorTitle}
              message={labels.errorMessage}
              onRetry={() => setViewState('ready')}
            />
          )}

          {viewState === 'ready' && activeTab === 'directory' && (
            <section
              id="sprd-panel-directory"
              role="tabpanel"
              aria-labelledby="sprd-tab-directory"
              className="sprd-stack"
            >
              <div className="sprd-stats-row" aria-label="Directory verification summary">
                <div className="sprd-stat">
                  <strong>{health.total}</strong>
                  <span>Total entries</span>
                </div>
                <div className="sprd-stat">
                  <strong>{health.official}</strong>
                  <span>[OFFICIAL]</span>
                </div>
                <div className="sprd-stat">
                  <strong>{health.demo}</strong>
                  <span>[DEMO]</span>
                </div>
                <div className="sprd-stat sprd-stat--warn">
                  <strong>{health.unconfirmed}</strong>
                  <span>[UNCONFIRMED]</span>
                </div>
                <div className="sprd-stat">
                  <strong>{health.outdated}</strong>
                  <span>[OUTDATED]</span>
                </div>
              </div>

              <div className="sprd-card sprd-stack">
                <div className="sprd-form-grid">
                  <label className="sprd-field">
                    <span>{labels.filterLabels.state}</span>
                    <select value={stateId} onChange={(e) => setStateId(e.target.value)}>
                      <option value="all">{labels.filterLabels.allStates}</option>
                      {STATES_UT.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="sprd-field">
                    <span>{labels.filterLabels.tier}</span>
                    <select
                      value={verificationTier}
                      onChange={(e) => setVerificationTier(e.target.value)}
                    >
                      <option value="all">{labels.filterLabels.allTiers}</option>
                      {Object.values(VERIFICATION_TIER_META).map((tier) => (
                        <option key={tier.id} value={tier.id}>
                          {tier.code} {tier.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="sprd-field">
                    <span>{labels.filterLabels.providerType}</span>
                    <select value={providerType} onChange={(e) => setProviderType(e.target.value)}>
                      <option value="all">{labels.filterLabels.allTypes}</option>
                      {Object.values(PROVIDER_TYPE_META).map((pt) => (
                        <option key={pt.id} value={pt.id}>
                          {pt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="sprd-field">
                    <span>{labels.filterLabels.species}</span>
                    <select value={species} onChange={(e) => setSpecies(e.target.value)}>
                      <option value="all">{labels.filterLabels.allSpecies}</option>
                      {Object.entries(SPECIES_LABELS).map(([id, label]) => (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="sprd-field">
                    <span>{labels.filterLabels.freshness}</span>
                    <select
                      value={freshnessState}
                      onChange={(e) => setFreshnessState(e.target.value)}
                    >
                      <option value="all">{labels.filterLabels.allFreshness}</option>
                      <option value="verified">Verified within 180 days</option>
                      <option value="outdated">Outdated (&gt;180 days)</option>
                      <option value="conflicting">Conflicting</option>
                      <option value="incomplete">Incomplete</option>
                    </select>
                  </label>

                  <label className="sprd-field">
                    <span>{labels.filterLabels.search}</span>
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={labels.filterLabels.searchPlaceholder}
                    />
                  </label>
                </div>

                {stateId !== 'all' && stateId !== 'all_india' && (
                  <label className="sprd-checkbox">
                    <input
                      type="checkbox"
                      checked={includeNational}
                      onChange={(e) => setIncludeNational(e.target.checked)}
                    />
                    <span>Include national animal welfare authorities (AWBI / DAHD 1962)</span>
                  </label>
                )}

                <div className="sprd-result-bar">
                  <span role="status" aria-live="polite">
                    <strong>{filteredProviders.length}</strong> matching entries · Reference date:{' '}
                    {CATALOG_REFERENCE_DATE}
                  </span>
                  <button type="button" className="sprd-btn sprd-btn--sm" onClick={handleClearFilters}>
                    {labels.clearFilters}
                  </button>
                </div>

                <p className="sprd-detail-sub">{labels.tierDisclaimerUnconfirmed}</p>
              </div>

              {filteredProviders.length === 0 ? (
                <EmptyState
                  title={labels.emptyTitle}
                  message={labels.emptyMessage}
                  actionLabel={labels.clearFilters}
                  onAction={handleClearFilters}
                />
              ) : (
                <div className="sprd-provider-list">
                  {filteredProviders.map((provider) => (
                    <ProviderCard key={provider.id} provider={provider} isOnline={isOnline} />
                  ))}
                </div>
              )}
            </section>
          )}

          {viewState === 'ready' && activeTab === 'reunification' && (
            <div
              id="sprd-panel-reunification"
              role="tabpanel"
              aria-labelledby="sprd-tab-reunification"
            >
              <ReunificationAndBoardingPanel labels={labels} />
            </div>
          )}

          {viewState === 'ready' && activeTab === 'checklist' && (
            <div
              id="sprd-panel-checklist"
              role="tabpanel"
              aria-labelledby="sprd-tab-checklist"
            >
              <ChecklistPanel
                checkedIds={checkedIds}
                onToggle={handleToggleChecklist}
                note={checklistNote}
                onNoteChange={setChecklistNote}
                onExportTxt={() =>
                  triggerDownload(
                    buildChecklistExport({ lang, checkedIds, note: checklistNote }, 'txt'),
                    'shelter-pet-evacuation-checklist.txt',
                    'text/plain;charset=utf-8',
                  )
                }
                onExportJson={() =>
                  triggerDownload(
                    buildChecklistExport({ lang, checkedIds, note: checklistNote }, 'json'),
                    'shelter-pet-evacuation-checklist.json',
                    'application/json;charset=utf-8',
                  )
                }
              />
            </div>
          )}

          {viewState === 'ready' && activeTab === 'authorities' && (
            <div
              id="sprd-panel-authorities"
              role="tabpanel"
              aria-labelledby="sprd-tab-authorities"
            >
              <AuthoritiesPanel sources={OFFICIAL_SOURCES} labels={labels} isOnline={isOnline} />
            </div>
          )}

          {viewState === 'ready' && activeTab === 'report' && (
            <div id="sprd-panel-report" role="tabpanel" aria-labelledby="sprd-tab-report">
              <CommunityReportPanel
                labels={labels}
                onDownloadDraft={(draft) =>
                  triggerDownload(
                    JSON.stringify(draft, null, 2),
                    'unconfirmed-shelter-pet-report-draft.json',
                    'application/json;charset=utf-8',
                  )
                }
              />
            </div>
          )}

          {viewState === 'ready' && activeTab === 'glossary' && (
            <div id="sprd-panel-glossary" role="tabpanel" aria-labelledby="sprd-tab-glossary">
              <GlossaryAndPrivacyPanel />
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
