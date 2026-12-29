/**
 * @file ReviewPanels.jsx
 * @description Five accessible, responsive panels for the Public Distribution
 * Stock Disclosure and Entitlement Anomaly Review workflow (Issue #7489).
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ANOMALY_TYPES,
  CARD_CATEGORIES,
  COMMODITY_CATALOG,
  COMMUNITY_OBSERVATION_TYPES,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  VERIFICATION_CHECKLIST,
} from './catalog.js';
import {
  buildAuthorityEscalationPlan,
  buildSourceCorrectionDraft,
  canTransitionReviewState,
  createSanitizedCommunityReport,
  createSanitizedReviewRecord,
  detectEntitlementAnomalies,
  evaluateCommunityReports,
  exportReviewsAsCsv,
  exportReviewsAsJson,
  exportReviewsAsText,
  filterOfficialSources,
  filterReviewRecords,
  resolveEntitlementRule,
} from './engine.js';
import { isSafeHttpsUrl } from './privacy.js';
import {
  ALLOWED_REVIEW_TRANSITIONS,
  ANOMALY_SEVERITIES,
  FRESHNESS_STATES,
  REVIEW_STATE_LABELS,
  REVIEW_STATES,
  WORKFLOW_STAGES,
  validateConfigOverrides,
} from './schema.js';
import { GLOSSARY_TERMS } from './translations.js';

function freshnessPillClass(status) {
  if (status === FRESHNESS_STATES.VERIFIED) return 'pds-rev-pill pds-rev-pill--verified';
  if (status === FRESHNESS_STATES.CONFLICTING || status === FRESHNESS_STATES.UNAVAILABLE) {
    return 'pds-rev-pill pds-rev-pill--conflicting';
  }
  return 'pds-rev-pill pds-rev-pill--stale';
}

function severityPillClass(severity) {
  if (severity === ANOMALY_SEVERITIES.CRITICAL || severity === ANOMALY_SEVERITIES.HIGH) {
    return 'pds-rev-pill pds-rev-pill--high';
  }
  if (severity === ANOMALY_SEVERITIES.MEDIUM || severity === ANOMALY_SEVERITIES.INDETERMINATE) {
    return 'pds-rev-pill pds-rev-pill--medium';
  }
  return 'pds-rev-pill pds-rev-pill--neutral';
}

function formatStateLabel(code) {
  return JURISDICTION_PROFILES[code]?.stateName || code;
}

export function WorkflowAndAuthorityPanel({
  stateCode,
  onStateChange,
  cardCategory,
  onCardCategoryChange,
  householdUnits,
  onHouseholdUnitsChange,
  anomalyType,
  onAnomalyTypeChange,
  referenceDate,
  config,
  language,
}) {
  const entitlement = useMemo(
    () =>
      resolveEntitlementRule({
        stateCode,
        cardCategory,
        householdUnits,
        referenceDate,
        config,
      }),
    [stateCode, cardCategory, householdUnits, referenceDate, config],
  );

  const escalationPlan = useMemo(
    () =>
      buildAuthorityEscalationPlan({
        stateCode,
        anomalyType,
        referenceDate,
        config,
      }),
    [stateCode, anomalyType, referenceDate, config],
  );

  return (
    <div className="pds-rev-panel">
      <section className="pds-rev-card" aria-labelledby="pds-jurisdiction-heading">
        <h2 id="pds-jurisdiction-heading">Jurisdiction, Entitlement Baseline &amp; Authority Mapping</h2>
        <div className="pds-rev-form-grid">
          <label className="pds-rev-field">
            State / UT Jurisdiction
            <select value={stateCode} onChange={(e) => onStateChange(e.target.value)}>
              {Object.values(JURISDICTION_PROFILES).map((p) => (
                <option key={p.stateCode} value={p.stateCode}>
                  {p.stateName} ({p.ruleConfidence})
                </option>
              ))}
            </select>
          </label>
          <label className="pds-rev-field">
            Card Category
            <select value={cardCategory} onChange={(e) => onCardCategoryChange(e.target.value)}>
              {CARD_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="pds-rev-field">
            Household Units (for PHH)
            <input
              type="number"
              min="1"
              max="20"
              value={householdUnits}
              onChange={(e) => onHouseholdUnitsChange(e.target.value)}
            />
          </label>
          <label className="pds-rev-field">
            Issue / Anomaly Focus
            <select value={anomalyType} onChange={(e) => onAnomalyTypeChange(e.target.value)}>
              {ANOMALY_TYPES.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div
          className={`pds-rev-alert ${entitlement.confirmed ? 'pds-rev-alert--info' : 'pds-rev-alert--warn'}`}
          style={{ marginTop: '1rem' }}
          role="region"
          aria-label="Entitlement rule status"
        >
          <div className="pds-rev-row-header">
            <h3>
              Rule Status:{' '}
              {entitlement.confirmed
                ? 'Verified Statutory Baseline'
                : entitlement.provisional
                  ? 'Provisional (Aging Source — Confirm Locally)'
                  : 'Unconfirmed / Uncertain — Do Not Treat as Confirmed Fact'}
            </h3>
            <span className={freshnessPillClass(entitlement.status)}>
              {entitlement.status}
            </span>
          </div>
          <p>
            <strong>Expected Monthly Quota:</strong>{' '}
            {entitlement.expectedKg !== null
              ? `${entitlement.expectedKg} kg (${entitlement.basisLabel})`
              : 'Unavailable from verified snapshot — verify current official circular.'}
          </p>
          <p>
            <strong>Published Price Ceiling:</strong>{' '}
            {entitlement.maxPricePerKgInr === 0
              ? 'Rs. 0 / kg (NFSA / PMGKAY free foodgrain baseline)'
              : 'Unavailable / varies by state notification'}
          </p>
          <p>{entitlement.note}</p>
        </div>

        {escalationPlan.cautionSources.length > 0 && (
          <div className="pds-rev-alert pds-rev-alert--danger" style={{ marginTop: '0.85rem' }} role="note">
            <h3>Source Freshness / Conflict Cautions</h3>
            <ul>
              {escalationPlan.cautionSources.map((src) => (
                <li key={src.id}>
                  <strong>{src.title}</strong> ({src.freshness.label}): {src.freshness.reason}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="pds-rev-card" aria-labelledby="pds-authority-heading">
        <div className="pds-rev-row-header">
          <h2 id="pds-authority-heading">Authority Escalation Ladder — {escalationPlan.stateName || stateCode}</h2>
          <span className="pds-rev-pill pds-rev-pill--neutral">
            Helpline: {escalationPlan.helpline}
          </span>
        </div>
        <p>{escalationPlan.department}. {escalationPlan.distributionWindowNote}</p>
        <ol className="pds-rev-authority-list">
          {escalationPlan.authorityChain.map((step) => (
            <li
              key={step.tier}
              className={`pds-rev-list-item ${step.recommendedStart ? 'pds-rev-list-item--highlight' : ''}`}
            >
              <div className="pds-rev-row-header">
                <strong>{step.tierLabel}</strong>
                {step.recommendedStart && (
                  <span className="pds-rev-pill pds-rev-pill--verified">Recommended starting tier</span>
                )}
              </div>
              <div>{step.authorityName}</div>
            </li>
          ))}
        </ol>
        <p style={{ marginTop: '0.7rem', fontSize: '0.88rem' }}>
          <strong>Legal Basis:</strong> {escalationPlan.legalBasis}. {escalationPlan.slaNote}{' '}
          {isSafeHttpsUrl(escalationPlan.portalUrl) && (
            <a href={escalationPlan.portalUrl} target="_blank" rel="noopener noreferrer">
              Official state portal
            </a>
          )}
        </p>
      </section>

      <section className="pds-rev-card" aria-labelledby="pds-stages-heading">
        <h2 id="pds-stages-heading">Configurable 6-Stage Review Pipeline</h2>
        <ol className="pds-rev-stage-list">
          {WORKFLOW_STAGES.map((stage) => (
            <li key={stage.id} className="pds-rev-list-item">
              <div className="pds-rev-row-header">
                <strong>
                  Stage {stage.order}: {language === 'hi' ? stage.hiTitle : stage.title}
                </strong>
                <span className="pds-rev-pill pds-rev-pill--neutral">{stage.requiredRole}</span>
              </div>
              <p style={{ margin: '0.2rem 0' }}>{stage.summary}</p>
              <small><strong>Exit criteria:</strong> {stage.exitCriteria}</small>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export function StockAndAnomalyCheckerPanel({
  stateCode,
  cardCategory,
  householdUnits,
  communityReports,
  checkedDocs,
  onToggleDoc,
  onClearCheckedDocs,
  config,
  onUpdateConfig,
  referenceDate,
  onPromoteToRegister,
}) {
  const [maskedShopCode, setMaskedShopCode] = useState('FPS-UP-LKO-014');
  const [commodityId, setCommodityId] = useState('rice');
  const [disclosureDate, setDisclosureDate] = useState('');
  const [openingKg, setOpeningKg] = useState('');
  const [receivedKg, setReceivedKg] = useState('');
  const [distributedKg, setDistributedKg] = useState('');
  const [closingKg, setClosingKg] = useState('');
  const [eposClosingKg, setEposClosingKg] = useState('');
  const [receivedByCitizenKg, setReceivedByCitizenKg] = useState('');
  const [chargedInr, setChargedInr] = useState('');
  const [slipIssued, setSlipIssued] = useState('yes');
  const [biometricRefusedNoFallback, setBiometricRefusedNoFallback] = useState(false);
  const [stockBoardPresent, setStockBoardPresent] = useState(true);
  const [result, setResult] = useState(null);
  const [configDraft, setConfigDraft] = useState({
    balanceToleranceKg: String(config.balanceToleranceKg),
    stockBoardStaleDays: String(config.stockBoardStaleDays),
    communityDecayHours: String(config.communityDecayHours),
    communityConsensusMinCount: String(config.communityConsensusMinCount),
  });
  const [configMessage, setConfigMessage] = useState('');

  const checkedSet = useMemo(() => new Set(checkedDocs), [checkedDocs]);
  const pct = Math.round((checkedSet.size / VERIFICATION_CHECKLIST.length) * 100);

  const handleRunCheck = (event) => {
    event.preventDefault();
    const analysis = detectEntitlementAnomalies({
      stateCode,
      cardCategory,
      householdUnits,
      receivedByCitizenKg,
      chargedInr,
      slipIssued,
      biometricRefusedNoFallback,
      stockBoardPresent,
      stockSnapshot: {
        commodityId,
        disclosureDate,
        openingKg,
        receivedKg,
        distributedKg,
        closingKg,
        eposClosingKg,
      },
      communityReports,
      maskedShopCode,
      referenceDate,
      configOverrides: config,
    });
    setResult(analysis);
  };

  const handleApplyConfig = (event) => {
    event.preventDefault();
    const parsed = validateConfigOverrides(configDraft);
    if (!parsed.valid) {
      setConfigMessage(parsed.errors.join(' '));
      return;
    }
    onUpdateConfig(parsed.config);
    setConfigMessage('Review thresholds updated locally.');
  };

  const handleCreateDraftFromAnalysis = () => {
    if (!result || !result.findings.length) return;
    const top = result.findings[0];
    onPromoteToRegister({
      maskedShopCode: maskedShopCode || 'FPS-UNSET',
      stateCode,
      commodityId,
      cardCategory,
      anomalyType: top.type,
      severity: top.severity,
      observedDate: disclosureDate || referenceDate,
      summary: top.title,
      evidenceNotes: top.detail,
    });
  };

  return (
    <div className="pds-rev-panel">
      <section className="pds-rev-card" aria-labelledby="pds-checker-heading">
        <h2 id="pds-checker-heading">Stock Disclosure &amp; Entitlement Anomaly Analyzer</h2>
        <p>
          Leave unknown fields blank — the engine treats missing figures as <strong>indeterminate</strong> instead of assuming zero.
        </p>

        <form onSubmit={handleRunCheck}>
          <div className="pds-rev-form-grid">
            <label className="pds-rev-field">
              Masked FPS Code (No personal IDs)
              <input
                value={maskedShopCode}
                onChange={(e) => setMaskedShopCode(e.target.value)}
                placeholder="FPS-UP-LKO-014"
              />
            </label>
            <label className="pds-rev-field">
              Commodity
              <select value={commodityId} onChange={(e) => setCommodityId(e.target.value)}>
                {COMMODITY_CATALOG.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </label>
            <label className="pds-rev-field">
              Stock Board Date (optional)
              <input type="date" value={disclosureDate} onChange={(e) => setDisclosureDate(e.target.value)} />
            </label>
            <label className="pds-rev-field">
              Opening Stock (kg)
              <input type="number" step="0.01" value={openingKg} onChange={(e) => setOpeningKg(e.target.value)} placeholder="Leave blank if unavailable" />
            </label>
            <label className="pds-rev-field">
              Allocation Received (kg)
              <input type="number" step="0.01" value={receivedKg} onChange={(e) => setReceivedKg(e.target.value)} placeholder="Leave blank if unavailable" />
            </label>
            <label className="pds-rev-field">
              Distributed Quantity (kg)
              <input type="number" step="0.01" value={distributedKg} onChange={(e) => setDistributedKg(e.target.value)} placeholder="Leave blank if unavailable" />
            </label>
            <label className="pds-rev-field">
              Displayed Closing Balance (kg)
              <input type="number" step="0.01" value={closingKg} onChange={(e) => setClosingKg(e.target.value)} placeholder="Leave blank if unavailable" />
            </label>
            <label className="pds-rev-field">
              e-PoS Closing Balance (kg, optional)
              <input type="number" step="0.01" value={eposClosingKg} onChange={(e) => setEposClosingKg(e.target.value)} placeholder="Optional cross-check" />
            </label>
            <label className="pds-rev-field">
              Quantity Observed / Received (kg)
              <input type="number" step="0.01" value={receivedByCitizenKg} onChange={(e) => setReceivedByCitizenKg(e.target.value)} placeholder="e.g., 15" />
            </label>
            <label className="pds-rev-field">
              Cash Charged for NFSA Grain (Rs.)
              <input type="number" step="0.01" value={chargedInr} onChange={(e) => setChargedInr(e.target.value)} placeholder="0" />
            </label>
            <label className="pds-rev-field">
              Printed e-PoS Slip Issued?
              <select value={slipIssued} onChange={(e) => setSlipIssued(e.target.value)}>
                <option value="yes">Yes</option>
                <option value="no">No</option>
                <option value="unknown">Not observed</option>
              </select>
            </label>
          </div>

          <div style={{ marginTop: '0.7rem' }}>
            <label className="pds-rev-checkbox-row">
              <input
                type="checkbox"
                checked={stockBoardPresent}
                onChange={(e) => setStockBoardPresent(e.target.checked)}
              />
              <span>Public stock &amp; entitlement display board is visible and legible</span>
            </label>
            <label className="pds-rev-checkbox-row">
              <input
                type="checkbox"
                checked={biometricRefusedNoFallback}
                onChange={(e) => setBiometricRefusedNoFallback(e.target.checked)}
              />
              <span>Biometric authentication failed and no exception fallback was offered</span>
            </label>
          </div>

          <div className="pds-rev-actions">
            <button type="submit" className="pds-rev-btn pds-rev-btn--primary">
              Run Anomaly Check
            </button>
          </div>
        </form>

        {result && (
          <div style={{ marginTop: '1.1rem' }} role="region" aria-live="polite" aria-label="Anomaly analysis result">
            <h3>Analysis Result — Citizen Review Signals Only (Not Officially Confirmed)</h3>
            {result.stockAnalysis && !result.stockAnalysis.valid && (
              <div className="pds-rev-alert pds-rev-alert--danger">
                <strong>Invalid stock input:</strong> {result.stockAnalysis.errors.join(' ')}
              </div>
            )}
            {result.stockAnalysis?.valid && (
              <p>
                <strong>Computed Closing Balance:</strong>{' '}
                {result.stockAnalysis.computedClosingKg !== null
                  ? `${result.stockAnalysis.computedClosingKg} kg`
                  : 'Indeterminate (missing opening, allocation, or distributed qty)'}
                {' · '}
                <strong>Board Status:</strong> {result.stockAnalysis.status}
                {result.stockAnalysis.closingVarianceKg !== null &&
                  ` · Variance: ${result.stockAnalysis.closingVarianceKg > 0 ? '+' : ''}${result.stockAnalysis.closingVarianceKg} kg`}
              </p>
            )}
            {result.findings.length === 0 ? (
              <div className="pds-rev-alert pds-rev-alert--info">
                No anomaly signals triggered for the entered inputs. Remember: absence of a signal here does not certify live shop compliance.
              </div>
            ) : (
              <>
                <ul className="pds-rev-item-list">
                  {result.findings.map((f, idx) => (
                    <li
                      key={`${f.type}-${idx}`}
                      className={`pds-rev-list-item ${f.confidence === 'community_signal_only' ? 'pds-rev-list-item--community' : ''}`}
                    >
                      <div className="pds-rev-row-header">
                        <strong>{f.title}</strong>
                        <div className="pds-rev-badge-group">
                          <span className={severityPillClass(f.severity)}>{f.severity}</span>
                          <span className={f.confidence === 'community_signal_only' ? 'pds-rev-pill pds-rev-pill--community' : 'pds-rev-pill pds-rev-pill--neutral'}>
                            {f.confidence}
                          </span>
                          <span className="pds-rev-pill pds-rev-pill--neutral">Unconfirmed</span>
                        </div>
                      </div>
                      <p style={{ margin: 0 }}>{f.detail}</p>
                    </li>
                  ))}
                </ul>
                <div className="pds-rev-actions">
                  <button type="button" className="pds-rev-btn" onClick={handleCreateDraftFromAnalysis}>
                    Send Top Signal to Review Register Draft
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </section>

      <section className="pds-rev-card" aria-labelledby="pds-config-heading">
        <h2 id="pds-config-heading">Configurable Review Thresholds</h2>
        <form onSubmit={handleApplyConfig}>
          <div className="pds-rev-form-grid">
            <label className="pds-rev-field">
              Closing Balance Tolerance (kg)
              <input
                type="number"
                step="0.5"
                value={configDraft.balanceToleranceKg}
                onChange={(e) => setConfigDraft((d) => ({ ...d, balanceToleranceKg: e.target.value }))}
              />
            </label>
            <label className="pds-rev-field">
              Stock Board Stale Threshold (days)
              <input
                type="number"
                value={configDraft.stockBoardStaleDays}
                onChange={(e) => setConfigDraft((d) => ({ ...d, stockBoardStaleDays: e.target.value }))}
              />
            </label>
            <label className="pds-rev-field">
              Community Report Decay Window (hours)
              <input
                type="number"
                value={configDraft.communityDecayHours}
                onChange={(e) => setConfigDraft((d) => ({ ...d, communityDecayHours: e.target.value }))}
              />
            </label>
            <label className="pds-rev-field">
              Consensus Signal Minimum Count
              <input
                type="number"
                value={configDraft.communityConsensusMinCount}
                onChange={(e) => setConfigDraft((d) => ({ ...d, communityConsensusMinCount: e.target.value }))}
              />
            </label>
          </div>
          <div className="pds-rev-actions">
            <button type="submit" className="pds-rev-btn">Apply Thresholds</button>
          </div>
          {configMessage && <p role="status" style={{ marginTop: '0.45rem' }}>{configMessage}</p>}
        </form>
      </section>

      <section className="pds-rev-card" aria-labelledby="pds-checklist-heading">
        <div className="pds-rev-row-header">
          <h2 id="pds-checklist-heading">Field Verification Checklist ({checkedSet.size}/{VERIFICATION_CHECKLIST.length})</h2>
          <button type="button" className="pds-rev-btn" onClick={onClearCheckedDocs}>Clear Checklist</button>
        </div>
        <div className="pds-rev-progress-track" role="progressbar" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100">
          <div className="pds-rev-progress-fill" style={{ width: `${pct}%` }} />
        </div>
        {VERIFICATION_CHECKLIST.map((item) => (
          <label key={item.id} className="pds-rev-checkbox-row">
            <input
              type="checkbox"
              checked={checkedSet.has(item.id)}
              onChange={() => onToggleDoc(item.id)}
            />
            <span><strong>{item.group}:</strong> {item.label}</span>
          </label>
        ))}
      </section>
    </div>
  );
}

export function SourcesDirectoryPanel({ referenceDate, config }) {
  const [tier, setTier] = useState('all');
  const [quality, setQuality] = useState('all');
  const [query, setQuery] = useState('');
  const [draftSourceId, setDraftSourceId] = useState(OFFICIAL_SOURCES[0].id);
  const [draftIssue, setDraftIssue] = useState('');
  const [draftOutput, setDraftOutput] = useState('');
  const [draftNotice, setDraftNotice] = useState('');

  const filtered = useMemo(
    () => filterOfficialSources({ tier, quality, query, referenceDate, config }),
    [tier, quality, query, referenceDate, config],
  );

  const handleGenerateCorrection = (e) => {
    e.preventDefault();
    const res = buildSourceCorrectionDraft({
      sourceId: draftSourceId,
      issueSummary: draftIssue,
    });
    if (!res.ok) {
      setDraftNotice(res.error);
      setDraftOutput('');
      return;
    }
    setDraftNotice('Local source correction draft prepared. Nothing is transmitted automatically.');
    setDraftOutput(res.text);
  };

  return (
    <div className="pds-rev-panel">
      <section className="pds-rev-card" aria-labelledby="pds-sources-heading">
        <h2 id="pds-sources-heading">Official Source References &amp; Freshness Tracking</h2>
        <div className="pds-rev-form-grid">
          <label className="pds-rev-field">
            Authority Tier
            <select value={tier} onChange={(e) => setTier(e.target.value)}>
              <option value="all">All tiers</option>
              <option value="central">Central (GoI)</option>
              <option value="state">State / UT</option>
            </select>
          </label>
          <label className="pds-rev-field">
            Freshness / Quality State
            <select value={quality} onChange={(e) => setQuality(e.target.value)}>
              <option value="all">All states</option>
              <option value="verified">Verified (&lt;=90d)</option>
              <option value="aging">Aging (91–180d)</option>
              <option value="stale">Stale (&gt;180d)</option>
              <option value="incomplete">Incomplete metadata</option>
              <option value="conflicting">Conflicting</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </label>
          <label className="pds-rev-field">
            Search Sources
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., Karnataka, stale, TNPDS"
            />
          </label>
        </div>

        <ul className="pds-rev-item-list">
          {filtered.length === 0 && (
            <li className="pds-rev-list-item" role="status">No official sources match these filters.</li>
          )}
          {filtered.map((src) => (
            <li key={src.id} className="pds-rev-list-item">
              <div className="pds-rev-row-header">
                <strong>{src.title}</strong>
                <div className="pds-rev-badge-group">
                  <span className={freshnessPillClass(src.freshness.status)}>{src.freshness.label}</span>
                  <span className="pds-rev-pill pds-rev-pill--neutral">{src.reviewState}</span>
                  <span className="pds-rev-pill pds-rev-pill--neutral">{src.stateCode}</span>
                </div>
              </div>
              <p style={{ margin: '0.2rem 0' }}>{src.scope}</p>
              <p style={{ margin: '0.2rem 0', fontSize: '0.84rem' }}>
                <strong>Publisher:</strong> {src.publisher} ·{' '}
                <strong>Effective:</strong> {src.effectiveDate || 'Unavailable'} ·{' '}
                <strong>Last Verified:</strong> {src.lastVerified || 'Not verified'}
              </p>
              {src.freshness.reason && (
                <p style={{ margin: '0.25rem 0', fontSize: '0.85rem', color: '#92400e' }}>
                  <strong>Caution:</strong> {src.freshness.reason}
                </p>
              )}
              {isSafeHttpsUrl(src.url) && (
                <a href={src.url} target="_blank" rel="noopener noreferrer">
                  {src.url}
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="pds-rev-card" aria-labelledby="pds-correction-heading">
        <h2 id="pds-correction-heading">Source Correction Report Draft</h2>
        <form onSubmit={handleGenerateCorrection}>
          <div className="pds-rev-form-grid">
            <label className="pds-rev-field">
              Source Entry
              <select value={draftSourceId} onChange={(e) => setDraftSourceId(e.target.value)}>
                {OFFICIAL_SOURCES.map((s) => (
                  <option key={s.id} value={s.id}>{s.title}</option>
                ))}
              </select>
            </label>
            <label className="pds-rev-field pds-rev-field--full">
              What changed or needs review?
              <textarea
                rows="3"
                value={draftIssue}
                onChange={(e) => setDraftIssue(e.target.value)}
                placeholder="Describe updated GO number, changed distribution cycle, or broken portal link (no personal data)."
              />
            </label>
          </div>
          <div className="pds-rev-actions">
            <button type="submit" className="pds-rev-btn pds-rev-btn--primary">Prepare Correction Draft</button>
          </div>
        </form>
        {draftNotice && <p role="status" style={{ marginTop: '0.45rem' }}>{draftNotice}</p>}
        {draftOutput && <pre className="pds-rev-pre">{draftOutput}</pre>}
      </section>
    </div>
  );
}

export function ReviewRegisterPanel({
  records,
  communityReports,
  stateCode,
  referenceDate,
  prefillDraft,
  onClearPrefill,
  onAddRecord,
  onTransitionRecord,
  onLoadSamples,
  onPurgeLocalData,
}) {
  const [maskedRef, setMaskedRef] = useState('');
  const [maskedShopCode, setMaskedShopCode] = useState(prefillDraft?.maskedShopCode || 'FPS-UP-LKO-014');
  const [recState, setRecState] = useState(prefillDraft?.stateCode || stateCode);
  const [districtLabel, setDistrictLabel] = useState('');
  const [anomalyType, setAnomalyType] = useState(prefillDraft?.anomalyType || 'stock_closing_mismatch');
  const [severity, setSeverity] = useState(prefillDraft?.severity || ANOMALY_SEVERITIES.MEDIUM);
  const [observedDate, setObservedDate] = useState(prefillDraft?.observedDate || referenceDate);
  const [summary, setSummary] = useState(prefillDraft?.summary || '');
  const [evidenceNotes, setEvidenceNotes] = useState(prefillDraft?.evidenceNotes || '');
  const [formNotice, setFormNotice] = useState('');
  const [formErrors, setFormErrors] = useState([]);

  const [filterState, setFilterState] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterQuery, setFilterQuery] = useState('');
  const [exportPreview, setExportPreview] = useState('');

  const visibleRecords = useMemo(
    () => filterReviewRecords(records, { stateCode: filterState, reviewState: filterStatus, query: filterQuery }),
    [records, filterState, filterStatus, filterQuery],
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = createSanitizedReviewRecord({
      maskedRef,
      maskedShopCode,
      stateCode: recState,
      districtLabel,
      anomalyType,
      severity,
      observedDate,
      summary,
      evidenceNotes,
      reviewState: REVIEW_STATES.INTAKE,
    });
    if (!res.ok) {
      setFormErrors(res.errors);
      setFormNotice('');
      return;
    }
    setFormErrors([]);
    onAddRecord(res.record);
    setFormNotice(
      res.redactions.length > 0
        ? `Saved locally. Redacted sensitive patterns: ${res.redactions.join(', ')}.`
        : 'Saved locally as unconfirmed user-entered review.',
    );
    setMaskedRef('');
    setSummary('');
    setEvidenceNotes('');
    if (prefillDraft) onClearPrefill();
  };

  return (
    <div className="pds-rev-panel">
      <section className="pds-rev-card" aria-labelledby="pds-reg-form-heading">
        <div className="pds-rev-row-header">
          <h2 id="pds-reg-form-heading">Privacy-Safe Local Anomaly Review Register</h2>
          <div className="pds-rev-actions" style={{ marginTop: 0 }}>
            <button type="button" className="pds-rev-btn" onClick={onLoadSamples}>
              Load Illustrative Samples
            </button>
            <button type="button" className="pds-rev-btn pds-rev-btn--danger" onClick={onPurgeLocalData}>
              Delete Saved Local Data
            </button>
          </div>
        </div>
        <p>All records saved here stay in your browser and remain marked <strong>Not officially confirmed</strong>.</p>

        <form onSubmit={handleSubmit}>
          <div className="pds-rev-form-grid">
            <label className="pds-rev-field">
              Masked Review Ref
              <input value={maskedRef} onChange={(e) => setMaskedRef(e.target.value)} placeholder="PDS-REV-2026-101" />
            </label>
            <label className="pds-rev-field">
              Masked FPS Code
              <input value={maskedShopCode} onChange={(e) => setMaskedShopCode(e.target.value)} placeholder="FPS-UP-LKO-014" />
            </label>
            <label className="pds-rev-field">
              State / UT
              <select value={recState} onChange={(e) => setRecState(e.target.value)}>
                {Object.values(JURISDICTION_PROFILES).map((p) => (
                  <option key={p.stateCode} value={p.stateCode}>{p.stateName}</option>
                ))}
              </select>
            </label>
            <label className="pds-rev-field">
              Observed Date
              <input type="date" value={observedDate} onChange={(e) => setObservedDate(e.target.value)} />
            </label>
            <label className="pds-rev-field">
              Anomaly Category
              <select value={anomalyType} onChange={(e) => setAnomalyType(e.target.value)}>
                {ANOMALY_TYPES.map((a) => (
                  <option key={a.id} value={a.id}>{a.label}</option>
                ))}
              </select>
            </label>
            <label className="pds-rev-field">
              Severity
              <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
                {Object.values(ANOMALY_SEVERITIES).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="pds-rev-field">
              District / Block Label (optional)
              <input value={districtLabel} onChange={(e) => setDistrictLabel(e.target.value)} placeholder="e.g., Block North" />
            </label>
            <label className="pds-rev-field pds-rev-field--full">
              Short Summary
              <input value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Brief factual summary without personal identifiers" />
            </label>
            <label className="pds-rev-field pds-rev-field--full">
              Evidence Notes (auto-redacts Aadhaar, ration card, phone, email, OTP, labeled names)
              <textarea rows="3" value={evidenceNotes} onChange={(e) => setEvidenceNotes(e.target.value)} />
            </label>
          </div>
          <div className="pds-rev-actions">
            <button type="submit" className="pds-rev-btn pds-rev-btn--primary">Save Review Entry Locally</button>
          </div>
        </form>

        {formErrors.length > 0 && (
          <div className="pds-rev-alert pds-rev-alert--danger" role="alert" style={{ marginTop: '0.75rem' }}>
            <ul>{formErrors.map((err) => <li key={err}>{err}</li>)}</ul>
          </div>
        )}
        {formNotice && <p role="status" style={{ marginTop: '0.5rem' }}>{formNotice}</p>}
      </section>

      <section className="pds-rev-card" aria-labelledby="pds-reg-list-heading">
        <div className="pds-rev-row-header">
          <h2 id="pds-reg-list-heading">Saved Review Entries ({visibleRecords.length})</h2>
          <div className="pds-rev-actions" style={{ marginTop: 0 }}>
            <button type="button" className="pds-rev-btn" onClick={() => setExportPreview(exportReviewsAsText(visibleRecords))}>
              Preview Text Brief
            </button>
            <button type="button" className="pds-rev-btn" onClick={() => setExportPreview(exportReviewsAsCsv(visibleRecords))}>
              Preview CSV
            </button>
            <button type="button" className="pds-rev-btn" onClick={() => setExportPreview(exportReviewsAsJson(visibleRecords, communityReports))}>
              Preview JSON
            </button>
          </div>
        </div>

        <div className="pds-rev-form-grid">
          <label className="pds-rev-field">
            Filter State
            <select value={filterState} onChange={(e) => setFilterState(e.target.value)}>
              <option value="all">All states</option>
              {Object.values(JURISDICTION_PROFILES).map((p) => (
                <option key={p.stateCode} value={p.stateCode}>{p.stateName}</option>
              ))}
            </select>
          </label>
          <label className="pds-rev-field">
            Filter Review State
            <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
              <option value="all">All review states</option>
              {Object.entries(REVIEW_STATE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </label>
          <label className="pds-rev-field">
            Search Records
            <input value={filterQuery} onChange={(e) => setFilterQuery(e.target.value)} placeholder="Ref, FPS code, summary" />
          </label>
        </div>

        {visibleRecords.length === 0 ? (
          <p role="status" style={{ marginTop: '0.75rem' }}>
            No review records yet. Add one above or load illustrative samples to inspect the workflow.
          </p>
        ) : (
          <ul className="pds-rev-item-list">
            {visibleRecords.map((rec) => {
              const nextStates = ALLOWED_REVIEW_TRANSITIONS[rec.reviewState] || [];
              return (
                <li key={rec.id} className="pds-rev-list-item">
                  <div className="pds-rev-row-header">
                    <strong>{rec.maskedRef} · {rec.maskedShopCode}</strong>
                    <div className="pds-rev-badge-group">
                      <span className={severityPillClass(rec.severity)}>{rec.severity}</span>
                      <span className="pds-rev-pill pds-rev-pill--neutral">
                        {REVIEW_STATE_LABELS[rec.reviewState]?.label || rec.reviewState}
                      </span>
                      <span className="pds-rev-pill pds-rev-pill--stale">
                        {rec.isIllustrativeSample ? 'Illustrative Sample' : 'User-entered · Unconfirmed'}
                      </span>
                    </div>
                  </div>
                  <p style={{ margin: '0.25rem 0' }}>{rec.summary}</p>
                  {rec.evidenceNotes && <p style={{ margin: '0.2rem 0', fontSize: '0.86rem' }}>{rec.evidenceNotes}</p>}
                  <p style={{ margin: '0.25rem 0', fontSize: '0.82rem', opacity: 0.85 }}>
                    {formatStateLabel(rec.stateCode)} · Observed {rec.observedDate} · Category: {rec.anomalyType}
                  </p>
                  {nextStates.length > 0 && (
                    <div className="pds-rev-actions">
                      {nextStates.map((next) => (
                        <button
                          key={next}
                          type="button"
                          className="pds-rev-btn"
                          onClick={() => {
                            if (canTransitionReviewState(rec.reviewState, next)) {
                              onTransitionRecord(rec.id, next);
                            }
                          }}
                        >
                          Move to: {REVIEW_STATE_LABELS[next]?.label || next}
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {exportPreview && (
          <div style={{ marginTop: '1rem' }}>
            <h3>Export Preview (Local Only)</h3>
            <pre className="pds-rev-pre">{exportPreview}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

export function CommunityAndHelpPanel({
  communityReports,
  stateCode,
  referenceDate,
  config,
  onAddCommunityReport,
}) {
  const [maskedShopCode, setMaskedShopCode] = useState('FPS-UP-LKO-014');
  const [obsState, setObsState] = useState(stateCode);
  const [observationType, setObservationType] = useState(COMMUNITY_OBSERVATION_TYPES[0].id);
  const [note, setNote] = useState('');
  const [commErrors, setCommErrors] = useState([]);
  const [commNotice, setCommNotice] = useState('');

  const evaluated = useMemo(
    () =>
      evaluateCommunityReports(communityReports, {
        referenceDate,
        decayHours: config.communityDecayHours,
        consensusMinCount: config.communityConsensusMinCount,
      }),
    [communityReports, referenceDate, config.communityDecayHours, config.communityConsensusMinCount],
  );

  const handleAddObservation = (e) => {
    e.preventDefault();
    const res = createSanitizedCommunityReport(
      {
        maskedShopCode,
        stateCode: obsState,
        observationType,
        note,
        reportedAt: `${referenceDate}T14:00:00Z`,
      },
      referenceDate,
    );
    if (!res.ok) {
      setCommErrors(res.errors);
      setCommNotice('');
      return;
    }
    setCommErrors([]);
    onAddCommunityReport(res.report);
    setCommNotice(
      res.redactions.length > 0
        ? `Unverified community observation saved separately. Redacted: ${res.redactions.join(', ')}.`
        : 'Unverified community observation saved separately. It does not alter official records.',
    );
    setNote('');
  };

  return (
    <div className="pds-rev-panel">
      <div className="pds-rev-alert pds-rev-alert--community" role="note">
        <h2>Strict Separation: Unverified Community Observations</h2>
        <p>
          Reports in this section are <strong>unverified citizen observations</strong> stored separately from official source disclosures and stock ledgers.
          They can never auto-confirm a violation or change official stock balances. Reports older than{' '}
          <strong>{config.communityDecayHours} hours</strong> automatically move to archived status.
        </p>
      </div>

      {evaluated.consensusShops.length > 0 && (
        <section className="pds-rev-card pds-rev-card--community" aria-label="Community cross-check signals">
          <h3>Fresh Cross-Check Signals (&gt;={config.communityConsensusMinCount} unverified reports)</h3>
          <ul className="pds-rev-item-list">
            {evaluated.consensusShops.map((sig) => (
              <li key={sig.maskedShopCode} className="pds-rev-list-item pds-rev-list-item--community">
                <strong>{sig.maskedShopCode}</strong> — {sig.activeCount} active unverified report(s).{' '}
                <span>{sig.signalLabel}. Official confirmation: No.</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="pds-rev-card pds-rev-card--community" aria-labelledby="pds-comm-form-heading">
        <h2 id="pds-comm-form-heading">Log a Separate Unverified Field Observation (Local Only)</h2>
        <form onSubmit={handleAddObservation}>
          <div className="pds-rev-form-grid">
            <label className="pds-rev-field">
              Masked FPS Code
              <input value={maskedShopCode} onChange={(e) => setMaskedShopCode(e.target.value)} />
            </label>
            <label className="pds-rev-field">
              State / UT
              <select value={obsState} onChange={(e) => setObsState(e.target.value)}>
                {Object.values(JURISDICTION_PROFILES).map((p) => (
                  <option key={p.stateCode} value={p.stateCode}>{p.stateName}</option>
                ))}
              </select>
            </label>
            <label className="pds-rev-field">
              Observation Category
              <select value={observationType} onChange={(e) => setObservationType(e.target.value)}>
                {COMMUNITY_OBSERVATION_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </label>
            <label className="pds-rev-field pds-rev-field--full">
              Factual Observation (no names, phone numbers, Aadhaar, or ration card numbers)
              <textarea rows="3" value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
          </div>
          <div className="pds-rev-actions">
            <button type="submit" className="pds-rev-btn pds-rev-btn--primary">
              Add Unverified Observation
            </button>
          </div>
        </form>
        {commErrors.length > 0 && (
          <div className="pds-rev-alert pds-rev-alert--danger" role="alert" style={{ marginTop: '0.7rem' }}>
            <ul>{commErrors.map((err) => <li key={err}>{err}</li>)}</ul>
          </div>
        )}
        {commNotice && <p role="status" style={{ marginTop: '0.5rem' }}>{commNotice}</p>}
      </section>

      <section className="pds-rev-card pds-rev-card--community" aria-labelledby="pds-comm-active-heading">
        <h2 id="pds-comm-active-heading">
          Active Unverified Reports ({evaluated.active.length}) · Archived Stale ({evaluated.archived.length})
        </h2>
        <ul className="pds-rev-item-list">
          {evaluated.active.length === 0 && (
            <li className="pds-rev-list-item pds-rev-list-item--community">No active unverified community reports inside the {config.communityDecayHours}h window.</li>
          )}
          {evaluated.active.map((rep) => (
            <li key={rep.id} className="pds-rev-list-item pds-rev-list-item--community">
              <div className="pds-rev-row-header">
                <strong>{rep.maskedShopCode} · {rep.observationType}</strong>
                <div className="pds-rev-badge-group">
                  <span className="pds-rev-pill pds-rev-pill--community">Unverified Community</span>
                  <span className="pds-rev-pill pds-rev-pill--neutral">{rep.ageHours ?? '?'}h old</span>
                </div>
              </div>
              <p style={{ margin: '0.2rem 0' }}>{rep.note}</p>
              <small>Reported: {rep.reportedAt} · Alters official record: No</small>
            </li>
          ))}
        </ul>

        {evaluated.archived.length > 0 && (
          <div style={{ marginTop: '0.9rem' }}>
            <h3>Archived (&gt;{config.communityDecayHours}h Decay Window)</h3>
            <ul className="pds-rev-item-list">
              {evaluated.archived.map((rep) => (
                <li key={rep.id} className="pds-rev-list-item">
                  <strong>{rep.maskedShopCode} · {rep.observationType}</strong> — <span className="pds-rev-pill pds-rev-pill--stale">Archived stale</span>
                  <p style={{ margin: '0.2rem 0', fontSize: '0.88rem' }}>{rep.note}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="pds-rev-card" aria-labelledby="pds-related-heading">
        <h2 id="pds-related-heading">Related Civic Help Setu Tools</h2>
        <ul className="pds-rev-links">
          <li><Link to="/pds-shops">Fair Price Shop Service Board</Link></li>
          <li><Link to="/pds-inspection-disclosure">PDS Inspection &amp; Stock Disclosure Checklist</Link></li>
          <li><Link to="/pds-epos-case-builder">e-PoS Ration Denial Case Builder</Link></li>
          <li><Link to="/pds-weighing-scale-tracker">PDS Weighing Scale Verification Tracker</Link></li>
          <li><Link to="/nfsa-ration-workspace">NFSA Ration Entitlement Dispute Workspace</Link></li>
          <li><Link to="/ration-portability-troubleshooter">ONORC Portability Troubleshooter</Link></li>
          <li><Link to="/grievance-department-routing">Grievance Department Routing</Link></li>
          <li><Link to="/learn/fair-price-shop-stock-entitlement-verification">FPS Stock Display Verification Guide</Link></li>
        </ul>
      </section>

      <section className="pds-rev-card" aria-labelledby="pds-glossary-heading">
        <h2 id="pds-glossary-heading">Plain-Language Glossary</h2>
        <dl style={{ margin: 0, display: 'grid', gap: '0.55rem' }}>
          {GLOSSARY_TERMS.map((g) => (
            <div key={g.term}>
              <dt><strong>{g.term}</strong> ({g.hi})</dt>
              <dd style={{ margin: '0.1rem 0 0 1rem', fontSize: '0.9rem' }}>{g.meaning}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
