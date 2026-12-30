/**
 * @file RuralRationShopNavigator.jsx
 * @description Accessible, mobile-responsive, district-aware navigator for rural
 * fair-price-shop stock disclosures, responsible supply offices, evidence
 * checklists, statutory NFSA escalation stages, and privacy-safe complaint drafts.
 * Issue #7858.
 */

import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Info,
  MapPin,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import {
  EVIDENCE_CHECKLIST,
  ISSUE_CATEGORIES,
  NAVIGATOR_META,
  OFFICIAL_SOURCES,
  RURAL_SHOP_SNAPSHOTS,
} from './data.js';
import {
  buildComplaintDraft,
  evaluateEvidenceReadiness,
  filterChecklist,
  filterOfficialSources,
  filterShopSnapshots,
  getDistrictsForState,
  getStatesList,
  isSafeHttpsUrl,
  resolveEscalationLadder,
  resolveJurisdictionContext,
} from './engine.js';
import './workspace.css';

const TABS = [
  { id: 'disclosure', label: '1. Shop & Stock Check' },
  { id: 'evidence', label: '2. Evidence Checklist' },
  { id: 'offices', label: '3. Offices & Escalation' },
  { id: 'complaint', label: '4. Complaint Draft' },
  { id: 'sources', label: '5. Official Sources' },
];

const FRESHNESS_CLASS_MAP = {
  fresh: 'rrs-badge-fresh',
  aging: 'rrs-badge-aging',
  stale: 'rrs-badge-stale',
  missing: 'rrs-badge-missing',
  unavailable: 'rrs-badge-unavailable',
  incomplete: 'rrs-badge-incomplete',
  invalid: 'rrs-badge-stale',
};

const BOARD_STATE_LABEL = {
  displayed: 'Displayed',
  not_displayed: 'Not displayed / blank',
  unknown: 'Not recorded',
  missing: 'Missing snapshot',
};

function FreshnessBadge({ freshness }) {
  if (!freshness) return null;
  const cls = FRESHNESS_CLASS_MAP[freshness.status] || 'rrs-badge-missing';
  return (
    <span className={`rrs-badge ${cls}`} data-freshness={freshness.status}>
      {freshness.label}
    </span>
  );
}

function SafeGovLink({ url, label, className = 'rrs-source-link' }) {
  if (!isSafeHttpsUrl(url)) {
    return <span className="rrs-muted">Unverified or invalid URL omitted</span>;
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={className}>
      <span>{label || url}</span>
      <ExternalLink size={14} aria-hidden="true" />
    </a>
  );
}

