import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { LanguageContext, SUPPORTED_LANGUAGES } from '../../context/LanguageContext.jsx';
import { getServiceFallbackStatus } from '../../utils/translationCoverage.js';
import { safeHttpUrl } from '../../utils/safeContent.js';
import { PETITION_PRINT_BODY_STYLE, fillTextPrintWindow } from '../../utils/printHtml.js';
import {
  APPRENTICESHIP_OPPORTUNITIES,
  APPRENTICESHIP_PROGRAMMES,
  FIXTURE_REFERENCE_NOW,
  OFFICIAL_GUIDANCE_BENCHMARKS,
  PRE_JOINING_CHECKLIST_ITEMS,
  PROGRAMME_NOTICE_CHANGES,
} from './__fixtures__/apprenticeshipFixtures.js';
import {
  DISCREPANCY_CATEGORIES,
  DISCREPANCY_FIELDS,
  DISTINCT_FROM_INTERNSHIP_NOTICE,
  JOURNEY_STAGES,
  NON_ACCUSATION_REPORTING_NOTICE,
  NON_CERTIFICATION_NOTICE,
  OPPORTUNITY_FIELD_KEYS,
  OPPORTUNITY_FIELD_LABELS,
  PROGRAMME_FRAMEWORKS,
  PROGRESS_STATUSES,
  REGISTRY_VS_CLAIM_NOTICE,
  buildDiscrepancySummary,
  buildExplorerSnapshot,
  buildPrintableEvidencePacket,
  detectComplianceCertificationPrompt,
  scanSensitiveAndAccusatoryInput,
} from './apprenticeshipExplorerModel.js';
import {
  APPRENTICESHIP_GLOSSARY,
  getApprenticeshipExplorerLocale,
} from './apprenticeshipExplorerLocales.js';
import {
  createInitialProgress,
  deleteApprenticeshipExplorerProgress,
  exportApprenticeshipDraftJson,
  importApprenticeshipDraftJson,
  readApprenticeshipExplorerProgress,
  saveApprenticeshipExplorerProgress,
} from './apprenticeshipExplorerStorage.js';
import './ApprenticeshipComplianceExplorer.css';

const TAB_KEYS = ['opportunities', 'compare', 'notices', 'checklist', 'reports'];

const STAGE_LABELS = {
  verify_public_registration: '1. Verify Public Portal & Establishment Registration',
  inspect_six_fields_separately: '2. Inspect Employer, Establishment, Trade, Duration, Stipend & Mentor Separately',
  compare_against_official_guidance: '3. Compare Disclosed Terms Against Official Guidance',
  track_notice_eligibility_changes: '4. Review Programme Notice & Eligibility Rule Changes',
  complete_pre_joining_checklist: '5. Complete Pre-Joining Checklist & Save Local Evidence',
  report_neutral_discrepancy: '6. Log Neutral Discrepancy Observation (Optional)',
};

const PROGRESS_LABELS = {
  not_started: 'Not started',
  in_progress: 'Inspecting registration & separated fields',
  terms_compared: 'Compared disclosed terms against official guidance',
  checklist_verified: 'Pre-joining verification checklist completed',
  clarification_saved_locally: 'Written questions / evidence packet saved locally',
};

const DISCREPANCY_CATEGORY_LABELS = {
  stipend_below_prescribed_floor: 'Disclosed stipend is below prescribed statutory minimum floor',
  establishment_id_mismatch: 'Establishment portal code or worksite does not match registry',
  training_duration_deviates_from_trade_norm: 'Training duration or Basic Training hours deviate from trade norm',
  mentor_details_undisclosed: 'Mentor qualification or supervision arrangement missing',
  unverified_claim_presented_as_approved: 'Unverified employer claim presented as regulator-confirmed',
  outdated_scheme_notice_cited: 'Opportunity cites superseded or expired programme notice',
  missing_grievance_route: 'Official apprenticeship grievance contact missing or unclear',
  stale_or_broken_registry_link: 'Official apprenticeship portal or annexure link is stale/broken',
};

function verificationBadgeClass(status) {
  if (status === 'registry_verified' || status === 'current' || status === 'matches_guidance' || status === 'matches_registry_record') {
    return 'ace-badge ace-badge--ok';
  }
  if (
    status === 'employer_claimed_unverified' ||
    status === 'partially_corroborated' ||
    status === 'changed' ||
    status === 'stale_record' ||
    status === 'stale' ||
    status === 'unverified_claim_confirm_on_portal' ||
    status === 'within_guidance_unverified_claim' ||
    status === 'meets_floor_unverified_claim'
  ) {
    return 'ace-badge ace-badge--warn';
  }
  if (
    status === 'discrepancy_flagged' ||
    status === 'missing_disclosure' ||
    status === 'below_prescribed_floor' ||
    status === 'deviates_from_guidance' ||
    status === 'cites_superseded_notice' ||
    status === 'broken_link' ||
    status === 'expired' ||
    status === 'conflicting' ||
    status === 'conflicting_records'
  ) {
    return 'ace-badge ace-badge--danger';
  }
  return 'ace-badge ace-badge--neutral';
}

function originCardClass(origin) {
  if (origin === 'registry_fact') return 'ace-card ace-card--registry';
  if (origin === 'missing_disclosure') return 'ace-card ace-card--missing';
  return 'ace-card ace-card--claim';
}

