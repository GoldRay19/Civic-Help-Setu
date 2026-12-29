import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AUDIT_STAGES,
  BARRIER_CATEGORIES,
  DEFAULT_REFERENCE_DATE,
  EMERGENCY_SAFETY_NOTICE,
  FEATURE_TITLE,
  INCORRECT_INFO_REPORT_GUIDE,
  ISSUE_ID,
  LOCAL_BODY_TYPES,
  SCOPE_DISCLAIMER,
  SOURCE_CATALOG,
  STATE_PROFILES,
  STATUS_EXPLANATIONS,
  STORAGE_DISCLOSURE,
  TRANSPORT_MODES,
  WORKFLOW_FORM_FIELDS,
} from './catalog.js';
import {
  buildIncorrectInfoReportDraft,
  buildPreparationPacketJson,
  buildPreparationPacketText,
  evaluateSourceFreshness,
  filterSources,
  resolveJurisdictionRoute,
  validatePreparationForm,
} from './engine.js';
import {
  detectSensitivePatterns,
  redactSensitiveText,
  sanitizeFilenamePart,
} from './privacy.js';
import './workspace.css';

const TABS = [
  { id: 'workflow', label: 'Guided Workflow' },
  { id: 'checklist', label: 'Checklist & Packet' },
  { id: 'sources', label: 'Sources & Conflicts' },
  { id: 'privacy', label: 'Privacy & Storage' },
  { id: 'report', label: 'Report Outdated Info' },
];

const INITIAL_FILTERS = {
  query: '',
  statusFilter: 'all',
  levelFilter: 'all',
  modeFilter: 'all',
};

function FreshnessBadge({ freshness }) {
  return (
    <span className={`ptaa-badge ptaa-badge-${freshness.tone}`}>
      {freshness.label}
    </span>
  );
}

function OfficialSourceLink({ source, label = 'Open official portal' }) {
  if (!source) return null;
  if (source.freshness.safeUrl) {
    return (
      <a
        className="ptaa-link"
        href={source.freshness.safeUrl}
        target="_blank"
        rel="noopener noreferrer"
      >
        {label} ↗
        <span className="ptaa-sr-only"> (opens in new tab)</span>
      </a>
    );
  }
  return (
    <span className="ptaa-badge ptaa-badge-neutral">
      Link unavailable — verify at local office or via RTI
    </span>
  );
}

function triggerDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function PublicTransportAccessibilityAudit({
  embedded = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialTab = 'workflow',
  initialLoading = false,
  initialError = '',
  initialOffline,
} = {}) {
  const uid = useId();
  const tabRefs = useRef([]);
  const [activeTab, setActiveTab] = useState(
    TABS.some((tab) => tab.id === initialTab) ? initialTab : 'workflow',
  );
  const [isLoading, setIsLoading] = useState(Boolean(initialLoading));
  const [errorMessage, setErrorMessage] = useState(initialError || '');
  const [isOffline, setIsOffline] = useState(() => {
    if (typeof initialOffline === 'boolean') return initialOffline;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  // Decision-point selections (in-memory only)
  const [stateId, setStateId] = useState('delhi');
  const [modeId, setModeId] = useState('city_bus');
  const [localBodyType, setLocalBodyType] = useState('municipal_corp');
  const [barrierCategory, setBarrierCategory] = useState('boarding_physical');
  const [stageId, setStageId] = useState('pre_audit');

  // Checklist & preparation form
  const [checkedIds, setCheckedIds] = useState({});
  const [formValues, setFormValues] = useState({});
  const [formErrors, setFormErrors] = useState({});
  const [generatedPacketText, setGeneratedPacketText] = useState('');
  const [generatedPacketJson, setGeneratedPacketJson] = useState('');

  // Sources directory filters
  const [sourceFilters, setSourceFilters] = useState(INITIAL_FILTERS);

  // Privacy check scratchpad (local only)
  const [privacySample, setPrivacySample] = useState('');

  // Outdated / incorrect info report builder
  const [reportSourceId, setReportSourceId] = useState('harmonised-2021');
  const [reportCategory, setReportCategory] = useState('outdated_rule');
  const [reportSuggestedUrl, setReportSuggestedUrl] = useState('');
  const [reportDetail, setReportDetail] = useState('');
  const [reportDraftResult, setReportDraftResult] = useState(null);

  // Live announcement region
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    if (typeof initialOffline === 'boolean' || typeof window === 'undefined') return undefined;
    const handleOnline = () => {
      setIsOffline(false);
      setAnnouncement('Connection restored. External official portal links can now be opened.');
    };
    const handleOffline = () => {
      setIsOffline(true);
      setAnnouncement('You appear to be offline. Local guidance, checklists, and redaction remain available.');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [initialOffline]);

  const route = useMemo(
    () =>
      resolveJurisdictionRoute(
        { stateId, modeId, localBodyType, barrierCategory, stageId },
        referenceDate,
      ),
    [stateId, modeId, localBodyType, barrierCategory, stageId, referenceDate],
  );

  const primarySource = useMemo(() => {
    const raw = SOURCE_CATALOG.find((s) => s.id === route.primaryAuthority.sourceId);
    if (!raw) return null;
    return {
      ...raw,
      freshness: evaluateSourceFreshness(raw, referenceDate),
    };
  }, [route.primaryAuthority.sourceId, referenceDate]);

  const filteredSources = useMemo(
    () => filterSources(SOURCE_CATALOG, sourceFilters, referenceDate),
    [sourceFilters, referenceDate],
  );

  const totalChecklistCount = useMemo(
    () => route.checklist.reduce((sum, group) => sum + group.items.length, 0),
    [route.checklist],
  );

  const completedChecklistCount = useMemo(
    () =>
      route.checklist
        .flatMap((group) => group.items)
        .filter((item) => Boolean(checkedIds[item.id])).length,
    [route.checklist, checkedIds],
  );

  const checklistPercent = totalChecklistCount
    ? Math.round((completedChecklistCount / totalChecklistCount) * 100)
    : 0;

  const liveFormPrivacy = useMemo(
    () => validatePreparationForm(formValues, WORKFLOW_FORM_FIELDS).privacyWarnings,
    [formValues],
  );

  const privacyScratchpadFindings = useMemo(
    () => detectSensitivePatterns(privacySample),
    [privacySample],
  );

  const privacyScratchpadRedacted = useMemo(
    () => redactSensitiveText(privacySample),
    [privacySample],
  );

  const announce = (msg) => setAnnouncement(msg);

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

  const handleToggleCheck = (id) => {
    setCheckedIds((current) => {
      const next = { ...current, [id]: !current[id] };
      const count = Object.values(next).filter(Boolean).length;
      announce(`Checklist updated: ${count} of ${totalChecklistCount} items completed.`);
      return next;
    });
  };

  const handleFieldChange = (fieldId, value) => {
    setFormValues((current) => ({ ...current, [fieldId]: value }));
    setFormErrors((current) => {
      if (!current[fieldId]) return current;
      const copy = { ...current };
      delete copy[fieldId];
      return copy;
    });
    setGeneratedPacketText('');
    setGeneratedPacketJson('');
  };

  const handleGeneratePacket = (event) => {
    event.preventDefault();
    const validation = validatePreparationForm(formValues, WORKFLOW_FORM_FIELDS);
    setFormErrors(validation.errors);
    if (!validation.isValid) {
      const count = Object.keys(validation.errors).length;
      announce(`Please fix ${count} validation error(s) before generating your preparation packet.`);
      return;
    }
    const text = buildPreparationPacketText({
      route,
      values: formValues,
      checkedIds,
      referenceDate,
    });
    const jsonObj = buildPreparationPacketJson({
      route,
      values: formValues,
      checkedIds,
      referenceDate,
    });
    setGeneratedPacketText(text);
    setGeneratedPacketJson(JSON.stringify(jsonObj, null, 2));
    setErrorMessage('');
    announce(
      validation.privacyWarnings.length > 0
        ? `Preparation packet generated with automatic redaction applied (${validation.privacyWarnings.length} warning pattern(s)).`
        : 'Redacted preparation packet generated in this session.',
    );
  };

  const handleCopy = async (content, label) => {
    if (!content) return;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(content);
      setErrorMessage('');
      announce(`${label} copied to clipboard.`);
    } catch {
      setErrorMessage(`Could not copy ${label.toLowerCase()} automatically. Select the text below or download the file instead.`);
      announce(`Clipboard unavailable for ${label.toLowerCase()}.`);
    }
  };

  const handleDownload = (filename, content, mimeType, label) => {
    if (!content) return;
    try {
      triggerDownload(filename, content, mimeType);
      setErrorMessage('');
      announce(`${label} downloaded.`);
    } catch {
      setErrorMessage(`Could not download ${label.toLowerCase()}. Try copying the preview text instead.`);
      announce(`Download failed for ${label.toLowerCase()}.`);
    }
  };

  const handleBuildReportDraft = (event) => {
    event.preventDefault();
    const built = buildIncorrectInfoReportDraft({
      route,
      sourceId: reportSourceId,
      issueCategory: reportCategory,
      observedDetail: reportDetail,
      suggestedUrl: reportSuggestedUrl,
      referenceDate,
    });
    setReportDraftResult(built);
    setErrorMessage('');
    announce(
      built.redactedCount > 0
        ? `Public-safe report draft created with ${built.redactedCount} sensitive item(s) redacted.`
        : 'Public-safe report draft created locally.',
    );
  };

  const handleResetSession = () => {
    setStateId('delhi');
    setModeId('city_bus');
    setLocalBodyType('municipal_corp');
    setBarrierCategory('boarding_physical');
    setStageId('pre_audit');
    setCheckedIds({});
    setFormValues({});
    setFormErrors({});
    setGeneratedPacketText('');
    setGeneratedPacketJson('');
    setSourceFilters(INITIAL_FILTERS);
    setPrivacySample('');
    setReportSourceId('harmonised-2021');
    setReportCategory('outdated_rule');
    setReportSuggestedUrl('');
    setReportDetail('');
    setReportDraftResult(null);
    setErrorMessage('');
    announce('All session data has been cleared from page memory.');
  };

  const RootTag = embedded ? 'section' : 'main';
  const TitleTag = embedded ? 'h2' : 'h1';
  const activePanelId = `${uid}-panel-${activeTab}`;

  return (
    <RootTag
      className={embedded ? 'ptaa-root ptaa-embedded' : 'ptaa-root'}
      aria-label={FEATURE_TITLE}
    >
      {!embedded && (
        <a className="ptaa-skip-link" href={`#${activePanelId}`}>
          Skip to active workflow panel
        </a>
      )}

      <header className="ptaa-hero">
        <p className="ptaa-eyebrow">Civic Help Setu · Issue #{ISSUE_ID} · Jurisdiction-Aware Guide</p>
        <TitleTag className="ptaa-title">{FEATURE_TITLE}</TitleTag>
        <p className="ptaa-lead">
          Navigate India&apos;s central, state/UT, district, and local-body public transport accessibility rules,
          source freshness, evidence preparation, and safe escalation routes — without entering sensitive personal data.
        </p>
        <div className="ptaa-meta-row">
          <span className="ptaa-chip">In-memory only · No server upload</span>
          <span className="ptaa-chip">Reference date: {referenceDate}</span>
          <span className="ptaa-chip">{SOURCE_CATALOG.length} catalogued source records</span>
          <button
            type="button"
            className="ptaa-btn ptaa-no-print"
            onClick={handleResetSession}
          >
            Reset session data
          </button>
        </div>
      </header>

      <section className="ptaa-banner ptaa-banner-info" aria-label="Service scope and emergency safety">
        <strong>Scope boundary (not a government portal)</strong>
        <p>{SCOPE_DISCLAIMER}</p>
        <p><strong>Safety note:</strong> {EMERGENCY_SAFETY_NOTICE}</p>
      </section>

      {isOffline && (
        <div className="ptaa-banner ptaa-banner-warning" role="alert">
          <strong>Offline mode active</strong>
          <p>
            You appear to be offline. The locally bundled jurisdiction guide, checklist, privacy redactor, and
            export builders continue to work. Opening external official HTTPS portals requires an internet connection.
          </p>
        </div>
      )}

      {errorMessage && (
        <div className="ptaa-banner ptaa-banner-danger" role="alert">
          <div className="ptaa-banner-row">
            <div>
              <strong>Action could not be completed</strong>
              <p>{errorMessage}</p>
            </div>
            <button
              type="button"
              className="ptaa-btn"
              onClick={() => {
                setErrorMessage('');
                setIsLoading(false);
                announce('Error dismissed.');
              }}
            >
              Dismiss / Retry
            </button>
          </div>
        </div>
      )}

      {isLoading ? (
        <section className="ptaa-loading" role="status" aria-busy="true">
          <p><strong>Loading jurisdiction rules and official-source metadata…</strong></p>
          <p className="ptaa-field-help">No external servers are contacted during loading.</p>
          <div className="ptaa-btn-row" style={{ justifyContent: 'center' }}>
            <button
              type="button"
              className="ptaa-btn ptaa-btn-primary"
              onClick={() => {
                setIsLoading(false);
                announce('Workflow loaded from local bundle.');
              }}
            >
              Show workflow now
            </button>
          </div>
        </section>
      ) : (
        <>
          <div className="ptaa-tablist" role="tablist" aria-label="Accessibility audit workflow sections">
            {TABS.map((tab, index) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  id={`${uid}-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  className="ptaa-tab"
                  aria-selected={selected}
                  aria-controls={`${uid}-panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => {
                    setActiveTab(tab.id);
                    announce(`Switched to ${tab.label}.`);
                  }}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <section
            id={activePanelId}
            role="tabpanel"
            aria-labelledby={`${uid}-tab-${activeTab}`}
            tabIndex={0}
            className="ptaa-panel"
          >
            {activeTab === 'workflow' && (
              <div>
                <div className="ptaa-section">
                  <h2>1. Select your jurisdiction &amp; transit decision points</h2>
                  <p className="ptaa-field-help">
                    Rules differ sharply between Central ministries, States/UTs, Metro SPVs, and local bodies. Choose the closest context so one jurisdiction&apos;s rules are never applied universally.
                  </p>
                  <div className="ptaa-grid" style={{ marginTop: '0.85rem' }}>
                    <div className="ptaa-field">
                      <label htmlFor={`${uid}-state`}>State / Union Territory</label>
                      <select
                        id={`${uid}-state`}
                        value={stateId}
                        onChange={(e) => {
                          setStateId(e.target.value);
                          announce('Updated State / UT jurisdiction.');
                        }}
                      >
                        {STATE_PROFILES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="ptaa-field">
                      <label htmlFor={`${uid}-mode`}>Transport mode</label>
                      <select
                        id={`${uid}-mode`}
                        value={modeId}
                        onChange={(e) => {
                          setModeId(e.target.value);
                          announce('Updated transport mode.');
                        }}
                      >
                        {TRANSPORT_MODES.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="ptaa-field">
                      <label htmlFor={`${uid}-local-body`}>Local body / road area type</label>
                      <select
                        id={`${uid}-local-body`}
                        value={localBodyType}
                        onChange={(e) => {
                          setLocalBodyType(e.target.value);
                          announce('Updated local body type.');
                        }}
                      >
                        {LOCAL_BODY_TYPES.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.label}
                          </option>
                        ))}
                      </select>
                      <p className="ptaa-field-help">{route.localBody.note}</p>
                    </div>

                    <div className="ptaa-field">
                      <label htmlFor={`${uid}-barrier`}>Barrier category</label>
                      <select
                        id={`${uid}-barrier`}
                        value={barrierCategory}
                        onChange={(e) => {
                          setBarrierCategory(e.target.value);
                          announce('Updated barrier category.');
                        }}
                      >
                        {BARRIER_CATEGORIES.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.label}
                          </option>
                        ))}
                      </select>
                      <p className="ptaa-field-help">Standard reference: {route.barrier.standardHint}</p>
                    </div>

                    <div className="ptaa-field">
                      <label htmlFor={`${uid}-stage`}>Current audit / grievance stage</label>
                      <select
                        id={`${uid}-stage`}
                        value={stageId}
                        onChange={(e) => {
                          setStageId(e.target.value);
                          announce('Updated workflow stage.');
                        }}
                      >
                        {AUDIT_STAGES.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.label}
                          </option>
                        ))}
                      </select>
                      <p className="ptaa-field-help">{route.stage.summary}</p>
                    </div>
                  </div>
                </div>

                {route.warnings.length > 0 && (
                  <div className="ptaa-section" aria-label="Jurisdiction and source alerts">
                    <h3>Jurisdiction &amp; freshness alerts</h3>
                    {route.warnings.map((warning) => (
                      <div
                        key={warning.id}
                        className={`ptaa-banner ${
                          warning.tone === 'warning' ? 'ptaa-banner-warning' : 'ptaa-banner-info'
                        }`}
                      >
                        <p>{warning.message}</p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="ptaa-section">
                  <h3>2. Resolved responsible authority &amp; primary source</h3>
                  <article className="ptaa-card ptaa-card-primary">
                    <div className="ptaa-meta-row" style={{ marginBottom: '0.4rem' }}>
                      <span className="ptaa-badge ptaa-badge-info">{route.primaryAuthority.tier}</span>
                      <span className="ptaa-chip">
                        {route.isCentralMode ? 'Central statutory mode' : route.stateProfile.label}
                      </span>
                      {primarySource && <FreshnessBadge freshness={primarySource.freshness} />}
                    </div>
                    <h4>{route.primaryAuthority.title}</h4>
                    <p>{route.primaryAuthority.detail}</p>
                    <p className="ptaa-field-help">
                      <strong>Ownership split note:</strong> {route.ownerSplitNote}
                    </p>
                    <p className="ptaa-field-help">
                      <strong>Regional variation:</strong> {route.variationNote}
                    </p>
                    {primarySource && (
                      <dl className="ptaa-meta-dl">
                        <dt>Issuing authority</dt>
                        <dd>{primarySource.issuingAuthority}</dd>
                        <dt>Applicable geography</dt>
                        <dd>{primarySource.applicableGeography}</dd>
                        <dt>Rule / notice version</dt>
                        <dd>{primarySource.ruleVersion}</dd>
                        <dt>Last verified</dt>
                        <dd>{primarySource.lastVerified}</dd>
                        <dt>Official source</dt>
                        <dd><OfficialSourceLink source={primarySource} /></dd>
                      </dl>
                    )}
                  </article>
                </div>

                <div className="ptaa-section">
                  <h3>3. Safe escalation pathway ({route.isCentralMode ? 'Central track' : 'State / Local track'})</h3>
                  <ol className="ptaa-steps">
                    {route.escalationPath.map((step) => (
                      <li key={step.order} className="ptaa-step-item">
                        <span className="ptaa-step-num" aria-hidden="true">{step.order}</span>
                        <div>
                          <div className="ptaa-meta-row">
                            <strong>{step.authority}</strong>
                            <span className="ptaa-badge ptaa-badge-neutral">{step.level}</span>
                          </div>
                          <p style={{ margin: '0.25rem 0 0' }}>{step.action}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="ptaa-section">
                  <h3>4. Official process stages &amp; priority documents</h3>
                  <ol className="ptaa-steps">
                    {route.processStages.map((stage) => (
                      <li key={stage.id} className="ptaa-step-item">
                        <span className="ptaa-step-num" aria-hidden="true">{stage.step}</span>
                        <div>
                          <strong>{stage.title}</strong>
                          <p style={{ margin: '0.25rem 0 0' }}>{stage.detail}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                  <div className="ptaa-card" style={{ marginTop: '0.85rem' }}>
                    <h4>Priority evidence for &ldquo;{route.barrier.shortLabel}&rdquo;</h4>
                    <ul className="ptaa-list">
                      {route.barrier.priorityDocs.map((doc) => (
                        <li key={doc}>{doc}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="ptaa-section">
                  <h3>5. Official status explanations</h3>
                  <p className="ptaa-field-help">
                    Understand what official docket statuses mean — and what they do <em>not</em> guarantee.
                  </p>
                  <div style={{ marginTop: '0.6rem' }}>
                    {STATUS_EXPLANATIONS.map((item) => (
                      <details key={item.id} className="ptaa-details">
                        <summary>{item.label}</summary>
                        <p>{item.meaning}</p>
                        <p className="ptaa-field-help"><strong>Next step:</strong> {item.nextStep}</p>
                      </details>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'checklist' && (
              <div>
                <div className="ptaa-section">
                  <h2>Preparation checklist ({completedChecklistCount} of {totalChecklistCount} completed)</h2>
                  <p className="ptaa-field-help">
                    Tailored for <strong>{route.stateProfile.label}</strong> · <strong>{route.mode.label}</strong> · <strong>{route.barrier.label}</strong>.
                  </p>
                  <div
                    className="ptaa-progress-track"
                    role="progressbar"
                    aria-valuenow={checklistPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Audit checklist completion"
                  >
                    <div className="ptaa-progress-fill" style={{ width: `${checklistPercent}%` }} />
                  </div>

                  {route.checklist.map((group) => (
                    <fieldset key={group.heading} className="ptaa-fieldset">
                      <legend>{group.heading}</legend>
                      {group.items.map((item) => (
                        <div key={item.id} className="ptaa-check-item">
                          <input
                            id={`${uid}-chk-${item.id}`}
                            type="checkbox"
                            checked={Boolean(checkedIds[item.id])}
                            onChange={() => handleToggleCheck(item.id)}
                          />
                          <div>
                            <label htmlFor={`${uid}-chk-${item.id}`}>{item.text}</label>
                            <div className="ptaa-check-meta">
                              <span className={`ptaa-badge ${item.priority === 'primary' ? 'ptaa-badge-info' : 'ptaa-badge-neutral'}`}>
                                {item.priority === 'primary' ? 'Recommended for this mode' : 'General check'}
                              </span>
                              <span>{item.authorityLevel}</span>
                              {item.source && (
                                <>
                                  <FreshnessBadge freshness={item.source.freshness} />
                                  <OfficialSourceLink source={item.source} label="Verify source" />
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </fieldset>
                  ))}
                </div>

                <div className="ptaa-section">
                  <h3>Build a personal, redacted preparation packet</h3>
                  <p className="ptaa-field-help">
                    Nothing typed here is sent to a server or stored after closing this tab. Sensitive identifiers are auto-redacted before export.
                  </p>

                  {Object.keys(formErrors).length > 0 && (
                    <div className="ptaa-banner ptaa-banner-danger" role="alert">
                      <strong>Please complete the required fields:</strong>
                      <ul className="ptaa-list">
                        {Object.entries(formErrors).map(([fieldId, message]) => (
                          <li key={fieldId}>{message}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {liveFormPrivacy.length > 0 && (
                    <div className="ptaa-banner ptaa-banner-warning" role="alert">
                      <strong>Privacy warning — sensitive pattern detected</strong>
                      <p>
                        Remove personal identifiers before copying or filing externally. Exported packets will auto-redact:
                        {' '}
                        {liveFormPrivacy.map((w) => `${w.label} (${w.fieldLabel})`).join(', ')}.
                      </p>
                    </div>
                  )}

                  <form onSubmit={handleGeneratePacket} noValidate>
                    <div className="ptaa-grid">
                      {WORKFLOW_FORM_FIELDS.map((field) => {
                        const inputId = `${uid}-field-${field.id}`;
                        const errId = `${uid}-err-${field.id}`;
                        const hasError = Boolean(formErrors[field.id]);
                        return (
                          <div key={field.id} className="ptaa-field">
                            <label htmlFor={inputId}>
                              {field.label}
                              {field.required ? ' *' : ''}
                            </label>
                            {field.type === 'select' ? (
                              <select
                                id={inputId}
                                value={formValues[field.id] || ''}
                                onChange={(e) => handleFieldChange(field.id, e.target.value)}
                                aria-invalid={hasError}
                                aria-describedby={hasError ? errId : undefined}
                                required={field.required}
                              >
                                <option value="">Choose an option</option>
                                {(field.options || []).map((opt) => (
                                  <option key={opt} value={opt}>{opt}</option>
                                ))}
                              </select>
                            ) : field.type === 'textarea' ? (
                              <textarea
                                id={inputId}
                                value={formValues[field.id] || ''}
                                onChange={(e) => handleFieldChange(field.id, e.target.value)}
                                placeholder={field.placeholder}
                                aria-invalid={hasError}
                                aria-describedby={hasError ? errId : undefined}
                              />
                            ) : (
                              <input
                                id={inputId}
                                type="text"
                                value={formValues[field.id] || ''}
                                onChange={(e) => handleFieldChange(field.id, e.target.value)}
                                placeholder={field.placeholder}
                                aria-invalid={hasError}
                                aria-describedby={hasError ? errId : undefined}
                                required={field.required}
                              />
                            )}
                            {hasError && (
                              <p id={errId} className="ptaa-field-error">
                                {formErrors[field.id]}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="ptaa-btn-row ptaa-no-print">
                      <button type="submit" className="ptaa-btn ptaa-btn-primary">
                        Generate redacted packet
                      </button>
                      <button
                        type="button"
                        className="ptaa-btn"
                        disabled={!generatedPacketText}
                        onClick={() => handleCopy(generatedPacketText, 'Preparation packet')}
                      >
                        Copy TXT
                      </button>
                      <button
                        type="button"
                        className="ptaa-btn"
                        disabled={!generatedPacketText}
                        onClick={() =>
                          handleDownload(
                            `transport-access-audit-${sanitizeFilenamePart(stateId)}-${sanitizeFilenamePart(modeId)}.txt`,
                            generatedPacketText,
                            'text/plain;charset=utf-8',
                            'TXT packet',
                          )
                        }
                      >
                        Download TXT
                      </button>
                      <button
                        type="button"
                        className="ptaa-btn"
                        disabled={!generatedPacketJson}
                        onClick={() =>
                          handleDownload(
                            `transport-access-audit-${sanitizeFilenamePart(stateId)}-${sanitizeFilenamePart(modeId)}.json`,
                            generatedPacketJson,
                            'application/json;charset=utf-8',
                            'JSON packet',
                          )
                        }
                      >
                        Download JSON
                      </button>
                      <button
                        type="button"
                        className="ptaa-btn"
                        disabled={!generatedPacketText}
                        onClick={() => window.print()}
                      >
                        Print packet
                      </button>
                    </div>
                  </form>

                  {generatedPacketText && (
                    <div className="ptaa-section">
                      <h4>Generated redacted packet preview</h4>
                      <pre className="ptaa-pre" aria-label="Generated preparation packet preview">
                        {generatedPacketText}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'sources' && (
              <div>
                <div className="ptaa-section">
                  <h2>Official source directory &amp; freshness audit</h2>
                  <p className="ptaa-field-help">
                    Every entry lists its issuing authority, applicable geography, rule/notice version, last-verified date, freshness status, and official HTTPS link (or explicit unavailable fallback).
                  </p>
                  <div className="ptaa-grid" style={{ marginTop: '0.85rem' }}>
                    <div className="ptaa-field">
                      <label htmlFor={`${uid}-src-query`}>Search sources</label>
                      <input
                        id={`${uid}-src-query`}
                        type="search"
                        value={sourceFilters.query}
                        onChange={(e) =>
                          setSourceFilters((cur) => ({ ...cur, query: e.target.value }))
                        }
                        placeholder="Search authority, rule, state, AIS-153, RailMadad…"
                      />
                    </div>
                    <div className="ptaa-field">
                      <label htmlFor={`${uid}-src-status`}>Freshness status</label>
                      <select
                        id={`${uid}-src-status`}
                        value={sourceFilters.statusFilter}
                        onChange={(e) =>
                          setSourceFilters((cur) => ({ ...cur, statusFilter: e.target.value }))
                        }
                      >
                        <option value="all">All statuses</option>
                        <option value="active">Active (verified)</option>
                        <option value="due_soon">Re-verification due soon</option>
                        <option value="stale">Stale — re-verify</option>
                        <option value="outdated">Outdated / Superseded</option>
                        <option value="conflicting">Conflicting guidance</option>
                        <option value="unverified">Unverified</option>
                        <option value="unavailable">Official link unavailable</option>
                      </select>
                    </div>
                    <div className="ptaa-field">
                      <label htmlFor={`${uid}-src-level`}>Government tier</label>
                      <select
                        id={`${uid}-src-level`}
                        value={sourceFilters.levelFilter}
                        onChange={(e) =>
                          setSourceFilters((cur) => ({ ...cur, levelFilter: e.target.value }))
                        }
                      >
                        <option value="all">All tiers</option>
                        <option value="National">National</option>
                        <option value="State / UT">State / UT</option>
                        <option value="Local / Field">Local / Field</option>
                      </select>
                    </div>
                    <div className="ptaa-field">
                      <label htmlFor={`${uid}-src-mode`}>Transport mode</label>
                      <select
                        id={`${uid}-src-mode`}
                        value={sourceFilters.modeFilter}
                        onChange={(e) =>
                          setSourceFilters((cur) => ({ ...cur, modeFilter: e.target.value }))
                        }
                      >
                        <option value="all">All modes</option>
                        {TRANSPORT_MODES.map((m) => (
                          <option key={m.id} value={m.id}>{m.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="ptaa-btn-row">
                    <span className="ptaa-chip">{filteredSources.length} matching source(s)</span>
                    <button
                      type="button"
                      className="ptaa-btn"
                      onClick={() => {
                        setSourceFilters(INITIAL_FILTERS);
                        announce('Source filters cleared.');
                      }}
                    >
                      Clear filters
                    </button>
                  </div>

                  {filteredSources.length === 0 ? (
                    <div className="ptaa-empty" style={{ marginTop: '1rem' }}>
                      <h3>No matching official sources</h3>
                      <p>Try broadening your search keyword or resetting the status, tier, or transport mode filter.</p>
                      <button
                        type="button"
                        className="ptaa-btn ptaa-btn-primary"
                        onClick={() => {
                          setSourceFilters(INITIAL_FILTERS);
                          announce('Source filters reset.');
                        }}
                      >
                        Reset source filters
                      </button>
                    </div>
                  ) : (
                    <div className="ptaa-grid" style={{ marginTop: '1rem' }}>
                      {filteredSources.map((source) => (
                        <article key={source.id} className="ptaa-card">
                          <div className="ptaa-meta-row" style={{ marginBottom: '0.35rem' }}>
                            <FreshnessBadge freshness={source.freshness} />
                            <span className="ptaa-badge ptaa-badge-neutral">{source.level}</span>
                          </div>
                          <h4>{source.name}</h4>
                          <dl className="ptaa-meta-dl">
                            <dt>Issuing authority</dt>
                            <dd>{source.issuingAuthority}</dd>
                            <dt>Geography</dt>
                            <dd>{source.applicableGeography}</dd>
                            <dt>Rule version</dt>
                            <dd>{source.ruleVersion}</dd>
                            <dt>Last verified</dt>
                            <dd>{source.lastVerified}</dd>
                            <dt>Status note</dt>
                            <dd>{source.freshness.reason}</dd>
                            <dt>Source link</dt>
                            <dd><OfficialSourceLink source={source} /></dd>
                          </dl>
                        </article>
                      ))}
                    </div>
                  )}
                </div>

                <div className="ptaa-section">
                  <h3>Known conflicts, outdated notices &amp; information gaps ({route.conflicts.length})</h3>
                  <p className="ptaa-field-help">
                    Showing active ambiguity alerts relevant to <strong>{route.mode.label}</strong> in <strong>{route.stateProfile.label}</strong>.
                  </p>
                  {route.conflicts.length === 0 ? (
                    <div className="ptaa-empty" style={{ marginTop: '0.75rem' }}>
                      <h4>No specific conflicts catalogued for this selection</h4>
                      <p>Still confirm active circulars directly on the linked official portals before filing.</p>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gap: '0.75rem', marginTop: '0.75rem' }}>
                      {route.conflicts.map((conflict) => (
                        <article key={conflict.id} className="ptaa-card">
                          <div className="ptaa-meta-row" style={{ marginBottom: '0.35rem' }}>
                            <span className={`ptaa-badge ${conflict.severity === 'high' ? 'ptaa-badge-danger' : 'ptaa-badge-warning'}`}>
                              {conflict.status.toUpperCase()}
                            </span>
                            <span className="ptaa-chip">Severity: {conflict.severity}</span>
                          </div>
                          <h4>{conflict.title}</h4>
                          <p>{conflict.summary}</p>
                          <p><strong>Recommended handling:</strong> {conflict.guidance}</p>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'privacy' && (
              <div>
                <div className="ptaa-section">
                  <h2>Privacy, data minimization &amp; storage disclosure</h2>
                  <p>{STORAGE_DISCLOSURE.summary}</p>
                  <div className="ptaa-grid" style={{ marginTop: '0.85rem' }}>
                    <article className="ptaa-card">
                      <h3>Kept temporarily in page memory</h3>
                      <ul className="ptaa-list">
                        {STORAGE_DISCLOSURE.collectedItems.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </article>
                    <article className="ptaa-card">
                      <h3>Never collected or required</h3>
                      <ul className="ptaa-list">
                        {STORAGE_DISCLOSURE.neverCollected.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </article>
                  </div>
                  <div className="ptaa-banner ptaa-banner-info" style={{ marginTop: '1rem' }}>
                    <strong>Public view safeguard</strong>
                    <p>{STORAGE_DISCLOSURE.publicVisibilityNote}</p>
                    <p>{STORAGE_DISCLOSURE.clearAction}</p>
                  </div>
                </div>

                <div className="ptaa-section">
                  <h3>Local redaction check (test text stays on this device)</h3>
                  <div className="ptaa-field">
                    <label htmlFor={`${uid}-privacy-sample`}>
                      Paste draft notes to preview automatic sensitive-data redaction
                    </label>
                    <textarea
                      id={`${uid}-privacy-sample`}
                      value={privacySample}
                      onChange={(e) => setPrivacySample(e.target.value)}
                      placeholder="Try dummy values like: Aadhaar 2345 6789 0123, UDID: KA12345678, PNR: 4512345678, MH12AB1234, phone 9876543210"
                    />
                  </div>
                  {privacySample && (
                    <div style={{ marginTop: '0.85rem' }}>
                      <p className="ptaa-field-help">
                        {privacyScratchpadFindings.length > 0
                          ? `Detected patterns: ${privacyScratchpadFindings.map((f) => `${f.label} (×${f.count})`).join(', ')}`
                          : 'No known sensitive identifier patterns detected.'}
                      </p>
                      <pre className="ptaa-pre" aria-label="Redacted text preview">
                        {privacyScratchpadRedacted}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'report' && (
              <div>
                <div className="ptaa-section">
                  <h2>{INCORRECT_INFO_REPORT_GUIDE.heading}</h2>
                  <ol className="ptaa-list">
                    {INCORRECT_INFO_REPORT_GUIDE.steps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                  <p className="ptaa-field-help">
                    <strong>Maintenance cadence:</strong> {INCORRECT_INFO_REPORT_GUIDE.maintenanceCadence}
                  </p>
                </div>

                <div className="ptaa-section">
                  <h3>Build a public-safe correction draft</h3>
                  <form onSubmit={handleBuildReportDraft}>
                    <div className="ptaa-grid">
                      <div className="ptaa-field">
                        <label htmlFor={`${uid}-rpt-src`}>Affected source record</label>
                        <select
                          id={`${uid}-rpt-src`}
                          value={reportSourceId}
                          onChange={(e) => setReportSourceId(e.target.value)}
                        >
                          <option value="">No matching source (missing official portal)</option>
                          {SOURCE_CATALOG.map((source) => (
                            <option key={source.id} value={source.id}>
                              {source.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="ptaa-field">
                        <label htmlFor={`${uid}-rpt-cat`}>Issue category</label>
                        <select
                          id={`${uid}-rpt-cat`}
                          value={reportCategory}
                          onChange={(e) => setReportCategory(e.target.value)}
                        >
                          {INCORRECT_INFO_REPORT_GUIDE.issueCategories.map((cat) => (
                            <option key={cat.id} value={cat.id}>{cat.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="ptaa-field" style={{ marginTop: '0.85rem' }}>
                      <label htmlFor={`${uid}-rpt-url`}>Suggested replacement official HTTPS URL (optional)</label>
                      <input
                        id={`${uid}-rpt-url`}
                        type="text"
                        value={reportSuggestedUrl}
                        onChange={(e) => setReportSuggestedUrl(e.target.value)}
                        placeholder="https://example.gov.in/..."
                      />
                    </div>

                    <div className="ptaa-field" style={{ marginTop: '0.85rem' }}>
                      <label htmlFor={`${uid}-rpt-detail`}>What is outdated, broken, or conflicting? (no personal data)</label>
                      <textarea
                        id={`${uid}-rpt-detail`}
                        value={reportDetail}
                        onChange={(e) => setReportDetail(e.target.value)}
                        placeholder="Example: Portal moved to a new HTTPS subdomain or cites a newer Gazette amendment number."
                      />
                    </div>

                    <div className="ptaa-btn-row ptaa-no-print">
                      <button type="submit" className="ptaa-btn ptaa-btn-primary">
                        Generate public-safe report JSON
                      </button>
                      <button
                        type="button"
                        className="ptaa-btn"
                        disabled={!reportDraftResult}
                        onClick={() =>
                          handleCopy(
                            JSON.stringify(reportDraftResult.draft, null, 2),
                            'Public-safe correction draft',
                          )
                        }
                      >
                        Copy draft JSON
                      </button>
                      <button
                        type="button"
                        className="ptaa-btn"
                        disabled={!reportDraftResult}
                        onClick={() =>
                          handleDownload(
                            'transport-accessibility-source-correction.json',
                            JSON.stringify(reportDraftResult.draft, null, 2),
                            'application/json;charset=utf-8',
                            'Correction draft JSON',
                          )
                        }
                      >
                        Download draft JSON
                      </button>
                    </div>
                  </form>

                  {reportDraftResult && (
                    <div className="ptaa-section">
                      {reportDraftResult.rejectedSuggestedUrl && (
                        <div className="ptaa-banner ptaa-banner-warning" role="alert">
                          <strong>Suggested URL excluded</strong>
                          <p>Only valid <code>https://</code> URLs without credentials are accepted in public drafts.</p>
                        </div>
                      )}
                      {reportDraftResult.redactedCount > 0 && (
                        <div className="ptaa-banner ptaa-banner-warning" role="alert">
                          <strong>{reportDraftResult.redactedCount} sensitive value(s) auto-redacted</strong>
                          <p>Redacted categories: {reportDraftResult.redactedTypes.join(', ')}.</p>
                        </div>
                      )}
                      <h4>Public-safe draft preview (allowlisted context only)</h4>
                      <pre className="ptaa-pre" aria-label="Public-safe report draft preview">
                        {JSON.stringify(reportDraftResult.draft, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </>
      )}

      <p className="ptaa-live" role="status" aria-live="polite">
        {announcement}
      </p>
    </RootTag>
  );
}