export default function RuralRationShopNavigator({
  initialTab = 'disclosure',
  initialStateCode = '',
  initialDistrict = '',
  initialShopId = '',
  simulateLoadError = false,
  simulateLoading = false,
  referenceDate = NAVIGATOR_META.catalogReviewedAt,
}) {
  const tabRefs = useRef({});
  const safeInitialTab = TABS.some((t) => t.id === initialTab) ? initialTab : 'disclosure';

  const [activeTab, setActiveTab] = useState(safeInitialTab);
  const [loadFailed, setLoadFailed] = useState(Boolean(simulateLoadError));
  const [isLoading, setIsLoading] = useState(Boolean(simulateLoading));

  const [stateCode, setStateCode] = useState(initialStateCode);
  const [district, setDistrict] = useState(initialDistrict);
  const [customDistrict, setCustomDistrict] = useState('');
  const [shopId, setShopId] = useState(initialShopId);
  const [shopQuery, setShopQuery] = useState('');

  const [checklistQuery, setChecklistQuery] = useState('');
  const [checkedEvidence, setCheckedEvidence] = useState({});

  const [selectedEscalationId, setSelectedEscalationId] = useState('');

  const [formBlock, setFormBlock] = useState('');
  const [formFpsCode, setFormFpsCode] = useState('');
  const [formVisitDate, setFormVisitDate] = useState('');
  const [formIssueCategory, setFormIssueCategory] = useState('stock_unavailable');
  const [formBoardObserved, setFormBoardObserved] = useState('displayed_stale');
  const [formSummary, setFormSummary] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [draftResult, setDraftResult] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');

  const [sourceFilter, setSourceFilter] = useState('all');

  const states = useMemo(() => getStatesList(), []);
  const districts = useMemo(
    () => getDistrictsForState(stateCode, RURAL_SHOP_SNAPSHOTS),
    [stateCode],
  );

  const filteredShops = useMemo(() => {
    if (loadFailed) return [];
    return filterShopSnapshots(RURAL_SHOP_SNAPSHOTS, {
      stateCode,
      district,
      searchQuery: shopQuery,
    });
  }, [loadFailed, stateCode, district, shopQuery]);

  const effectiveDistrict = district || customDistrict;

  const context = useMemo(
    () =>
      resolveJurisdictionContext(
        {
          stateCode,
          district,
          shopId,
          customDistrict,
        },
        {
          shops: RURAL_SHOP_SNAPSHOTS,
          sources: OFFICIAL_SOURCES,
          now: referenceDate,
        },
      ),
    [stateCode, district, shopId, customDistrict, referenceDate],
  );

  const filteredChecklist = useMemo(
    () => filterChecklist(EVIDENCE_CHECKLIST, checklistQuery),
    [checklistQuery],
  );

  const readiness = useMemo(
    () => evaluateEvidenceReadiness(checkedEvidence, EVIDENCE_CHECKLIST),
    [checkedEvidence],
  );

  const escalationLadder = useMemo(
    () => resolveEscalationLadder(context, formIssueCategory),
    [context, formIssueCategory],
  );

  const visibleSources = useMemo(
    () =>
      filterOfficialSources(OFFICIAL_SOURCES, {
        filterMode: sourceFilter,
        stateCode: context.profile?.code || stateCode,
        now: referenceDate,
      }),
    [sourceFilter, context.profile, stateCode, referenceDate],
  );

  function selectState(nextCode) {
    setStateCode(nextCode);
    setDistrict('');
    setCustomDistrict('');
    setShopId('');
    setFormErrors({});
    setDraftResult(null);
    setStatusMessage('');
  }

  function selectDistrict(nextDistrict) {
    setDistrict(nextDistrict);
    if (nextDistrict) setCustomDistrict('');
    const matching = RURAL_SHOP_SNAPSHOTS.filter(
      (s) => (!stateCode || s.stateCode === stateCode) && s.district === nextDistrict,
    );
    setShopId(matching.length === 1 ? matching[0].id : '');
    setDraftResult(null);
  }

  function selectShop(shop) {
    setStateCode(shop.stateCode);
    setDistrict(shop.district);
    setCustomDistrict('');
    setShopId(shop.id);
    setFormBlock(shop.block || '');
    setFormFpsCode(shop.fpsCode || '');
    setStatusMessage(`Selected ${shop.district} (${shop.block}) snapshot ${shop.fpsCode}.`);
  }

  function resetSelection() {
    setStateCode('');
    setDistrict('');
    setCustomDistrict('');
    setShopId('');
    setShopQuery('');
    setFormBlock('');
    setFormFpsCode('');
    setLoadFailed(false);
    setIsLoading(false);
    setDraftResult(null);
    setStatusMessage('Filters reset.');
  }

  function handleTabKeyDown(event, currentIndex) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  }

  function handleGenerateDraft(event) {
    event.preventDefault();
    const result = buildComplaintDraft(
      {
        stateCode: context.profile?.code || stateCode,
        district: effectiveDistrict,
        blockOrVillage: formBlock || context.shop?.block || '',
        fpsCode: formFpsCode,
        visitDate: formVisitDate,
        issueCategory: formIssueCategory,
        boardObserved: formBoardObserved,
        summary: formSummary,
      },
      context,
      {
        checkedEvidence,
        escalationStageId: selectedEscalationId,
        now: referenceDate,
      },
    );

    if (!result.valid) {
      setFormErrors(result.errors);
      setDraftResult(null);
      setStatusMessage('Please fix the highlighted complaint form fields.');
      return;
    }

    setFormErrors({});
    setDraftResult(result);
    setStatusMessage(
      result.redactions.length > 0
        ? `Draft prepared locally. Sensitive items automatically redacted: ${result.redactions.join(', ')}.`
        : 'Draft prepared locally. Review carefully before submitting through an official channel.',
    );
  }

  async function handleCopyDraft() {
    if (!draftResult?.draftText) return;
    if (!navigator.clipboard?.writeText) {
      setStatusMessage('Clipboard access is unavailable here. Use Download (.txt) or copy the draft text manually.');
      return;
    }
    try {
      await navigator.clipboard.writeText(draftResult.draftText);
      setStatusMessage('Complaint draft copied to clipboard.');
    } catch {
      setStatusMessage('Could not copy automatically. Select the draft text or use Download (.txt).');
    }
  }

  function handleDownloadDraft() {
    if (!draftResult?.draftText) return;
    try {
      const blob = new Blob([draftResult.draftText], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'rural-ration-complaint-draft.txt';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatusMessage('Complaint draft downloaded as rural-ration-complaint-draft.txt.');
    } catch {
      setStatusMessage('Download failed in this browser environment.');
    }
  }

  function handleClearDraft() {
    setFormVisitDate('');
    setFormSummary('');
    setFormFpsCode('');
    setFormBlock('');
    setFormErrors({});
    setDraftResult(null);
    setStatusMessage('Complaint draft cleared from memory.');
  }

  const activeSourceForShop = context.shop
    ? OFFICIAL_SOURCES.find((s) => s.id === context.shop.sourceId) || null
    : null;

  return (
    <main className="rrs-workspace" aria-labelledby="rrs-page-title">
      <header className="rrs-hero">
        <p className="rrs-eyebrow">Civic Help Setu · Rural PDS Guide ({NAVIGATOR_META.issueRef})</p>
        <h1 id="rrs-page-title">Rural Ration Shop Stock Disclosure &amp; Beneficiary Grievance Navigator</h1>
        <p className="rrs-subtitle">
          A district-aware plain-language guide to check fair-price-shop stock disclosures, find
          your responsible supply office, collect evidence, and prepare a documented complaint when
          entitlements are unavailable.
        </p>

        <div className="rrs-meta-strip">
          <span className="rrs-pill">
            <MapPin size={14} aria-hidden="true" />
            <span>Jurisdiction: {context.jurisdictionLabel}</span>
          </span>
          <span className="rrs-pill">
            Catalog reviewed: {NAVIGATOR_META.catalogReviewedAt}
          </span>
          <span className="rrs-pill">
            National helpline: {NAVIGATOR_META.nationalHelpline} · ONORC: {NAVIGATOR_META.onorcHelpline}
          </span>
        </div>
      </header>

      <section className="rrs-notice-grid" aria-label="Important disclosures and privacy notice">
        <div className="rrs-callout rrs-callout-warning" role="note">
          <AlertTriangle size={18} aria-hidden="true" />
          <div>
            <strong>No Live Stock Feed:</strong> {NAVIGATOR_META.noLiveStockNotice}
          </div>
        </div>
        <div className="rrs-callout rrs-callout-info" role="note">
          <ShieldAlert size={18} aria-hidden="true" />
          <div>
            <strong>Privacy &amp; Limitations:</strong> {NAVIGATOR_META.privacyNotice}{' '}
            {NAVIGATOR_META.noGuaranteeNotice}
          </div>
        </div>
      </section>

      <p className="rrs-sr-status" role="status" aria-live="polite">
        {statusMessage}
      </p>

      <nav className="rrs-tabs-nav" aria-label="Navigator steps">
        <div className="rrs-tablist" role="tablist" aria-label="Rural ration shop workflow steps">
          {TABS.map((tab, index) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(node) => {
                  tabRefs.current[tab.id] = node;
                }}
                id={`rrs-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`rrs-panel-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                className={`rrs-tab ${isSelected ? 'rrs-tab-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* PANEL 1: SHOP & STOCK DISCLOSURE */}
      <section
        id="rrs-panel-disclosure"
        role="tabpanel"
        aria-labelledby="rrs-tab-disclosure"
        hidden={activeTab !== 'disclosure'}
        className="rrs-panel"
      >
        <div className="rrs-panel-header">
          <div>
            <h2>Step 1: Check your district and fair-price-shop disclosure</h2>
            <p>
              Select your state and district to inspect illustrative disclosure snapshots, check
              data freshness, and jump straight to the authoritative state portal.
            </p>
          </div>
          <button type="button" className="rrs-btn rrs-btn-secondary" onClick={resetSelection}>
            <RotateCcw size={15} aria-hidden="true" />
            <span>Reset filters</span>
          </button>
        </div>

        <div className="rrs-filter-grid">
          <label className="rrs-field" htmlFor="rrs-state-select">
            <span>State / Union Territory</span>
            <select
              id="rrs-state-select"
              value={stateCode}
              onChange={(event) => selectState(event.target.value)}
            >
              <option value="">All listed states / UTs</option>
              {states.map((st) => (
                <option key={st.code} value={st.code}>
                  {st.name}
                </option>
              ))}
            </select>
          </label>

          <label className="rrs-field" htmlFor="rrs-district-select">
            <span>District (pre-loaded snapshots)</span>
            <select
              id="rrs-district-select"
              value={district}
              disabled={!stateCode || districts.length === 0}
              onChange={(event) => selectDistrict(event.target.value)}
            >
              <option value="">
                {!stateCode
                  ? 'Choose a state first'
                  : districts.length === 0
                    ? 'No local district snapshots'
                    : 'All listed districts'}
              </option>
              {districts.map((dist) => (
                <option key={dist} value={dist}>
                  {dist}
                </option>
              ))}
            </select>
          </label>

          <label className="rrs-field" htmlFor="rrs-custom-district">
            <span>My district is not listed (optional)</span>
            <input
              id="rrs-custom-district"
              type="text"
              maxLength={80}
              placeholder="Enter district name only"
              value={customDistrict}
              onChange={(event) => {
                setCustomDistrict(event.target.value);
                if (event.target.value.trim()) {
                  setDistrict('');
                  setShopId('');
                }
              }}
            />
          </label>

          <label className="rrs-field" htmlFor="rrs-shop-search">
            <span>Search block or shop code</span>
            <input
              id="rrs-shop-search"
              type="search"
              maxLength={120}
              placeholder="e.g. Kanti, Sarojini, BR-MUZ"
              value={shopQuery}
              onChange={(event) => setShopQuery(event.target.value)}
            />
          </label>
        </div>

        {context.profile && (
          <div className="rrs-state-card">
            <div className="rrs-state-card-top">
              <div>
                <p className="rrs-eyebrow-sm">Selected State Jurisdiction</p>
                <h3>{context.profile.name} — {context.profile.department}</h3>
              </div>
              <span className="rrs-badge rrs-badge-neutral">{context.profile.code}</span>
            </div>
            <p>{context.profile.entitlementNote}</p>
            <p className="rrs-meta-line">
              <strong>Helpline reference:</strong> {context.profile.helpline}.{' '}
              <span className="rrs-muted">{context.profile.helplineNote}</span>
            </p>
            <div className="rrs-inline-links">
              <SafeGovLink
                url={context.profile.stockPortalUrl}
                label={`Official stock portal: ${context.profile.stockPortalUrl}`}
              />
            </div>
          </div>
        )}

        {context.hasUnlistedDistrict && (
          <div className="rrs-callout rrs-callout-warning" role="alert">
            <Info size={18} aria-hidden="true" />
            <div>
              <strong>District not pre-loaded:</strong> No local shop snapshot is stored for{' '}
              <strong>{effectiveDistrict}</strong>. We do not invent shop codes, office addresses, or
              phone numbers. Use the verified state portal above and statutory offices in Step 3.
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="rrs-state-box" role="status">
            <p>Loading fair-price-shop directory snapshots…</p>
          </div>
        ) : loadFailed ? (
          <div className="rrs-state-box rrs-state-error" role="alert">
            <AlertTriangle size={20} aria-hidden="true" />
            <div>
              <h3>Unable to load shop disclosure snapshots</h3>
              <p>
                Directory records could not be loaded. This does <strong>not</strong> mean any shop
                has zero stock. Check your official state portal directly or retry.
              </p>
              <button
                type="button"
                className="rrs-btn rrs-btn-primary"
                onClick={() => {
                  setLoadFailed(false);
                  setStatusMessage('Directory snapshots reloaded.');
                }}
              >
                <RefreshCw size={15} aria-hidden="true" />
                <span>Retry loading directory</span>
              </button>
            </div>
          </div>
        ) : filteredShops.length === 0 ? (
          <div className="rrs-state-box" role="status">
            <p>No pre-loaded rural shop snapshot matches your current filter.</p>
            <p className="rrs-muted">
              Missing snapshots never mean a shop is closed or out of stock. Try resetting filters or
              enter your district above to continue to Steps 2–5.
            </p>
            <button type="button" className="rrs-btn rrs-btn-secondary" onClick={resetSelection}>
              Reset filters
            </button>
          </div>
        ) : (
          <div className="rrs-shop-grid" aria-label="Illustrative rural shop snapshots">
            {filteredShops.map((shop) => {
              const freshness = context.shop?.id === shop.id
                ? context.shopFreshness
                : resolveJurisdictionContext(
                    { stateCode: shop.stateCode, district: shop.district, shopId: shop.id },
                    { shops: RURAL_SHOP_SNAPSHOTS, sources: OFFICIAL_SOURCES, now: referenceDate },
                  ).shopFreshness;
              const isSelected = context.shop?.id === shop.id;

              return (
                <article
                  key={shop.id}
                  className={`rrs-shop-card ${isSelected ? 'rrs-shop-card-selected' : ''}`}
                >
                  <div className="rrs-shop-card-top">
                    <span className="rrs-badge rrs-badge-neutral">
                      {shop.stateCode} · {shop.district}
                    </span>
                    <FreshnessBadge freshness={freshness} />
                  </div>
                  <h3>{shop.shopLabel}</h3>
                  <p className="rrs-meta-line">
                    <strong>Area:</strong> {shop.block} ({shop.areaType}) ·{' '}
                    <strong>Snapshot cycle:</strong> {shop.cycleLabel || 'Not recorded'}
                  </p>
                  <p className="rrs-meta-line">
                    <strong>Last verified:</strong> {shop.lastVerified || 'Not recorded'}
                  </p>
                  <p className="rrs-muted">{shop.notes}</p>
                  <button
                    type="button"
                    className={`rrs-btn ${isSelected ? 'rrs-btn-primary' : 'rrs-btn-secondary'}`}
                    aria-pressed={isSelected}
                    onClick={() => selectShop(shop)}
                  >
                    {isSelected ? 'Selected for guide' : 'Use this shop context'}
                  </button>
                </article>
              );
            })}
          </div>
        )}

        {context.shop && context.boardSummary && (
          <div className="rrs-detail-card" aria-labelledby="rrs-selected-detail-heading">
            <div className="rrs-detail-header">
              <div>
                <p className="rrs-eyebrow-sm">Illustrative Snapshot Review (Not Live Stock)</p>
                <h3 id="rrs-selected-detail-heading">{context.shop.shopLabel}</h3>
              </div>
              <FreshnessBadge freshness={context.shopFreshness} />
            </div>

            {context.shopFreshness?.needsRecheck && (
              <div className="rrs-callout rrs-callout-warning" role="alert">
                <AlertTriangle size={18} aria-hidden="true" />
                <div>
                  <strong>Data freshness warning:</strong> {context.shopFreshness.explanation}
                </div>
              </div>
            )}

            <p className="rrs-meta-line">
              <strong>Disclosure checklist summary:</strong> {context.boardSummary.presentCount} of{' '}
              {context.boardSummary.total} mandatory board items marked displayed in snapshot.
            </p>

            <ul className="rrs-board-list">
              {context.boardSummary.items.map((item) => (
                <li key={item.key} className={`rrs-board-item rrs-board-${item.state}`}>
                  <span>{item.label}</span>
                  <strong>{BOARD_STATE_LABEL[item.state]}</strong>
                </li>
              ))}
            </ul>

            {activeSourceForShop && (
              <p className="rrs-meta-line">
                <strong>Authoritative source:</strong>{' '}
                <SafeGovLink
                  url={activeSourceForShop.url}
                  label={`${activeSourceForShop.name} (${activeSourceForShop.url})`}
                />{' '}
                · Source last verified: {activeSourceForShop.lastVerified || 'Not recorded'}
              </p>
            )}

            <div className="rrs-step-actions">
              <button
                type="button"
                className="rrs-btn rrs-btn-primary"
                onClick={() => setActiveTab('evidence')}
              >
                Continue to Evidence Checklist
              </button>
              <button
                type="button"
                className="rrs-btn rrs-btn-secondary"
                onClick={() => setActiveTab('offices')}
              >
                View Responsible Supply Offices
              </button>
            </div>
          </div>
        )}
      </section>

      {/* PANEL 2: EVIDENCE CHECKLIST */}
      <section
        id="rrs-panel-evidence"
        role="tabpanel"
        aria-labelledby="rrs-tab-evidence"
        hidden={activeTab !== 'evidence'}
        className="rrs-panel"
      >
        <div className="rrs-panel-header">
          <div>
            <h2>Step 2: Collect privacy-safe evidence before complaining</h2>
            <p>
              Tick the items you have noted or gathered. Checked items automatically appear in your
              complaint draft in Step 4.
            </p>
          </div>
          <label className="rrs-field rrs-field-compact" htmlFor="rrs-checklist-search">
            <span>Filter checklist</span>
            <input
              id="rrs-checklist-search"
              type="search"
              placeholder="e.g. board, scale, privacy"
              value={checklistQuery}
              onChange={(event) => setChecklistQuery(event.target.value)}
            />
          </label>
        </div>

        <div className="rrs-progress-block">
          <div className="rrs-progress-text">
            <strong>
              {readiness.completedCount} of {readiness.total} items checked ({readiness.percent}%)
            </strong>
            <span>
              Core items: {readiness.requiredCompleted} of {readiness.requiredTotal}{' '}
              {readiness.readyForDraft ? '— ready to prepare draft' : '— keep checking'}
            </span>
          </div>
          <div
            className="rrs-progress-track"
            role="progressbar"
            aria-label="Evidence checklist completion"
            aria-valuenow={readiness.percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="rrs-progress-fill" style={{ width: `${readiness.percent}%` }} />
          </div>
        </div>

        {filteredChecklist.length === 0 ? (
          <p role="status" className="rrs-muted">
            No evidence checklist item matches “{checklistQuery}”.
          </p>
        ) : (
          <ul className="rrs-checklist">
            {filteredChecklist.map((entry) => {
              const checked = Boolean(checkedEvidence[entry.id]);
              return (
                <li key={entry.id} className={`rrs-check-item ${checked ? 'rrs-check-done' : ''}`}>
                  <label className="rrs-check-label">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setCheckedEvidence((prev) => ({
                          ...prev,
                          [entry.id]: !prev[entry.id],
                        }))
                      }
                    />
                    <span className="rrs-check-body">
                      <span className="rrs-check-meta">
                        <span className="rrs-badge rrs-badge-neutral">{entry.group}</span>
                        {entry.required && <span className="rrs-badge rrs-badge-aging">Core</span>}
                      </span>
                      <strong>{entry.item}</strong>
                      <span className="rrs-muted">Why it helps: {entry.why}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}

        <div className="rrs-step-actions">
          <button
            type="button"
            className="rrs-btn rrs-btn-primary"
            onClick={() => setActiveTab('offices')}
          >
            Continue to Offices &amp; Escalation
          </button>
          <button
            type="button"
            className="rrs-btn rrs-btn-secondary"
            onClick={() => setCheckedEvidence({})}
          >
            Clear checklist
          </button>
        </div>
      </section>

      {/* PANEL 3: RESPONSIBLE OFFICES & ESCALATION */}
      <section
        id="rrs-panel-offices"
        role="tabpanel"
        aria-labelledby="rrs-tab-offices"
        hidden={activeTab !== 'offices'}
        className="rrs-panel"
      >
        <div className="rrs-panel-header">
          <div>
            <h2>Step 3: Identify the responsible supply office &amp; escalation path</h2>
            <p>
              Escalation ladder grounded in <strong>{NAVIGATOR_META.statutoryBasis}</strong>. Select
              a stage below to address your complaint draft in Step 4.
            </p>
          </div>
          <span className="rrs-badge rrs-badge-neutral">{context.jurisdictionLabel}</span>
        </div>

        <div className="rrs-office-summary">
          <h3>
            <Building2 size={18} aria-hidden="true" />
            <span>Jurisdiction Office Summary</span>
          </h3>
          <dl className="rrs-dl">
            <div>
              <dt>Block / Circle Supply Office</dt>
              <dd>{context.offices.block}</dd>
            </div>
            <div>
              <dt>Sub-Divisional Office</dt>
              <dd>{context.offices.subDivision}</dd>
            </div>
            <div>
              <dt>District Supply Officer / DGRO</dt>
              <dd>{context.offices.district}</dd>
            </div>
            <div>
              <dt>State Food Commission</dt>
              <dd>{context.offices.stateCommission}</dd>
            </div>
            <div>
              <dt>Office Address &amp; Direct Phone</dt>
              <dd>
                {context.offices.addressNote} {context.offices.phoneNote || ''}
              </dd>
            </div>
          </dl>
          <p className="rrs-muted">
            Statutory roles vary by state notification and officer postings change periodically. We
            never invent unverified office addresses, emails, or resolution deadlines.
          </p>
        </div>

        <ol className="rrs-escalation-list">
          {escalationLadder.map((stage) => {
            const isChosen =
              selectedEscalationId === stage.id ||
              (!selectedEscalationId && stage.isRecommendedStart);
            return (
              <li
                key={stage.id}
                className={`rrs-stage-card ${isChosen ? 'rrs-stage-active' : ''}`}
              >
                <div className="rrs-stage-top">
                  <span className="rrs-stage-num">Stage {stage.order}</span>
                  <h3>{stage.title}</h3>
                  {stage.isRecommendedStart && (
                    <span className="rrs-badge rrs-badge-fresh">Suggested start</span>
                  )}
                </div>
                <p className="rrs-meta-line">
                  <strong>Office:</strong> {stage.resolvedOffice}
                </p>
                <p className="rrs-meta-line">
                  <strong>Statutory reference:</strong> {stage.statutoryRef}
                </p>
                <p>{stage.whenToUse}</p>
                <p className="rrs-muted">
                  <strong>What to carry:</strong> {stage.bringWithYou.join(' · ')}
                </p>
                <p className="rrs-muted">{stage.channelNote}</p>
                <button
                  type="button"
                  className={`rrs-btn ${isChosen ? 'rrs-btn-primary' : 'rrs-btn-secondary'}`}
                  onClick={() => {
                    setSelectedEscalationId(stage.id);
                    setActiveTab('complaint');
                    setStatusMessage(`Draft will be addressed to Stage ${stage.order}: ${stage.title}.`);
                  }}
                >
                  <ClipboardCheck size={15} aria-hidden="true" />
                  <span>Prepare draft for Stage {stage.order}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      {/* PANEL 4: COMPLAINT DRAFT */}
      <section
        id="rrs-panel-complaint"
        role="tabpanel"
        aria-labelledby="rrs-tab-complaint"
        hidden={activeTab !== 'complaint'}
        className="rrs-panel"
      >
        <div className="rrs-panel-header">
          <div>
            <h2>Step 4: Prepare a documented, privacy-safe complaint draft</h2>
            <p>
              Generates a plain-language complaint in memory for you to review, copy, or print. It
              does <strong>not</strong> file a complaint automatically.
            </p>
          </div>
          <span className="rrs-badge rrs-badge-neutral">
            {readiness.completedCount}/{readiness.total} checklist items included
          </span>
        </div>

        <form className="rrs-form" onSubmit={handleGenerateDraft} noValidate>
          <div className="rrs-form-grid">
            <div className="rrs-field">
              <label htmlFor="rrs-form-state">State / Union Territory *</label>
              <select
                id="rrs-form-state"
                value={context.profile?.code || stateCode}
                aria-invalid={Boolean(formErrors.stateCode)}
                aria-describedby={formErrors.stateCode ? 'rrs-err-state' : undefined}
                onChange={(event) => selectState(event.target.value)}
              >
                <option value="">Select state or UT</option>
                {states.map((st) => (
                  <option key={st.code} value={st.code}>
                    {st.name}
                  </option>
                ))}
              </select>
              {formErrors.stateCode && (
                <p id="rrs-err-state" className="rrs-field-error" role="alert">
                  {formErrors.stateCode}
                </p>
              )}
            </div>

            <div className="rrs-field">
              <label htmlFor="rrs-form-district">District *</label>
              <input
                id="rrs-form-district"
                type="text"
                maxLength={80}
                value={effectiveDistrict}
                aria-invalid={Boolean(formErrors.district)}
                aria-describedby={formErrors.district ? 'rrs-err-district' : undefined}
                placeholder="e.g. Muzaffarpur"
                onChange={(event) => {
                  setDistrict('');
                  setShopId('');
                  setCustomDistrict(event.target.value);
                }}
              />
              {formErrors.district && (
                <p id="rrs-err-district" className="rrs-field-error" role="alert">
                  {formErrors.district}
                </p>
              )}
            </div>

            <div className="rrs-field">
              <label htmlFor="rrs-form-block">Block / Village (optional)</label>
              <input
                id="rrs-form-block"
                type="text"
                maxLength={80}
                value={formBlock}
                aria-invalid={Boolean(formErrors.blockOrVillage)}
                aria-describedby={formErrors.blockOrVillage ? 'rrs-err-block' : undefined}
                placeholder="Do not enter personal home address"
                onChange={(event) => setFormBlock(event.target.value)}
              />
              {formErrors.blockOrVillage && (
                <p id="rrs-err-block" className="rrs-field-error" role="alert">
                  {formErrors.blockOrVillage}
                </p>
              )}
            </div>

            <div className="rrs-field">
              <label htmlFor="rrs-form-fps">Public FPS shop code (optional)</label>
              <input
                id="rrs-form-fps"
                type="text"
                maxLength={40}
                value={formFpsCode}
                aria-invalid={Boolean(formErrors.fpsCode)}
                aria-describedby="rrs-fps-help"
                placeholder="e.g. BR-MUZ-R14"
                onChange={(event) => setFormFpsCode(event.target.value)}
              />
              <span id="rrs-fps-help" className="rrs-help-text">
                Public shop code only — never enter Aadhaar or your ration card number.
              </span>
              {formErrors.fpsCode && (
                <p className="rrs-field-error" role="alert">
                  {formErrors.fpsCode}
                </p>
              )}
            </div>

            <div className="rrs-field">
              <label htmlFor="rrs-form-date">Date of visit *</label>
              <input
                id="rrs-form-date"
                type="date"
                value={formVisitDate}
                max={referenceDate}
                aria-invalid={Boolean(formErrors.visitDate)}
                aria-describedby={formErrors.visitDate ? 'rrs-err-date' : undefined}
                onChange={(event) => setFormVisitDate(event.target.value)}
              />
              {formErrors.visitDate && (
                <p id="rrs-err-date" className="rrs-field-error" role="alert">
                  {formErrors.visitDate}
                </p>
              )}
            </div>

            <div className="rrs-field">
              <label htmlFor="rrs-form-stage">Address complaint to</label>
              <select
                id="rrs-form-stage"
                value={selectedEscalationId}
                onChange={(event) => setSelectedEscalationId(event.target.value)}
              >
                <option value="">Auto-suggest based on issue type</option>
                {escalationLadder.map((stage) => (
                  <option key={stage.id} value={stage.id}>
                    Stage {stage.order}: {stage.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rrs-form-grid">
            <div className="rrs-field">
              <label htmlFor="rrs-form-issue">Issue observed *</label>
              <select
                id="rrs-form-issue"
                value={formIssueCategory}
                aria-invalid={Boolean(formErrors.issueCategory)}
                onChange={(event) => setFormIssueCategory(event.target.value)}
              >
                {ISSUE_CATEGORIES.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.label}
                  </option>
                ))}
              </select>
              {formErrors.issueCategory && (
                <p className="rrs-field-error" role="alert">
                  {formErrors.issueCategory}
                </p>
              )}
            </div>

            <div className="rrs-field">
              <label htmlFor="rrs-form-board">Stock disclosure board / portal seen *</label>
              <select
                id="rrs-form-board"
                value={formBoardObserved}
                aria-invalid={Boolean(formErrors.boardObserved)}
                onChange={(event) => setFormBoardObserved(event.target.value)}
              >
                <option value="displayed_updated">Board displayed with a recent date</option>
                <option value="displayed_stale">Board outdated / stale cycle date</option>
                <option value="missing_or_blank">Board missing, blank, or unreadable</option>
                <option value="portal_unavailable">Official online portal unavailable / failed</option>
                <option value="not_checked">Not checked yet</option>
              </select>
              {formErrors.boardObserved && (
                <p className="rrs-field-error" role="alert">
                  {formErrors.boardObserved}
                </p>
              )}
            </div>
          </div>

          <div className="rrs-field">
            <label htmlFor="rrs-form-summary">
              Short factual note (optional — sensitive items auto-redacted)
            </label>
            <textarea
              id="rrs-form-summary"
              rows={4}
              maxLength={500}
              value={formSummary}
              aria-invalid={Boolean(formErrors.summary)}
              aria-describedby="rrs-summary-help"
              placeholder="Briefly state what happened, the reason given, and whether a slip was provided. Omit names, phone numbers, Aadhaar, OTPs, and card numbers."
              onChange={(event) => setFormSummary(event.target.value)}
            />
            <span id="rrs-summary-help" className="rrs-help-text">
              {formSummary.length}/500 characters · Phone numbers, emails, Aadhaar, PAN, OTPs, and
              ration card numbers are masked in the generated draft.
            </span>
            {formErrors.summary && (
              <p className="rrs-field-error" role="alert">
                {formErrors.summary}
              </p>
            )}
          </div>

          <div className="rrs-step-actions">
            <button type="submit" className="rrs-btn rrs-btn-primary">
              <FileText size={16} aria-hidden="true" />
              <span>Generate complaint draft</span>
            </button>
            <button
              type="button"
              className="rrs-btn rrs-btn-secondary"
              onClick={handleClearDraft}
            >
              Clear form
            </button>
          </div>
        </form>

        {draftResult?.draftText && (
          <div className="rrs-draft-card" aria-live="polite">
            <div className="rrs-detail-header">
              <div>
                <p className="rrs-eyebrow-sm">Local Draft Ready — Review Before Sending</p>
                <h3>Addressed to: {draftResult.targetStage.resolvedOffice}</h3>
              </div>
              {draftResult.redactions.length === 0 ? (
                <span className="rrs-badge rrs-badge-fresh">
                  <CheckCircle2 size={13} aria-hidden="true" /> Privacy check passed
                </span>
              ) : (
                <span className="rrs-badge rrs-badge-stale">
                  Redacted: {draftResult.redactions.join(', ')}
                </span>
              )}
            </div>
            <pre className="rrs-draft-pre">{draftResult.draftText}</pre>
            <div className="rrs-step-actions">
              <button type="button" className="rrs-btn rrs-btn-primary" onClick={handleCopyDraft}>
                <Copy size={15} aria-hidden="true" />
                <span>Copy draft</span>
              </button>
              <button
                type="button"
                className="rrs-btn rrs-btn-secondary"
                onClick={handleDownloadDraft}
              >
                <Download size={15} aria-hidden="true" />
                <span>Download (.txt)</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* PANEL 5: OFFICIAL SOURCES */}
      <section
        id="rrs-panel-sources"
        role="tabpanel"
        aria-labelledby="rrs-tab-sources"
        hidden={activeTab !== 'sources'}
        className="rrs-panel"
      >
        <div className="rrs-panel-header">
          <div>
            <h2>Step 5: Authoritative government sources &amp; verification dates</h2>
            <p>
              Every rule and escalation path links back to an official portal with its exact URL and
              last-verified date. Entries marked stale, incomplete, or unavailable require direct
              re-checking before reliance.
            </p>
          </div>
          <div className="rrs-filter-pills" role="group" aria-label="Filter official sources">
            {[
              { id: 'all', label: 'All sources' },
              { id: 'central', label: 'Central' },
              { id: 'state', label: context.profile ? `${context.profile.name}` : 'State portals' },
              { id: 'attention', label: 'Needs recheck' },
            ].map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={sourceFilter === option.id}
                className={`rrs-btn rrs-btn-chip ${
                  sourceFilter === option.id ? 'rrs-btn-primary' : 'rrs-btn-secondary'
                }`}
                onClick={() => setSourceFilter(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {visibleSources.length === 0 ? (
          <p role="status" className="rrs-muted">
            No sources match the selected filter.
          </p>
        ) : (
          <ul className="rrs-source-list">
            {visibleSources.map((source) => (
              <li key={source.id} className="rrs-source-item">
                <div className="rrs-shop-card-top">
                  <span className="rrs-badge rrs-badge-neutral">{source.jurisdictionLevel}</span>
                  <FreshnessBadge freshness={source.freshness} />
                </div>
                <h3>{source.name}</h3>
                <p className="rrs-meta-line">
                  <strong>Publisher:</strong> {source.publisher}
                </p>
                <p className="rrs-meta-line">
                  <strong>Source URL:</strong> <SafeGovLink url={source.url} label={source.url} />
                </p>
                <p className="rrs-meta-line">
                  <strong>Last verified:</strong> {source.lastVerified || 'Not recorded'}
                </p>
                <p>{source.scope}</p>
                <p className="rrs-muted">{source.verificationNote}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