function downloadTextFile(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

function FieldEvidenceCard({ field, locale }) {
  const safeUrl = safeHttpUrl(field.source?.sourceUrl || '');
  const originLabel = locale.originBadges[field.origin] || field.origin;
  const statusLabel = locale.verificationBadges[field.verificationStatus] || field.verificationStatus;

  return (
    <article
      className={originCardClass(field.origin)}
      data-field-key={field.fieldKey}
      data-origin={field.origin}
      data-verification-status={field.verificationStatus}
      data-regulator-confirmed={String(field.isRegulatorConfirmed)}
    >
      <div className="ace-badges">
        <span className={field.origin === 'registry_fact' ? 'ace-badge ace-badge--registry' : 'ace-badge ace-badge--warn'}>
          {originLabel}
        </span>
        <span className={verificationBadgeClass(field.verificationStatus)}>{statusLabel}</span>
      </div>
      <h3 style={{ marginTop: 0, marginBottom: '0.35rem', fontSize: '1rem' }}>{field.label}</h3>
      <p style={{ margin: '0 0 0.5rem 0', fontWeight: 500 }}>{field.valueSummary}</p>
      {field.downgradeReason && (
        <p role="note" style={{ fontSize: '0.82rem', color: '#92400e', margin: '0.25rem 0' }}>
          {field.downgradeReason}
        </p>
      )}
      <div className="ace-meta">
        <div>
          <strong>Regulator-confirmed:</strong>{' '}
          {field.isRegulatorConfirmed ? 'Yes (Public registry record)' : 'No (Do not treat as regulator-confirmed)'}
        </div>
        <div>
          <strong>Source:</strong> {field.source?.sourceTitle || 'Not recorded'}
        </div>
        <div>
          <strong>Issuing / submitting body:</strong> {field.source?.issuingAuthority || 'Not specified'}
        </div>
        <div>
          <strong>Official source link:</strong>{' '}
          {safeUrl ? (
            <a href={safeUrl} target="_blank" rel="noopener noreferrer">
              {safeUrl}
            </a>
          ) : (
            <span>Unavailable / not linked</span>
          )}
        </div>
        <div>
          <strong>Published:</strong> {field.source?.publishedAt || 'Not listed'} ·{' '}
          <strong>Verified at:</strong> {field.sourceEvaluation?.verifiedAt || 'Unverified'} ·{' '}
          <strong>Link health:</strong> {field.sourceEvaluation?.status || 'unverified'}
        </div>
      </div>
    </article>
  );
}

export default function ApprenticeshipComplianceExplorer({
  offlineOverride = false,
  initialTab = 'opportunities',
  referenceNow = FIXTURE_REFERENCE_NOW,
} = {}) {
  const langCtx = useContext(LanguageContext);
  const language = langCtx?.language || 'en';
  const setLanguage = langCtx?.setLanguage;
  const locale = getApprenticeshipExplorerLocale(language);
  const fallbackStatus = useMemo(() => getServiceFallbackStatus(language), [language]);

  const headingId = useId();
  const tabRefs = useRef({});
  const [activeTab, setActiveTab] = useState(TAB_KEYS.includes(initialTab) ? initialTab : 'opportunities');
  const [plainLanguage, setPlainLanguage] = useState(false);
  const [lowBandwidth, setLowBandwidth] = useState(Boolean(offlineOverride));

  const [programmeFilter, setProgrammeFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchText, setSearchText] = useState('');
  const [selectedOpportunityId, setSelectedOpportunityId] = useState(APPRENTICESHIP_OPPORTUNITIES[0].id);
  const [certificationQuestion, setCertificationQuestion] = useState('');
  const [certificationNotice, setCertificationNotice] = useState('');

  const [progress, setProgress] = useState(() => {
    try {
      const saved = readApprenticeshipExplorerProgress();
      if (saved && saved.consentGranted) return saved;
    } catch {
      // Fallback safely to in-memory state if saved progress is corrupted.
    }
    return createInitialProgress(APPRENTICESHIP_OPPORTUNITIES[0]);
  });
  const [storageNotice, setStorageNotice] = useState('');
  const [importText, setImportText] = useState('');

  const [discrepancyField, setDiscrepancyField] = useState('stipendDisclosure');
  const [discrepancyCategory, setDiscrepancyCategory] = useState('stipend_below_prescribed_floor');
  const [discrepancyText, setDiscrepancyText] = useState('');
  const [discrepancySourceUrl, setDiscrepancySourceUrl] = useState('https://apprenticeshipindia.gov.in/');
  const [discrepancyConsent, setDiscrepancyConsent] = useState(false);
  const [discrepancyNotice, setDiscrepancyNotice] = useState('');
  const [submittingDiscrepancy, setSubmittingDiscrepancy] = useState(false);
  const [publicSummary, setPublicSummary] = useState(() => buildDiscrepancySummary([]));

  const snapshot = useMemo(
    () =>
      buildExplorerSnapshot({
        opportunities: APPRENTICESHIP_OPPORTUNITIES,
        notices: PROGRAMME_NOTICE_CHANGES,
        programmes: APPRENTICESHIP_PROGRAMMES,
        guidanceBenchmarks: OFFICIAL_GUIDANCE_BENCHMARKS,
        filters: {
          programme: programmeFilter,
          state: stateFilter,
          status: statusFilter,
          search: searchText,
        },
        nowMs: referenceNow,
      }),
    [programmeFilter, stateFilter, statusFilter, searchText, referenceNow]
  );

  const selectedOpportunity = useMemo(
    () =>
      snapshot.opportunities.find((opp) => opp.id === selectedOpportunityId) ||
      snapshot.opportunities[0] ||
      null,
    [snapshot.opportunities, selectedOpportunityId]
  );

  const availableStates = useMemo(() => {
    const set = new Set();
    for (const opp of APPRENTICESHIP_OPPORTUNITIES) {
      for (const s of opp.jurisdiction?.states || []) set.add(s);
    }
    return [...set].sort();
  }, []);

  useEffect(() => {
    if (offlineOverride || lowBandwidth || typeof fetch !== 'function') return;
    let active = true;
    Promise.resolve(fetch('/api/apprenticeship-compliance-reports', { cache: 'no-store' }))
      .then((res) => (res && res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && Array.isArray(data.buckets)) {
          setPublicSummary(data);
        }
      })
      .catch(() => {
        // Keep embedded offline-safe aggregate summary on network unavailability.
      });
    return () => {
      active = false;
    };
  }, [offlineOverride, lowBandwidth]);

  const handleTabKeyDown = useCallback(
    (event, currentKey) => {
      const idx = TAB_KEYS.indexOf(currentKey);
      let nextIdx = -1;
      if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_KEYS.length;
      else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_KEYS.length) % TAB_KEYS.length;
      else if (event.key === 'Home') nextIdx = 0;
      else if (event.key === 'End') nextIdx = TAB_KEYS.length - 1;
      if (nextIdx >= 0) {
        event.preventDefault();
        const nextKey = TAB_KEYS[nextIdx];
        setActiveTab(nextKey);
        tabRefs.current[nextKey]?.focus();
      }
    },
    []
  );

  const persistIfConsented = (nextProgress) => {
    setProgress(nextProgress);
    if (nextProgress.consentGranted) {
      try {
        const saved = saveApprenticeshipExplorerProgress(nextProgress);
        setProgress(saved);
        setStorageNotice('Checklist and notes saved locally on this device (consent granted).');
      } catch (err) {
        setStorageNotice(err.message || 'Could not save locally.');
      }
    }
  };

  const toggleChecklistItem = (itemId) => {
    const exists = progress.completedChecklistIds.includes(itemId);
    const nextIds = exists
      ? progress.completedChecklistIds.filter((id) => id !== itemId)
      : [...progress.completedChecklistIds, itemId];
    persistIfConsented({
      ...progress,
      opportunityId: selectedOpportunity?.id || progress.opportunityId,
      opportunityRevision: selectedOpportunity?.revision || progress.opportunityRevision,
      citedNoticeId: selectedOpportunity?.citedNoticeId || progress.citedNoticeId,
      jurisdictionLabel: selectedOpportunity?.jurisdictionLabel || progress.jurisdictionLabel,
      completedChecklistIds: nextIds,
      status: nextIds.length === PRE_JOINING_CHECKLIST_ITEMS.length ? 'checklist_verified' : 'in_progress',
    });
  };

  const handleToggleConsent = (checked) => {
    if (!checked) {
      deleteApprenticeshipExplorerProgress();
      setProgress((prev) => ({ ...prev, consentGranted: false }));
      setStorageNotice('Local device storage cleared and consent withdrawn (memory-only mode active).');
      return;
    }
    persistIfConsented({
      ...progress,
      consentGranted: true,
      opportunityId: selectedOpportunity?.id || progress.opportunityId,
      opportunityRevision: selectedOpportunity?.revision || progress.opportunityRevision,
      citedNoticeId: selectedOpportunity?.citedNoticeId || progress.citedNoticeId,
    });
  };

  const handlePurgeProgress = () => {
    deleteApprenticeshipExplorerProgress();
    setProgress(createInitialProgress(selectedOpportunity));
    setStorageNotice('All local checklist progress and notes have been purged.');
  };

  const handleExportJson = () => {
    const payload = exportApprenticeshipDraftJson(progress, selectedOpportunity);
    downloadTextFile('apprenticeship-evidence-draft.json', payload, 'application/json;charset=utf-8');
    setStorageNotice('Sanitized JSON draft exported locally.');
  };

  const handleImportJson = () => {
    try {
      const result = importApprenticeshipDraftJson(importText, selectedOpportunity);
      setProgress(result.progress);
      setStorageNotice(
        result.sourceChanged
          ? 'Draft imported. Because the underlying opportunity record or notice version changed, checklist ticks were reset for re-verification.'
          : 'Sanitized draft restored into memory.'
      );
      setImportText('');
    } catch (err) {
      setStorageNotice(err.message || 'Could not import JSON draft.');
    }
  };

  const handlePrintSummary = () => {
    const text = buildPrintableEvidencePacket({
      opportunity: selectedOpportunity,
      comparison: selectedOpportunity?.comparison,
      progress,
      checklistItems: PRE_JOINING_CHECKLIST_ITEMS,
    });
    const printWin = typeof window !== 'undefined' && typeof window.open === 'function' ? window.open('', '_blank') : null;
    if (printWin && printWin.document) {
      fillTextPrintWindow(
        printWin,
        'Apprenticeship Evidence Packet — Civic Help Setu',
        text,
        PETITION_PRINT_BODY_STYLE
      );
      if (typeof printWin.print === 'function') printWin.print();
    } else {
      downloadTextFile('apprenticeship-evidence-packet.txt', text, 'text/plain;charset=utf-8');
    }
    setStorageNotice('Printable offline evidence packet prepared.');
  };

  const handleCertificationCheck = (event) => {
    event.preventDefault();
    const cert = detectComplianceCertificationPrompt(certificationQuestion);
    if (cert.refused) {
      setCertificationNotice(cert.notice);
      return;
    }
    setCertificationNotice(
      'Review each separated field and comparison row above, then verify your contract directly on apprenticeshipindia.gov.in or nats.education.gov.in. Civic Help Setu never certifies employer compliance.'
    );
  };

  const handleDiscrepancySubmit = async (event) => {
    event.preventDefault();
    setDiscrepancyNotice('');
    if (!selectedOpportunity) {
      setDiscrepancyNotice('Select an apprenticeship record first.');
      return;
    }
    if (!discrepancyConsent) {
      setDiscrepancyNotice('Confirm the privacy and non-accusation statement before submitting.');
      return;
    }
    const scan = scanSensitiveAndAccusatoryInput({
      observedMismatch: discrepancyText,
      officialSourceUrl: discrepancySourceUrl,
    });
    if (!scan.safe) {
      setDiscrepancyNotice(scan.message);
      return;
    }
    const cert = detectComplianceCertificationPrompt(discrepancyText);
    if (cert.refused) {
      setDiscrepancyNotice(cert.notice);
      return;
    }
    if (discrepancyText.trim().length < 10) {
      setDiscrepancyNotice('Describe the observed term mismatch neutrally in at least 10 characters.');
      return;
    }

    if (offlineOverride || lowBandwidth) {
      setDiscrepancyNotice(
        'Offline mode active: discrepancy observations are not transmitted. Download your printable packet or submit when online.'
      );
      return;
    }

    setSubmittingDiscrepancy(true);
    try {
      const res = await fetch('/api/apprenticeship-compliance-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consent: true,
          opportunityId: selectedOpportunity.id,
          programmeFramework: selectedOpportunity.programmeFramework,
          fieldKey: discrepancyField,
          category: discrepancyCategory,
          observedMismatch: discrepancyText.trim(),
          officialSourceUrl: discrepancySourceUrl.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not queue discrepancy observation.');
      }
      setDiscrepancyText('');
      setDiscrepancyNotice(
        `Observation ${data.reportId} queued for human review. No public accusation was published and official records remain unchanged.`
      );
    } catch (err) {
      setDiscrepancyNotice(err.message || 'Discrepancy submission unavailable right now.');
    } finally {
      setSubmittingDiscrepancy(false);
    }
  };

  const completedCount = progress.completedChecklistIds.length;
  const totalChecklist = PRE_JOINING_CHECKLIST_ITEMS.length;
  const completionPct = totalChecklist ? Math.round((completedCount / totalChecklist) * 100) : 0;

  return (
    <section
      className={`ace-shell ${lowBandwidth ? 'ace-low-bandwidth' : ''}`}
      aria-labelledby={headingId}
      data-system-certifies-compliance="false"
    >
      <header className="ace-header">
        <div style={{ flex: '1 1 540px' }}>
          <p style={{ margin: '0 0 0.25rem 0', fontSize: '0.8rem', fontWeight: 700, color: '#0f4c81' }}>
            CIVIC HELP SETU · ISSUE #4904 · APPRENTICESHIP COMPLIANCE &amp; TRAINING QUALITY EVIDENCE
          </p>
          <h1 id={headingId} style={{ margin: '0 0 0.45rem 0', fontSize: 'clamp(1.3rem, 2.5vw, 1.75rem)' }}>
            {locale.title}
          </h1>
          <p style={{ margin: 0, color: 'var(--text-secondary, #475569)' }}>{locale.subtitle}</p>
        </div>
        <div className="ace-controls">
          {typeof setLanguage === 'function' && (
            <label className="ace-field" style={{ minWidth: '130px' }}>
              <span>Language</span>
              <select
                className="ace-select"
                aria-label="Interface language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            type="button"
            className={`ace-btn ${plainLanguage ? 'ace-btn--primary' : ''}`}
            aria-pressed={plainLanguage}
            onClick={() => setPlainLanguage((v) => !v)}
          >
            {plainLanguage ? `${locale.plainToggle}: On` : locale.plainToggle}
          </button>
          <button
            type="button"
            className={`ace-btn ${lowBandwidth ? 'ace-btn--primary' : ''}`}
            aria-pressed={lowBandwidth}
            onClick={() => setLowBandwidth((v) => !v)}
          >
            {lowBandwidth ? locale.lowBandwidth : locale.standardView}
          </button>
        </div>
      </header>

      <div className="ace-banner ace-banner--danger" role="note">
        <strong>No Compliance Certification:</strong> {NON_CERTIFICATION_NOTICE}
      </div>
      <div className="ace-banner ace-banner--warn" role="note">
        <strong>Registry Facts vs. Employer Claims:</strong> {REGISTRY_VS_CLAIM_NOTICE}
      </div>
      <div className="ace-banner ace-banner--info" role="note">
        <strong>Scope Boundary:</strong> {DISTINCT_FROM_INTERNSHIP_NOTICE}
        {fallbackStatus.usesEnglishServiceFallback && (
          <span> · Statutory programme records remain in English ({fallbackStatus.serviceContentLanguage}).</span>
        )}
      </div>
      {(offlineOverride || lowBandwidth) && (
        <div className="ace-banner ace-banner--privacy" role="status">
          {locale.offlineBanner}
        </div>
      )}

      <div className="ace-tablist" role="tablist" aria-label="Apprenticeship evidence explorer sections">
        {TAB_KEYS.map((key) => (
          <button
            key={key}
            ref={(el) => {
              tabRefs.current[key] = el;
            }}
            id={`ace-tab-${key}`}
            role="tab"
            type="button"
            className="ace-tab"
            aria-selected={activeTab === key}
            aria-controls={`ace-panel-${key}`}
            tabIndex={activeTab === key ? 0 : -1}
            onClick={() => setActiveTab(key)}
            onKeyDown={(e) => handleTabKeyDown(e, key)}
          >
            {locale.tabs[key]}
          </button>
        ))}
      </div>

      {/* Filters shared across Opportunities & Notice views */}
      <div className="ace-filters" role="search" aria-label="Filter apprenticeship records">
        <label className="ace-field">
          <span>Programme Framework</span>
          <select
            className="ace-select"
            value={programmeFilter}
            onChange={(e) => setProgrammeFilter(e.target.value)}
          >
            <option value="all">All Programmes</option>
            {PROGRAMME_FRAMEWORKS.map((fw) => (
              <option key={fw} value={fw}>
                {fw}
              </option>
            ))}
          </select>
        </label>
        <label className="ace-field">
          <span>State / Jurisdiction</span>
          <select
            className="ace-select"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
          >
            <option value="all">All States</option>
            {availableStates.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </label>
        <label className="ace-field">
          <span>Verification Filter</span>
          <select
            className="ace-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Records</option>
            <option value="unverified_claims">Has Unverified Employer Claims</option>
            <option value="guidance_mismatch">Has Guidance Mismatch / Missing Field</option>
            <option value="stale_or_broken">Has Stale / Broken Source Link</option>
            <option value="conflicting">Has Conflicting Official Records</option>
          </select>
        </label>
        <label className="ace-field">
          <span>Search trade, employer, or notice</span>
          <input
            type="search"
            className="ace-input"
            value={searchText}
            placeholder="e.g. Electrician, NATS, stipend"
            onChange={(e) => setSearchText(e.target.value)}
          />
        </label>
      </div>

      {/* TAB 1: OPPORTUNITY EVIDENCE (6 SEPARATE FIELDS) */}
      <div
        id="ace-panel-opportunities"
        role="tabpanel"
        aria-labelledby="ace-tab-opportunities"
        hidden={activeTab !== 'opportunities'}
      >
        <section aria-label="Official Apprenticeship Portals">
          <h2>Official Registration &amp; Statutory Scheme Portals</h2>
          <div className="ace-grid">
            {snapshot.programmes.map((prog) => {
              const portalHref = safeHttpUrl(prog.portalUrl);
              return (
                <article key={prog.id} className="ace-card ace-card--registry">
                  <div className="ace-badges">
                    <span className="ace-badge ace-badge--registry">{prog.programmeFramework}</span>
                    <span className="ace-badge ace-badge--ok">Official Scheme Portal</span>
                  </div>
                  <h3 style={{ marginTop: 0 }}>{prog.name}</h3>
                  <p style={{ fontSize: '0.88rem' }}>{prog.scopeSummary}</p>
                  <div className="ace-meta">
                    <div>
                      <strong>Governing body:</strong> {prog.governingBody}
                    </div>
                    <div>
                      <strong>Portal:</strong>{' '}
                      {portalHref ? (
                        <a href={portalHref} target="_blank" rel="noopener noreferrer">
                          {portalHref}
                        </a>
                      ) : (
                        <span>Unavailable</span>
                      )}
                    </div>
                    <div>
                      <strong>Verified at:</strong> {prog.verifiedAt}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section aria-label="Select Public Opportunity Record">
          <h2>Public Apprenticeship Opportunity Evidence Records ({snapshot.opportunities.length})</h2>
          {snapshot.opportunities.length === 0 ? (
            <p role="status" className="ace-banner ace-banner--info">
              No opportunity records match your current filters. Reset filters or inspect official portals directly.
            </p>
          ) : (
            <div className="ace-actions" style={{ marginBottom: '1rem' }}>
              {snapshot.opportunities.map((opp) => (
                <button
                  key={opp.id}
                  type="button"
                  className={`ace-btn ${selectedOpportunity?.id === opp.id ? 'ace-btn--primary' : ''}`}
                  aria-pressed={selectedOpportunity?.id === opp.id}
                  onClick={() => setSelectedOpportunityId(opp.id)}
                >
                  {opp.title}
                </button>
              ))}
            </div>
          )}
        </section>

        {selectedOpportunity && (
          <section aria-label="Separated Six-Field Opportunity Breakdown">
            <div className="ace-card" style={{ marginBottom: '1rem' }}>
              <div className="ace-badges">
                <span className="ace-badge ace-badge--registry">{selectedOpportunity.programmeFramework}</span>
                <span className="ace-badge ace-badge--neutral">{selectedOpportunity.jurisdictionLabel}</span>
                <span className="ace-badge ace-badge--neutral">Scheme Year {selectedOpportunity.schemeYear}</span>
                <span className="ace-badge ace-badge--warn">
                  Registry Facts: {selectedOpportunity.originSummary.registryFactCount} · Employer Claims:{' '}
                  {selectedOpportunity.originSummary.employerClaimCount} · Missing:{' '}
                  {selectedOpportunity.originSummary.missingCount}
                </span>
              </div>
              <h2 style={{ margin: '0.25rem 0' }}>{selectedOpportunity.title}</h2>
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary, #475569)' }}>
                Qualification Tier: <strong>{selectedOpportunity.qualificationTier}</strong> ·{' '}
                Notice Reference: <strong>{selectedOpportunity.citedNoticeId || 'Not cited'}</strong> ·{' '}
                Compliance Certified: <strong>No (System never certifies employers)</strong>
              </p>
            </div>

            <div className="ace-grid">
              {OPPORTUNITY_FIELD_KEYS.map((fieldKey) => (
                <FieldEvidenceCard
                  key={fieldKey}
                  field={selectedOpportunity.fields[fieldKey]}
                  locale={locale}
                />
              ))}
            </div>

            <div className="ace-grid">
              <article className="ace-card ace-card--registry">
                <h3 style={{ marginTop: 0 }}>Official Registration Links</h3>
                <ul>
                  {selectedOpportunity.registrationLinks.map((link) => {
                    const href = safeHttpUrl(link.url);
                    return (
                      <li key={`${link.title}-${link.url}`} style={{ marginBottom: '0.45rem' }}>
                        <strong>{link.title}</strong> ({link.authority}) —{' '}
                        <span className={verificationBadgeClass(link.linkStatus)}>
                          Link: {link.linkStatus}
                        </span>{' '}
                        {href && link.linkStatus !== 'broken' ? (
                          <a href={href} target="_blank" rel="noopener noreferrer">
                            {href}
                          </a>
                        ) : (
                          <span>Unavailable / broken link — verify on parent MSDE/DGT portal</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </article>

              <article className="ace-card ace-card--registry">
                <h3 style={{ marginTop: 0 }}>Official Grievance &amp; Escalation Route</h3>
                <p style={{ margin: '0 0 0.4rem 0' }}>
                  <strong>{selectedOpportunity.grievanceRoute.channelName}</strong> ({selectedOpportunity.grievanceRoute.authority})
                </p>
                <p style={{ margin: '0 0 0.4rem 0', fontSize: '0.88rem' }}>
                  {selectedOpportunity.grievanceRoute.stepsSummary}
                </p>
                {safeHttpUrl(selectedOpportunity.grievanceRoute.url) && (
                  <a
                    href={safeHttpUrl(selectedOpportunity.grievanceRoute.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open Official Grievance Portal ({selectedOpportunity.grievanceRoute.url})
                  </a>
                )}
              </article>
            </div>
          </section>
        )}
      </div>

      {/* TAB 2: COMPARE AGAINST OFFICIAL GUIDANCE */}
      <div
        id="ace-panel-compare"
        role="tabpanel"
        aria-labelledby="ace-tab-compare"
        hidden={activeTab !== 'compare'}
      >
        {selectedOpportunity && (
          <section aria-label="Compare disclosed terms against official guidance">
            <h2>Official Guidance Comparison — {selectedOpportunity.title}</h2>
            <p className="ace-banner ace-banner--info" role="note">
              Comparison highlights differences between disclosed terms and statutory rules (Apprentices Act 1961 / NAPS-2 / NATS 2.0). Passing a floor check does NOT certify employer compliance.
            </p>
            <div className="ace-table-wrap">
              <table className="ace-table">
                <thead>
                  <tr>
                    <th>Field</th>
                    <th>Origin &amp; Regulator Status</th>
                    <th>Disclosed Term</th>
                    <th>Official Guidance Benchmark</th>
                    <th>Comparison Finding</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOpportunity.comparison.rows.map((row) => (
                    <tr key={row.fieldKey}>
                      <td>
                        <strong>{row.fieldLabel}</strong>
                      </td>
                      <td>
                        <div className="ace-badges">
                          <span className={row.origin === 'registry_fact' ? 'ace-badge ace-badge--registry' : 'ace-badge ace-badge--warn'}>
                            {locale.originBadges[row.origin] || row.origin}
                          </span>
                          <span className={verificationBadgeClass(row.verificationStatus)}>
                            {row.isRegulatorConfirmed ? 'Regulator-Confirmed' : 'Not Regulator-Confirmed'}
                          </span>
                        </div>
                      </td>
                      <td>{row.disclosedValue}</td>
                      <td>{row.officialGuidance}</td>
                      <td>
                        <span className={verificationBadgeClass(row.comparisonStatus)}>{row.comparisonStatus}</span>
                        <div style={{ marginTop: '0.35rem', fontSize: '0.82rem' }}>{row.note}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <article className="ace-card">
              <h3 style={{ marginTop: 0 }}>Clarification Questions Before Signing Contract</h3>
              <ol>
                {selectedOpportunity.comparison.clarificationQuestions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ol>
            </article>

            <form className="ace-card" style={{ marginTop: '1rem' }} onSubmit={handleCertificationCheck}>
              <h3 style={{ marginTop: 0 }}>Boundary Check: Can This Tool Certify an Employer?</h3>
              <label className="ace-field">
                <span>Ask a compliance verification question (never enter personal IDs or credentials)</span>
                <input
                  type="text"
                  className="ace-input"
                  value={certificationQuestion}
                  placeholder="e.g. How do I check establishment registration on NAPS?"
                  onChange={(e) => setCertificationQuestion(e.target.value)}
                />
              </label>
              <div className="ace-actions">
                <button type="submit" className="ace-btn ace-btn--primary">
                  Check Guidance Boundary
                </button>
              </div>
              {certificationNotice && (
                <p role="status" className="ace-banner ace-banner--warn" style={{ marginTop: '0.75rem' }}>
                  {certificationNotice}
                </p>
              )}
            </form>
          </section>
        )}
      </div>

      {/* TAB 3: PUBLIC PROGRAMME NOTICES & ELIGIBILITY RULE CHANGES */}
      <div
        id="ace-panel-notices"
        role="tabpanel"
        aria-labelledby="ace-tab-notices"
        hidden={activeTab !== 'notices'}
      >
        <section aria-label="Public programme notices and eligibility rule change tracker">
          <h2>Public Programme Notices &amp; Eligibility Rule Change Tracker</h2>
          <p className="ace-banner ace-banner--info" role="note">
            Tracking {snapshot.noticesSummary.total} programme notices · Updated/Active Changes:{' '}
            {snapshot.noticesSummary.changedCount} · Superseded Historical Notices:{' '}
            {snapshot.noticesSummary.supersededCount} · Stale/Broken:{' '}
            {snapshot.noticesSummary.staleOrBrokenCount}
          </p>
          <div className="ace-grid">
            {snapshot.notices.map((notice) => {
              const href = safeHttpUrl(notice.source?.sourceUrl || '');
              return (
                <article
                  key={notice.id}
                  className="ace-card ace-card--registry"
                  data-notice-status={notice.evaluation.status}
                >
                  <div className="ace-badges">
                    <span className="ace-badge ace-badge--registry">{notice.programmeFramework}</span>
                    <span className="ace-badge ace-badge--neutral">{notice.schemeYear}</span>
                    <span className={verificationBadgeClass(notice.evaluation.status)}>
                      {notice.evaluation.status}
                    </span>
                  </div>
                  <h3 style={{ marginTop: 0 }}>{notice.title}</h3>
                  <p style={{ fontSize: '0.88rem' }}>{notice.summary}</p>
                  <p style={{ fontSize: '0.85rem', background: '#f8fafc', padding: '0.5rem', borderRadius: '0.4rem' }}>
                    <strong>Rule change / delta:</strong> {notice.eligibilityRuleDelta}
                  </p>
                  {notice.priorNoticeTitle && (
                    <p style={{ fontSize: '0.82rem', color: '#475569' }}>
                      Replaces / corrects: <strong>{notice.priorNoticeTitle}</strong>
                    </p>
                  )}
                  {notice.supersededBy && (
                    <p role="alert" style={{ fontSize: '0.82rem', color: '#991b1b', fontWeight: 600 }}>
                      Superseded by: {notice.supersededBy}. Do not rely on archived terms for new contracts.
                    </p>
                  )}
                  <div className="ace-meta">
                    <div>
                      <strong>Effective:</strong> {notice.effectiveFrom}
                      {notice.effectiveTo ? ` to ${notice.effectiveTo}` : ' (active)'}
                    </div>
                    <div>
                      <strong>Source:</strong>{' '}
                      {href ? (
                        <a href={href} target="_blank" rel="noopener noreferrer">
                          {notice.source?.sourceTitle}
                        </a>
                      ) : (
                        <span>Unavailable</span>
                      )}
                    </div>
                    <div>
                      <strong>Verified at:</strong> {notice.evaluation.verifiedAt || 'Unverified'}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {plainLanguage && (
            <section className="ace-card" aria-label="Plain-language apprenticeship glossary">
              <h3 style={{ marginTop: 0 }}>Plain-Language Apprenticeship Terms</h3>
              <dl>
                {APPRENTICESHIP_GLOSSARY.map((item) => (
                  <div key={item.term} style={{ marginBottom: '0.65rem' }}>
                    <dt style={{ fontWeight: 700 }}>{item.term}</dt>
                    <dd style={{ margin: '0.15rem 0 0 0', fontSize: '0.88rem' }}>{item.plain}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </section>
      </div>

      {/* TAB 4: PRE-JOINING CHECKLIST & PRINTABLE PACKET */}
      <div
        id="ace-panel-checklist"
        role="tabpanel"
        aria-labelledby="ace-tab-checklist"
        hidden={activeTab !== 'checklist'}
      >
        <section aria-label="Pre-joining terms verification checklist">
          <h2>Pre-Joining Terms Verification Checklist</h2>
          <p style={{ marginTop: 0 }}>
            Verified <strong>{completedCount}</strong> of <strong>{totalChecklist}</strong> terms ({completionPct}%)
          </p>
          <div
            className="ace-progress-track"
            role="progressbar"
            aria-label="Pre-joining checklist completion"
            aria-valuemin={0}
            aria-valuemax={totalChecklist}
            aria-valuenow={completedCount}
          >
            <div className="ace-progress-fill" style={{ width: `${completionPct}%` }} />
          </div>

          {PRE_JOINING_CHECKLIST_ITEMS.map((item) => {
            const checked = progress.completedChecklistIds.includes(item.id);
            return (
              <label key={item.id} className="ace-checklist-item">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleChecklistItem(item.id)}
                />
                <div>
                  <div style={{ fontWeight: 700 }}>
                    {item.title}{' '}
                    <span className="ace-badge ace-badge--neutral">
                      {OPPORTUNITY_FIELD_LABELS[item.fieldKey] || item.fieldKey}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary, #475569)' }}>
                    {item.detail}
                  </div>
                </div>
              </label>
            );
          })}

          <div className="ace-card" style={{ marginTop: '1rem' }}>
            <h3 style={{ marginTop: 0 }}>Local Progress, Privacy Consent &amp; Offline Evidence Packet</h3>
            <div className="ace-filters" style={{ padding: 0, border: 'none' }}>
              <label className="ace-field">
                <span>Verification Stage</span>
                <select
                  className="ace-select"
                  value={progress.stage}
                  onChange={(e) => persistIfConsented({ ...progress, stage: e.target.value })}
                >
                  {JOURNEY_STAGES.map((st) => (
                    <option key={st} value={st}>
                      {STAGE_LABELS[st] || st}
                    </option>
                  ))}
                </select>
              </label>
              <label className="ace-field">
                <span>Status</span>
                <select
                  className="ace-select"
                  value={progress.status}
                  onChange={(e) => persistIfConsented({ ...progress, status: e.target.value })}
                >
                  {PROGRESS_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {PROGRESS_LABELS[st] || st}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="ace-field" style={{ marginBottom: '0.75rem' }}>
              <span>Private Pre-Joining Notes (do not enter OTPs, Aadhaar, PAN, phone, or bank details)</span>
              <textarea
                className="ace-textarea"
                value={progress.notes}
                placeholder="Record clarification dates or questions to ask the establishment officer..."
                onChange={(e) => persistIfConsented({ ...progress, notes: e.target.value })}
              />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={progress.consentGranted}
                onChange={(e) => handleToggleConsent(e.target.checked)}
              />
              Save checklist progress on this device only (memory-only when unchecked)
            </label>
            <div className="ace-actions">
              <button type="button" className="ace-btn ace-btn--primary" onClick={handlePrintSummary}>
                Download / Print Evidence Packet
              </button>
              <button type="button" className="ace-btn" onClick={handleExportJson}>
                Export Sanitized Draft JSON
              </button>
              <button type="button" className="ace-btn ace-btn--danger" onClick={handlePurgeProgress}>
                Purge Local Progress
              </button>
            </div>
            <div style={{ marginTop: '0.85rem' }}>
              <label className="ace-field">
                <span>Restore Sanitized Draft JSON</span>
                <textarea
                  className="ace-textarea"
                  value={importText}
                  placeholder="Paste exported JSON draft here..."
                  onChange={(e) => setImportText(e.target.value)}
                />
              </label>
              <div className="ace-actions">
                <button type="button" className="ace-btn" onClick={handleImportJson}>
                  Import Draft JSON
                </button>
              </div>
            </div>
            {storageNotice && (
              <p role="status" className="ace-banner ace-banner--privacy" style={{ marginTop: '0.75rem' }}>
                {storageNotice}
              </p>
            )}
          </div>
        </section>
      </div>

      {/* TAB 5: NON-ACCUSATORY DISCREPANCY REPORTING & AUDIT */}
      <div
        id="ace-panel-reports"
        role="tabpanel"
        aria-labelledby="ace-tab-reports"
        hidden={activeTab !== 'reports'}
      >
        <section aria-label="Neutral discrepancy reporting without publishing accusations">
          <h2>Report a Term Discrepancy (Without Publishing Accusations)</h2>
          <p className="ace-banner ace-banner--privacy" role="note">
            {NON_ACCUSATION_REPORTING_NOTICE}
          </p>

          <form className="ace-card" onSubmit={handleDiscrepancySubmit}>
            <div className="ace-filters" style={{ padding: 0, border: 'none' }}>
              <label className="ace-field">
                <span>Opportunity Field</span>
                <select
                  className="ace-select"
                  value={discrepancyField}
                  onChange={(e) => setDiscrepancyField(e.target.value)}
                >
                  {DISCREPANCY_FIELDS.map((fk) => (
                    <option key={fk} value={fk}>
                      {OPPORTUNITY_FIELD_LABELS[fk] || fk}
                    </option>
                  ))}
                </select>
              </label>
              <label className="ace-field">
                <span>Discrepancy Category</span>
                <select
                  className="ace-select"
                  value={discrepancyCategory}
                  onChange={(e) => setDiscrepancyCategory(e.target.value)}
                >
                  {DISCREPANCY_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {DISCREPANCY_CATEGORY_LABELS[cat] || cat}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="ace-field" style={{ marginBottom: '0.65rem' }}>
              <span>Neutral Observed Mismatch (compare disclosed term vs. official guidance; no accusations or personal names)</span>
              <textarea
                className="ace-textarea"
                value={discrepancyText}
                placeholder="Example: Disclosed stipend Rs. 5,800/month differs from Rs. 7,000 ITI statutory floor in MSDE schedule."
                onChange={(e) => setDiscrepancyText(e.target.value)}
              />
            </label>
            <label className="ace-field" style={{ marginBottom: '0.65rem' }}>
              <span>Official Reference URL (.gov.in / .nic.in)</span>
              <input
                type="url"
                className="ace-input"
                value={discrepancySourceUrl}
                onChange={(e) => setDiscrepancySourceUrl(e.target.value)}
              />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={discrepancyConsent}
                onChange={(e) => setDiscrepancyConsent(e.target.checked)}
              />
              I confirm this observation contains zero personal identifiers, credentials, or unverified accusations and goes to private moderator review only.
            </label>
            <div className="ace-actions">
              <button type="submit" className="ace-btn ace-btn--primary" disabled={submittingDiscrepancy}>
                {submittingDiscrepancy ? 'Submitting...' : 'Queue Neutral Discrepancy Observation'}
              </button>
            </div>
            {discrepancyNotice && (
              <p role="status" className="ace-banner ace-banner--info" style={{ marginTop: '0.75rem' }}>
                {discrepancyNotice}
              </p>
            )}
          </form>

          <article className="ace-card ace-card--claim" style={{ marginTop: '1rem' }} data-origin="discrepancy_aggregate">
            <h3 style={{ marginTop: 0 }}>Anonymized Discrepancy Pattern Summary (Private Queue Totals)</h3>
            <p style={{ fontSize: '0.86rem', marginTop: 0 }}>
              Total queued observations: <strong>{publicSummary.displayTotal}</strong> · Buckets below{' '}
              {publicSummary.suppressionThreshold} are suppressed; raw user submissions are never published publicly.
            </p>
            {publicSummary.buckets?.length > 0 ? (
              <ul>
                {publicSummary.buckets.map((b) => (
                  <li key={`${b.programmeFramework}-${b.fieldKey}-${b.category}`}>
                    {b.programmeFramework} · {b.fieldKey} · {b.category}: <strong>{b.displayCount}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p style={{ fontSize: '0.86rem', margin: 0 }}>No public discrepancy pattern clusters above threshold yet.</p>
            )}
          </article>
        </section>
      </div>
    </section>
  );
}
