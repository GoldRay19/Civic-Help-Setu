import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardCopy,
  ExternalLink,
  Printer,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  ACKNOWLEDGEMENT_TIPS,
  AREA_TYPES,
  CONCERN_CATEGORIES,
  FOLLOW_UP_STAGES,
  LANGUAGES,
  REPORTING_STEPS,
  SAFE_PHOTO_RULES,
  SCHOOL_MANAGEMENT_TYPES,
  UI_COPY,
  URGENCY_COMPARISON,
  buildFollowUpNote,
  detectPossiblePersonalInfo,
  getChecklistItems,
  resolveAuthorityPathway,
} from './guideData.js';
import {
  SOURCES_META,
  STATE_PORTALS,
  getAllMaintainableSources,
  isSafeOfficialUrl,
} from './sources.js';
import './guide.css';

const ALL_SOURCES = getAllMaintainableSources();
const STATE_OPTIONS = Object.values(STATE_PORTALS);

function getEffectiveUrgency(concern, override) {
  if (override === 'urgent' || override === 'routine') return override;
  return concern.defaultUrgency === 'urgent' ? 'urgent' : 'routine';
}

export default function SchoolBuildingDamageGuide() {
  const [lang, setLang] = useState('en');
  const [concernId, setConcernId] = useState(CONCERN_CATEGORIES[0].id);
  const [urgencyOverride, setUrgencyOverride] = useState(null);
  const [stateCode, setStateCode] = useState('OTHER');
  const [areaType, setAreaType] = useState('rural');
  const [schoolType, setSchoolType] = useState('state-govt');
  const [checkedMap, setCheckedMap] = useState({});
  const [roomLabel, setRoomLabel] = useState('');
  const [observedDate, setObservedDate] = useState('');
  const [referenceCode, setReferenceCode] = useState('');
  const [stageId, setStageId] = useState('initial');
  const [copyStatus, setCopyStatus] = useState('');

  const copy = UI_COPY[lang] || UI_COPY.en;
  const activeConcern =
    CONCERN_CATEGORIES.find((item) => item.id === concernId) || CONCERN_CATEGORIES[0];
  const effectiveUrgency = getEffectiveUrgency(activeConcern, urgencyOverride);
  const checklistItems = useMemo(() => getChecklistItems(activeConcern.id), [activeConcern.id]);
  const completedCount = checklistItems.filter((item) => Boolean(checkedMap[item.id])).length;
  const progressPct =
    checklistItems.length > 0 ? Math.round((completedCount / checklistItems.length) * 100) : 0;

  const pathway = useMemo(
    () => resolveAuthorityPathway({ stateCode, areaType, schoolType }),
    [stateCode, areaType, schoolType]
  );

  const followUpNote = useMemo(
    () =>
      buildFollowUpNote({
        lang,
        concernId: activeConcern.id,
        urgency: effectiveUrgency,
        roomLabel,
        observedDate,
        referenceCode,
        stageId,
      }),
    [lang, activeConcern.id, effectiveUrgency, roomLabel, observedDate, referenceCode, stageId]
  );

  const hasPossiblePii = useMemo(
    () => detectPossiblePersonalInfo(`${roomLabel} ${referenceCode}`),
    [roomLabel, referenceCode]
  );

  const handleSelectConcern = (nextId) => {
    setConcernId(nextId);
    setUrgencyOverride(null);
    setCopyStatus('');
  };

  const handleToggleChecklist = (itemId) => {
    setCheckedMap((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  };

  const handleResetChecklist = () => {
    setCheckedMap({});
  };

  const handleCopyNote = async () => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(followUpNote);
        setCopyStatus(copy.copiedText);
      } else {
        setCopyStatus(copy.copyFailedText);
      }
    } catch {
      setCopyStatus(copy.copyFailedText);
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const badgeLabelFor = (level) => {
    if (level === 'urgent') return copy.urgentBadge;
    if (level === 'routine') return copy.routineBadge;
    return copy.eitherBadge;
  };

  return (
    <main className="sbdg-shell" lang={lang}>
      <a href="#sbdg-steps" className="sbdg-skip-link">
        {copy.skipToSteps}
      </a>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={copy.badgeText}
        badgeType="success"
        title={copy.title}
        subtitle={copy.subtitle}
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: copy.title }]}
      >
        <div className="sbdg-toolbar">
          <div className="sbdg-lang-group" role="group" aria-label={copy.languageLabel}>
            {LANGUAGES.map((option) => (
              <button
                key={option.id}
                type="button"
                className="sbdg-lang-btn"
                aria-pressed={lang === option.id}
                onClick={() => {
                  setLang(option.id);
                  setCopyStatus('');
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
          <button type="button" className="sbdg-btn sbdg-btn--small" onClick={handlePrint}>
            <Printer size={16} aria-hidden="true" />
            {copy.printButton}
          </button>
        </div>
      </StandardPageHeader>

      <div className="sbdg-banner sbdg-banner--disclaimer" role="note">
        <h2>
          <ShieldCheck size={18} aria-hidden="true" />
          {copy.disclaimerTitle}
        </h2>
        <p>{copy.disclaimerBody}</p>
      </div>

      <div className="sbdg-banner sbdg-banner--urgent" role="alert">
        <h2>
          <ShieldAlert size={18} aria-hidden="true" />
          {copy.urgentBannerTitle}
        </h2>
        <p>{copy.urgentBannerBody}</p>
      </div>

      {/* Step-by-step reporting pathway */}
      <section id="sbdg-steps" className="sbdg-section" aria-labelledby="sbdg-steps-title">
        <h2 id="sbdg-steps-title">{copy.stepsHeading}</h2>
        <p className="sbdg-section-intro">{copy.stepsIntro}</p>
        <ol className="sbdg-steps">
          {REPORTING_STEPS.map((step) => (
            <li key={step.id} className="sbdg-step">
              <span className="sbdg-step-num" aria-hidden="true">
                {step.number}
              </span>
              <strong>{step.title[lang]}</strong>
              <p>{step.detail[lang]}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Step 1: Urgent vs Routine */}
      <section className="sbdg-section" aria-labelledby="sbdg-urgency-title">
        <h2 id="sbdg-urgency-title">{copy.urgencyHeading}</h2>
        <p className="sbdg-section-intro">{copy.urgencyIntro}</p>
        <div className="sbdg-two-col">
          <div className="sbdg-card sbdg-card--urgent">
            <h3>
              <AlertTriangle size={18} aria-hidden="true" />
              {copy.urgentCardTitle}
            </h3>
            <ul>
              {URGENCY_COMPARISON.urgent.map((item) => (
                <li key={item.en}>{item[lang]}</li>
              ))}
            </ul>
            <p className="sbdg-action-note">{copy.urgentCardAction}</p>
          </div>
          <div className="sbdg-card sbdg-card--routine">
            <h3>
              <CheckCircle2 size={18} aria-hidden="true" />
              {copy.routineCardTitle}
            </h3>
            <ul>
              {URGENCY_COMPARISON.routine.map((item) => (
                <li key={item.en}>{item[lang]}</li>
              ))}
            </ul>
            <p className="sbdg-action-note">{copy.routineCardAction}</p>
          </div>
        </div>
      </section>

      {/* Step 2: Common reportable concerns */}
      <section className="sbdg-section" aria-labelledby="sbdg-concerns-title">
        <h2 id="sbdg-concerns-title">{copy.concernsHeading}</h2>
        <p className="sbdg-section-intro">{copy.concernsIntro}</p>
        <div className="sbdg-concern-grid">
          {CONCERN_CATEGORIES.map((concern) => (
            <button
              key={concern.id}
              type="button"
              className="sbdg-chip"
              aria-pressed={activeConcern.id === concern.id}
              onClick={() => handleSelectConcern(concern.id)}
            >
              <span>{concern.label[lang]}</span>
              <span className={`sbdg-badge sbdg-badge--${concern.defaultUrgency}`}>
                {copy.defaultUrgencyLabel}: {badgeLabelFor(concern.defaultUrgency)}
              </span>
            </button>
          ))}
        </div>

        <div className="sbdg-concern-detail">
          <p className="sbdg-section-intro">
            <strong>{activeConcern.label[lang]}:</strong> {activeConcern.examples[lang]}
          </p>
          <div className="sbdg-override-row">
            <span>{copy.overridePrompt}</span>
            <button
              type="button"
              className="sbdg-btn sbdg-btn--small"
              aria-pressed={effectiveUrgency === 'urgent'}
              onClick={() => setUrgencyOverride('urgent')}
            >
              {copy.overrideUrgent}
            </button>
            <button
              type="button"
              className="sbdg-btn sbdg-btn--small"
              aria-pressed={effectiveUrgency === 'routine'}
              onClick={() => setUrgencyOverride('routine')}
            >
              {copy.overrideRoutine}
            </button>
          </div>
          <p className="sbdg-note">
            <span className={`sbdg-badge sbdg-badge--${effectiveUrgency}`}>
              {badgeLabelFor(effectiveUrgency)}
            </span>{' '}
            {effectiveUrgency === 'urgent' ? copy.urgentCardAction : copy.routineCardAction}
          </p>
        </div>
      </section>

      {/* Step 3: Authority channel finder */}
      <section className="sbdg-section" aria-labelledby="sbdg-authority-title">
        <h2 id="sbdg-authority-title">{copy.authorityHeading}</h2>
        <p className="sbdg-section-intro">{copy.authorityIntro}</p>
        <div className="sbdg-form-grid">
          <div className="sbdg-field">
            <label htmlFor="sbdg-state">{copy.stateLabel}</label>
            <select
              id="sbdg-state"
              className="sbdg-select"
              value={stateCode}
              onChange={(event) => setStateCode(event.target.value)}
            >
              {STATE_OPTIONS.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.label[lang]}
                </option>
              ))}
            </select>
          </div>
          <div className="sbdg-field">
            <label htmlFor="sbdg-area">{copy.areaLabel}</label>
            <select
              id="sbdg-area"
              className="sbdg-select"
              value={areaType}
              onChange={(event) => setAreaType(event.target.value)}
            >
              {AREA_TYPES.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label[lang]}
                </option>
              ))}
            </select>
          </div>
          <div className="sbdg-field">
            <label htmlFor="sbdg-school-type">{copy.schoolTypeLabel}</label>
            <select
              id="sbdg-school-type"
              className="sbdg-select"
              value={schoolType}
              onChange={(event) => setSchoolType(event.target.value)}
            >
              {SCHOOL_MANAGEMENT_TYPES.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label[lang]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="sbdg-tier-list">
          <div className="sbdg-tier">
            <h3>{copy.firstContactLabel}</h3>
            <p>{pathway.firstContact[lang]}</p>
          </div>
          <div className="sbdg-tier">
            <h3>{copy.secondContactLabel}</h3>
            <p>{pathway.secondContact[lang]}</p>
          </div>
          <div className="sbdg-tier">
            <h3>{copy.escalationLabel}</h3>
            <p>{pathway.escalation[lang]}</p>
          </div>
        </div>

        <p className="sbdg-note">{pathway.stateNote[lang]}</p>
        <p className="sbdg-note">{copy.udiseTip}</p>

        {pathway.links.length > 0 && (
          <div className="sbdg-inline-links">
            {pathway.links.map(
              (link) =>
                isSafeOfficialUrl(link.url) && (
                  <a
                    key={link.id}
                    className="sbdg-link"
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {link.title}
                    <ExternalLink size={14} aria-hidden="true" />
                  </a>
                )
            )}
          </div>
        )}
      </section>

      {/* Step 4: Safe evidence checklist & photo guidance */}
      <section className="sbdg-section" aria-labelledby="sbdg-checklist-title">
        <div className="sbdg-section-header">
          <div>
            <h2 id="sbdg-checklist-title">{copy.checklistHeading}</h2>
            <p className="sbdg-section-intro">{copy.checklistIntro}</p>
          </div>
          <div className="sbdg-progress-row">
            <span className="sbdg-badge sbdg-badge--safe">{copy.privacyNoPiiBadge}</span>
            <strong aria-live="polite">
              {copy.checklistProgressPrefix} {completedCount}/{checklistItems.length} ({progressPct}
              %)
            </strong>
            <button
              type="button"
              className="sbdg-btn sbdg-btn--small"
              onClick={handleResetChecklist}
            >
              {copy.resetChecklist}
            </button>
          </div>
        </div>

        <ul className="sbdg-checklist">
          {checklistItems.map((item) => (
            <li key={item.id}>
              <label className="sbdg-checkbox">
                <input
                  type="checkbox"
                  checked={Boolean(checkedMap[item.id])}
                  onChange={() => handleToggleChecklist(item.id)}
                />
                <span>{item.label[lang]}</span>
              </label>
            </li>
          ))}
        </ul>

        <div className="sbdg-two-col">
          <div className="sbdg-card sbdg-card--routine">
            <h3>
              <Camera size={18} aria-hidden="true" />
              {copy.photoRulesTitle} — {copy.photoRulesDoTitle}
            </h3>
            <ul>
              {SAFE_PHOTO_RULES.doItems.map((item) => (
                <li key={item.en}>{item[lang]}</li>
              ))}
            </ul>
          </div>
          <div className="sbdg-card sbdg-card--urgent">
            <h3>
              <ShieldAlert size={18} aria-hidden="true" />
              {copy.photoRulesTitle} — {copy.photoRulesDontTitle}
            </h3>
            <ul>
              {SAFE_PHOTO_RULES.dontItems.map((item) => (
                <li key={item.en}>{item[lang]}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Step 5: Acknowledgement & follow-up */}
      <section className="sbdg-section" aria-labelledby="sbdg-followup-title">
        <h2 id="sbdg-followup-title">{copy.followUpHeading}</h2>
        <p className="sbdg-section-intro">{copy.followUpIntro}</p>

        <div className="sbdg-card" style={{ marginTop: '0.9rem' }}>
          <h3>{copy.ackTipsTitle}</h3>
          <ul>
            {ACKNOWLEDGEMENT_TIPS.map((tip) => (
              <li key={tip.en}>{tip[lang]}</li>
            ))}
          </ul>
        </div>

        <h3 style={{ marginTop: '1.1rem', marginBottom: '0.25rem' }}>{copy.timelineTitle}</h3>
        <div className="sbdg-timeline">
          {FOLLOW_UP_STAGES.map((stage) => (
            <div key={stage.id} className="sbdg-stage">
              <span className="sbdg-stage-when">{stage.when[lang]}</span>
              <h4>{stage.label[lang]}</h4>
              <p>{stage.action[lang]}</p>
            </div>
          ))}
        </div>

        <div className="sbdg-card" style={{ marginTop: '1.1rem' }}>
          <h3>{copy.builderTitle}</h3>
          <p className="sbdg-section-intro">{copy.builderHint}</p>
          <div className="sbdg-form-grid">
            <div className="sbdg-field">
              <label htmlFor="sbdg-stage">{copy.stageLabel}</label>
              <select
                id="sbdg-stage"
                className="sbdg-select"
                value={stageId}
                onChange={(event) => setStageId(event.target.value)}
              >
                {FOLLOW_UP_STAGES.map((stage) => (
                  <option key={stage.id} value={stage.id}>
                    {stage.label[lang]}
                  </option>
                ))}
              </select>
            </div>
            <div className="sbdg-field">
              <label htmlFor="sbdg-room">{copy.roomLabel}</label>
              <input
                id="sbdg-room"
                type="text"
                className="sbdg-input"
                value={roomLabel}
                placeholder={copy.roomPlaceholder}
                onChange={(event) => setRoomLabel(event.target.value)}
              />
            </div>
            <div className="sbdg-field">
              <label htmlFor="sbdg-date">{copy.observedLabel}</label>
              <input
                id="sbdg-date"
                type="date"
                className="sbdg-input"
                value={observedDate}
                onChange={(event) => setObservedDate(event.target.value)}
              />
            </div>
            <div className="sbdg-field">
              <label htmlFor="sbdg-ref">{copy.refLabel}</label>
              <input
                id="sbdg-ref"
                type="text"
                className="sbdg-input"
                value={referenceCode}
                placeholder={copy.refPlaceholder}
                onChange={(event) => setReferenceCode(event.target.value)}
              />
            </div>
          </div>

          {hasPossiblePii && (
            <div className="sbdg-banner sbdg-banner--warning" role="alert">
              <p>{copy.piiWarning}</p>
            </div>
          )}

          <div className="sbdg-field" style={{ marginTop: '0.85rem' }}>
            <label htmlFor="sbdg-preview">{copy.previewLabel}</label>
            <textarea
              id="sbdg-preview"
              className="sbdg-textarea"
              readOnly
              value={followUpNote}
            />
          </div>

          <div className="sbdg-actions">
            <button type="button" className="sbdg-btn sbdg-btn--primary" onClick={handleCopyNote}>
              <ClipboardCopy size={16} aria-hidden="true" />
              {copy.copyButton}
            </button>
            <span role="status" aria-live="polite" className="sbdg-note" style={{ margin: 0 }}>
              {copyStatus}
            </span>
          </div>
        </div>
      </section>

      {/* Maintainable official authority links & guidance sources */}
      <section className="sbdg-section" aria-labelledby="sbdg-sources-title">
        <h2 id="sbdg-sources-title">{copy.sourcesHeading}</h2>
        <p className="sbdg-section-intro">{copy.sourcesIntro}</p>
        <div className="sbdg-source-grid">
          {ALL_SOURCES.map((source) => (
            <article key={source.id} className="sbdg-source-card">
              <h3>{source.title}</h3>
              <p className="sbdg-source-meta">
                {copy.authorityLabel}: {source.authority}
              </p>
              <p className="sbdg-source-meta">
                {copy.jurisdictionLabel}: {source.jurisdiction} · {copy.lastCheckedLabel}:{' '}
                {source.lastChecked}
              </p>
              <p className="sbdg-note" style={{ marginTop: 0 }}>
                {source.note}
              </p>
              {isSafeOfficialUrl(source.url) && (
                <a
                  className="sbdg-link"
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {copy.openOfficialLabel}
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
              )}
            </article>
          ))}
        </div>

        <div className="sbdg-maintainer-note">
          <strong>{copy.maintenanceHeading}:</strong> {SOURCES_META.updateGuide} (Issue #
          {SOURCES_META.issueNumber}, {copy.lastCheckedLabel}: {SOURCES_META.lastReviewedDate}).
        </div>
      </section>
    </main>
  );
}
