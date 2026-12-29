/**
 * @file LegalAidApplicationOrganiser.jsx
 * @description Responsive, accessible, privacy-by-design Legal Aid Application
 * Readiness and Case Document Organiser (#7505). Informational guidance and
 * local preparation only — never collects credentials, accepts file uploads,
 * or issues official legal aid decisions.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  AUTHORITY_TIERS,
  JURISDICTION_PROFILES,
  MATTER_TYPES,
  ORGANISER_META,
  SECTION_12_CATEGORIES,
  USER_ROLES,
} from './catalog.js';
import {
  appendRevisionEntry,
  buildDocumentOrganiserSlots,
  buildExportJson,
  buildExportText,
  computeStageProgress,
  createAmbiguityItem,
  createCustomDocumentSlot,
  resolveAuthorityContext,
  updateAmbiguityResolution,
  validateDraftPrivacy,
} from './engine.js';
import {
  AmbiguityReviewPanel,
  CorrectionReportPanel,
  DocumentOrganiserPanel,
  GlossaryPanel,
  ProvenanceBox,
  RolesAndAuthorityPanel,
  SourcesPanel,
  VersionHistoryPanel,
} from './OrganiserPanels.jsx';
import {
  clearOrganiserState,
  loadOrganiserState,
  saveOrganiserState,
} from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'workflow',
  'organiser',
  'ambiguity',
  'roles',
  'history',
  'sources',
  'correction',
  'glossary',
];

function downloadTextFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function LegalAidApplicationOrganiser({ initialViewState = 'ready' }) {
  const savedInitial = useMemo(() => loadOrganiserState(), []);

  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('workflow');
  const [viewState, setViewState] = useState(initialViewState);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );

  const [jurisdictionId, setJurisdictionId] = useState(
    savedInitial?.jurisdictionId || 'national_central'
  );
  const [tierId, setTierId] = useState(savedInitial?.tierId || 'district');
  const [activeRoleId, setActiveRoleId] = useState(
    savedInitial?.activeRoleId || 'applicant'
  );
  const [categoryId, setCategoryId] = useState(savedInitial?.categoryId || 'unsure');
  const [matterTypeId, setMatterTypeId] = useState(
    savedInitial?.matterTypeId || 'civil_property'
  );
  const [activeStageId, setActiveStageId] = useState(
    savedInitial?.stageId || 'stage-intake'
  );
  const [slotStates, setSlotStates] = useState(savedInitial?.slotStates || {});
  const [customSlots, setCustomSlots] = useState(savedInitial?.customSlots || []);
  const [ambiguityItems, setAmbiguityItems] = useState(
    savedInitial?.ambiguityItems || []
  );
  const [revisionLog, setRevisionLog] = useState(savedInitial?.revisionLog || []);
  const [generalNotes, setGeneralNotes] = useState(savedInitial?.generalNotes || '');
  const [consentGiven, setConsentGiven] = useState(
    Boolean(savedInitial?.consentGiven)
  );
  const [storageMessage, setStorageMessage] = useState('');
  const [prefillSlotId, setPrefillSlotId] = useState('');

  const tabRefs = useRef({});
  const copy = getCopy(lang);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const context = useMemo(
    () =>
      resolveAuthorityContext({
        jurisdictionId,
        tierId,
        categoryId,
        matterTypeId,
        referenceDate: ORGANISER_META.referenceDate,
      }),
    [jurisdictionId, tierId, categoryId, matterTypeId]
  );

  const organiser = useMemo(
    () =>
      buildDocumentOrganiserSlots({
        categoryId,
        matterTypeId,
        slotStates,
        customSlots,
      }),
    [categoryId, matterTypeId, slotStates, customSlots]
  );

  const stageProgress = useMemo(
    () =>
      computeStageProgress({
        activeStageId,
        readinessStats: organiser.stats,
        ambiguityItems,
        consentGiven,
      }),
    [activeStageId, organiser.stats, ambiguityItems, consentGiven]
  );

  const privacyCheck = useMemo(
    () => validateDraftPrivacy({ generalNotes }),
    [generalNotes]
  );

  function recordRevision(changeType, summary) {
    setRevisionLog((prev) =>
      appendRevisionEntry(prev, {
        authorRoleId: activeRoleId,
        changeType,
        summary,
      })
    );
  }

  function handleUpdateSlot(slotId, patch) {
    setSlotStates((prev) => ({
      ...prev,
      [slotId]: {
        ...(prev[slotId] || {}),
        ...patch,
      },
    }));
    if (patch.status) {
      recordRevision('slot_status_update', `Updated slot ${slotId} status to ${patch.status}.`);
    }
  }

  function handleAddCustomSlot(input) {
    const existingIds = [
      ...organiser.slots.map((s) => s.id),
      ...customSlots.map((s) => s.id),
    ];
    const res = createCustomDocumentSlot(input, existingIds);
    if (!res.ok) return res;
    setCustomSlots((prev) => [...prev, res.slot]);
    recordRevision('custom_slot_added', `Added metadata-only slot: ${res.slot.title}`);
    return res;
  }

  function handleRemoveCustomSlot(slotId) {
    setCustomSlots((prev) => prev.filter((s) => s.id !== slotId));
    setSlotStates((prev) => {
      const next = { ...prev };
      delete next[slotId];
      return next;
    });
    recordRevision('custom_slot_removed', `Removed custom slot ${slotId}.`);
  }

  function handleFlagFromSlot(slot) {
    setPrefillSlotId(slot.id);
    setActiveStageId('stage-ambiguity');
    setActiveTab('ambiguity');
  }

  function handleAddAmbiguity(input) {
    const res = createAmbiguityItem(input, ambiguityItems);
    if (!res.ok) return res;
    setAmbiguityItems((prev) => [...prev, res.item]);
    setPrefillSlotId('');
    recordRevision('ambiguity_flagged', `Flagged ${res.item.severity} ambiguity (${res.item.category}).`);
    return res;
  }

  function handleUpdateResolution(itemId, payload) {
    const target = ambiguityItems.find((item) => item.id === itemId);
    const res = updateAmbiguityResolution(target, payload);
    if (!res.ok) return res;
    setAmbiguityItems((prev) =>
      prev.map((item) => (item.id === itemId ? res.item : item))
    );
    recordRevision(
      'ambiguity_reviewed',
      `Set ambiguity ${itemId} to ${res.item.resolutionState} (advisory only).`
    );
    return res;
  }

  function handleSaveDraft() {
    const result = saveOrganiserState(
      {
        jurisdictionId,
        tierId,
        activeRoleId,
        categoryId,
        matterTypeId,
        stageId: activeStageId,
        slotStates,
        customSlots,
        ambiguityItems,
        revisionLog,
        generalNotes,
      },
      { consentGiven }
    );
    if (!result.saved) {
      setStorageMessage('Consent required before saving locally. Zero bytes written.');
      return;
    }
    const redactionNote =
      result.redactedFields.length > 0
        ? ` Auto-redacted: ${result.redactedFields.length} field(s).`
        : '';
    setStorageMessage(
      `Saved redacted draft to ${result.storageMode}.${redactionNote}`
    );
  }

  function handleClearDraft() {
    clearOrganiserState();
    setConsentGiven(false);
    setSlotStates({});
    setCustomSlots([]);
    setAmbiguityItems([]);
    setRevisionLog([]);
    setGeneralNotes('');
    setStorageMessage('Local data purged and consent cleared.');
  }

  function handleTabKeyDown(e, currentIndex) {
    let nextIndex = null;
    if (e.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_KEYS.length;
    else if (e.key === 'ArrowLeft')
      nextIndex = (currentIndex - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = TAB_KEYS.length - 1;

    if (nextIndex !== null) {
      e.preventDefault();
      const nextKey = TAB_KEYS[nextIndex];
      setActiveTab(nextKey);
      tabRefs.current[nextKey]?.focus();
    }
  }

  return (
    <div className="lao-shell">
      <a href="#lao-main-panel" className="lao-skip-link">
        {copy.common.skipLink}
      </a>

      <div className="lao-container">
        <StandardPageHeader
          eyebrow={copy.header.eyebrow}
          title={copy.header.title}
          subtitle={copy.header.subtitle}
          badgeText={copy.header.badge}
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Legal Aid Readiness Organiser' },
          ]}
        >
          <div className="lao-header-controls">
            <label className="lao-inline-label">
              {copy.header.languageLabel}{' '}
              <select value={lang} onChange={(e) => setLang(e.target.value)}>
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="lao-inline-label">
              {copy.header.roleLabel}{' '}
              <select
                value={activeRoleId}
                onChange={(e) => setActiveRoleId(e.target.value)}
              >
                {USER_ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </StandardPageHeader>

        {!isOnline && (
          <div className="lao-alert lao-alert--warn" role="status" aria-live="polite">
            {copy.common.offlineBanner}
          </div>
        )}

        <div className="lao-disclaimer" role="note">
          <strong>[INFO ONLY]</strong> {copy.common.disclaimerBanner}
        </div>

        <nav className="lao-tablist" role="tablist" aria-label="Legal aid organiser sections">
          {TAB_KEYS.map((key, idx) => {
            const selected = activeTab === key;
            return (
              <button
                key={key}
                ref={(el) => {
                  tabRefs.current[key] = el;
                }}
                id={`lao-tab-${key}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls="lao-main-panel"
                tabIndex={selected ? 0 : -1}
                className={`lao-tab${selected ? ' lao-tab--active' : ''}`}
                onClick={() => setActiveTab(key)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {copy.tabs[key]}
              </button>
            );
          })}
        </nav>

        <main id="lao-main-panel" role="tabpanel" aria-labelledby={`lao-tab-${activeTab}`}>
          {viewState === 'loading' && (
            <LoadingState
              title={copy.common.loadingTitle}
              message={copy.common.loadingMsg}
            />
          )}

          {viewState === 'empty' && (
            <EmptyState
              title={copy.common.emptyTitle}
              message={copy.common.emptyMsg}
              actionLabel={copy.common.retryBtn}
              onAction={() => setViewState('ready')}
            />
          )}

          {viewState === 'error' && (
            <ErrorState
              title={copy.common.errorTitle}
              message={copy.common.errorMsg}
              retryLabel={copy.common.retryBtn}
              onRetry={() => setViewState('ready')}
            />
          )}

          {viewState === 'ready' && (
            <>
              {activeTab === 'workflow' && (
                <section className="lao-panel" aria-labelledby="lao-workflow-heading">
                  <h2 id="lao-workflow-heading">Jurisdiction Routing, Section 12 Pre-Check & Workflow Stages</h2>

                  <div className="lao-form-grid">
                    <label className="lao-field">
                      <span>State / UT Jurisdiction</span>
                      <select
                        value={jurisdictionId}
                        onChange={(e) => {
                          setJurisdictionId(e.target.value);
                          recordRevision('jurisdiction_changed', `Selected jurisdiction ${e.target.value}.`);
                        }}
                      >
                        {JURISDICTION_PROFILES.map((j) => (
                          <option key={j.id} value={j.id}>
                            {j.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="lao-field">
                      <span>Authority Tier</span>
                      <select value={tierId} onChange={(e) => setTierId(e.target.value)}>
                        {AUTHORITY_TIERS.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="lao-field">
                      <span>Section 12 Eligibility Category</span>
                      <select
                        value={categoryId}
                        onChange={(e) => setCategoryId(e.target.value)}
                      >
                        {SECTION_12_CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="lao-field">
                      <span>Broad Legal Matter Type</span>
                      <select
                        value={matterTypeId}
                        onChange={(e) => setMatterTypeId(e.target.value)}
                      >
                        {MATTER_TYPES.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="lao-routing-card">
                    <h3>Competent Official Authority (External Submission Only)</h3>
                    <p>
                      <strong>{context.competentAuthority}</strong> — {context.tier.statutoryBasis}
                    </p>
                    <p>{context.category.note}</p>
                    <p className="lao-muted">{context.jurisdiction.incomeRuleNote}</p>
                    <p className="lao-muted">{context.jurisdiction.affidavitNote}</p>
                  </div>

                  {context.warnings.length > 0 && (
                    <div className="lao-alert lao-alert--warn" role="status" aria-live="polite">
                      <h3>Uncertainty & Urgency Warnings</h3>
                      <ul>
                        {context.warnings.map((w, idx) => (
                          <li key={idx}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <ProvenanceBox
                    source={context.primarySource}
                    status={context.sourceStatus}
                    copy={copy}
                  />

                  <h3>7-Stage Readiness Lifecycle</h3>
                  <ol className="lao-stage-list">
                    {stageProgress.map((stage) => (
                      <li
                        key={stage.id}
                        className={`lao-stage-card lao-stage-card--${stage.status}`}
                      >
                        <div className="lao-slot-card__top">
                          <button
                            type="button"
                            className="lao-stage-btn"
                            onClick={() => setActiveStageId(stage.id)}
                          >
                            {stage.order}. {stage.title}
                          </button>
                          <span className="lao-badge lao-badge--demo">
                            [{stage.status.toUpperCase()}]
                          </span>
                        </div>
                        <p>{stage.summary}</p>
                        <p className="lao-muted">
                          <strong>Exit criteria:</strong> {stage.exitCriteria} |{' '}
                          <strong>Boundary:</strong> {stage.officialBoundary}
                        </p>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {activeTab === 'organiser' && (
                <DocumentOrganiserPanel
                  organiser={organiser}
                  onUpdateSlot={handleUpdateSlot}
                  onAddCustomSlot={handleAddCustomSlot}
                  onRemoveCustomSlot={handleRemoveCustomSlot}
                  onFlagFromSlot={handleFlagFromSlot}
                />
              )}

              {activeTab === 'ambiguity' && (
                <AmbiguityReviewPanel
                  activeRoleId={activeRoleId}
                  ambiguityItems={ambiguityItems}
                  slots={organiser.slots}
                  prefillSlotId={prefillSlotId}
                  onAddAmbiguity={handleAddAmbiguity}
                  onUpdateResolution={handleUpdateResolution}
                />
              )}

              {activeTab === 'roles' && <RolesAndAuthorityPanel />}

              {activeTab === 'history' && (
                <VersionHistoryPanel revisionLog={revisionLog} />
              )}

              {activeTab === 'sources' && (
                <SourcesPanel referenceDate={ORGANISER_META.referenceDate} />
              )}

              {activeTab === 'correction' && (
                <CorrectionReportPanel jurisdictionId={jurisdictionId} />
              )}

              {activeTab === 'glossary' && <GlossaryPanel />}

              <section className="lao-panel lao-privacy-panel" aria-labelledby="lao-privacy-heading">
                <h2 id="lao-privacy-heading">{copy.common.privacyHeading}</h2>
                <p className="lao-muted">{copy.common.privacyHint}</p>

                <label className="lao-field">
                  <span>General preparation notes (redacted before save or export)</span>
                  <textarea
                    rows={2}
                    value={generalNotes}
                    onChange={(e) => setGeneralNotes(e.target.value)}
                    placeholder="Questions to ask the DLSA Front Office..."
                  />
                </label>

                {privacyCheck.hasWarnings && (
                  <div className="lao-alert lao-alert--error" role="alert">
                    <ul>
                      {privacyCheck.warnings.map((w, idx) => (
                        <li key={idx}>{w.message}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <label className="lao-checkbox">
                  <input
                    type="checkbox"
                    checked={consentGiven}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setConsentGiven(next);
                      if (!next) {
                        clearOrganiserState();
                        setStorageMessage('Consent withdrawn — local saved copy cleared.');
                      }
                    }}
                  />
                  <span>{copy.common.consentLabel}</span>
                </label>

                <div className="lao-slot-actions">
                  <button
                    type="button"
                    className="lao-btn lao-btn--primary"
                    onClick={handleSaveDraft}
                  >
                    {copy.common.saveBtn}
                  </button>
                  <button
                    type="button"
                    className="lao-btn lao-btn--secondary"
                    onClick={() =>
                      downloadTextFile(
                        'legal-aid-readiness-packet.txt',
                        buildExportText({
                          context,
                          organiser,
                          ambiguityItems,
                          generalNotes,
                        }),
                        'text/plain;charset=utf-8'
                      )
                    }
                  >
                    {copy.common.exportTxtBtn}
                  </button>
                  <button
                    type="button"
                    className="lao-btn lao-btn--secondary"
                    onClick={() =>
                      downloadTextFile(
                        'legal-aid-readiness-packet.json',
                        buildExportJson({
                          context,
                          organiser,
                          ambiguityItems,
                          revisionLog,
                          generalNotes,
                        }),
                        'application/json;charset=utf-8'
                      )
                    }
                  >
                    {copy.common.exportJsonBtn}
                  </button>
                  <button
                    type="button"
                    className="lao-btn lao-btn--secondary"
                    onClick={() => {
                      if (typeof window !== 'undefined' && window.print) window.print();
                    }}
                  >
                    {copy.common.printBtn}
                  </button>
                  <button
                    type="button"
                    className="lao-btn lao-btn--danger"
                    onClick={handleClearDraft}
                  >
                    {copy.common.clearBtn}
                  </button>
                </div>

                {storageMessage && (
                  <p className="lao-note" role="status" aria-live="polite">
                    {storageMessage}
                  </p>
                )}
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
