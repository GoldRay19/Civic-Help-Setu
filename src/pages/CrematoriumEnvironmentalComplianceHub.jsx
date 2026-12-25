import { useMemo, useState } from 'react';
import { AlertTriangle, ExternalLink, FileText, Printer, Search, ShieldCheck } from 'lucide-react';
import StandardPageHeader from '../components/common/StandardPageHeader';
import { useLanguage } from '../context/LanguageContext';
import {
  CONCERN_CATEGORIES,
  CREMATORIUM_ENVIRONMENTAL_SOURCES,
  FACILITY_ENVIRONMENTAL_RECORDS,
  INDIAN_STATE_UT_OPTIONS,
} from '../data/crematoriumEnvironmentalComplianceData';
import {
  assessEnvironmentalSourceFreshness,
  buildConcernPreparationSummary,
  containsSensitivePreparationSummaryText,
  filterEnvironmentalSources,
  getConcernRouting,
  redactPreparationSummaryText,
  validateConcernDraft,
} from '../services/crematoriumEnvironmentalComplianceService';
import './CrematoriumEnvironmentalComplianceHub.css';

const INITIAL_DRAFT = {
  jurisdiction: '',
  category: 'smoke',
  observedAt: '',
  facilityLabel: '',
  notes: '',
  evidence: [],
};

const CATEGORY_FALLBACKS = {
  smoke: 'Smoke or odour',
  'ash-waste': 'Ash or waste handling',
  drainage: 'Drainage or water concern',
  maintenance: 'Facility maintenance',
  other: 'Other concern',
};

const EVIDENCE_ITEMS = [
  ['dated-observation', 'Dated observation notes'],
  ['public-notice', 'Relevant official notice or inspection record'],
  ['facility-reference', 'Public facility name or directory reference'],
  ['earlier-reference', 'Earlier complaint acknowledgement, if available'],
];

export default function CrematoriumEnvironmentalComplianceHub() {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState(INITIAL_DRAFT);
  const [feedback, setFeedback] = useState('');
  const [validationErrors, setValidationErrors] = useState([]);
  const [showSummary, setShowSummary] = useState(false);
  const [summaryText, setSummaryText] = useState('');
  const sources = useMemo(() => filterEnvironmentalSources(CREMATORIUM_ENVIRONMENTAL_SOURCES, query), [query]);
  const routing = useMemo(() => getConcernRouting(draft.category), [draft.category]);
  const sensitiveContentDetected = validateConcernDraft(draft).sensitiveContentDetected;
  const sensitiveSummaryDetected = containsSensitivePreparationSummaryText(summaryText);
  const copy = (key, fallback) => t(`crematoriumEnvironmentalHub.${key}`, fallback);

  const updateDraft = (key, value) => {
    setDraft((previous) => ({ ...previous, [key]: value }));
    setShowSummary(false);
    setSummaryText('');
  };
  const toggleEvidence = (id) => {
    setDraft((previous) => ({
      ...previous,
      evidence: previous.evidence.includes(id)
        ? previous.evidence.filter((item) => item !== id)
        : [...previous.evidence, id],
    }));
    setShowSummary(false);
    setSummaryText('');
  };

  const handlePrepare = (event) => {
    event.preventDefault();
    const result = validateConcernDraft(draft);
    setValidationErrors(result.errors);
    setFeedback('');
    if (result.valid) {
      setSummaryText(buildConcernPreparationSummary(draft).text);
      setShowSummary(true);
      setFeedback(copy('summaryReady', 'Your draft is ready to review. It has not been submitted.'));
    } else {
      setSummaryText('');
      setShowSummary(false);
    }
  };

  const handleDownload = () => {
    const result = buildConcernPreparationSummary(draft);
    setValidationErrors(result.errors);
    if (!result.ok) return;
    const blob = new Blob([redactPreparationSummaryText(summaryText || result.text)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'environmental-concern-preparation.txt';
    anchor.click();
    URL.revokeObjectURL(url);
    setFeedback(copy('downloaded', 'A redacted preparation summary was downloaded.'));
  };

  return (
    <main className="section crematorium-environmental-hub" aria-labelledby="crematorium-environmental-title">
      <div className="container crematorium-environmental-hub__container">
        <StandardPageHeader
          eyebrow={copy('eyebrow', 'Public facility environmental information')}
          eyebrowIcon={<ShieldCheck size={15} aria-hidden="true" />}
          title={copy('title', 'Crematorium and Burial Ground Environmental Information')}
          subtitle={copy('subtitle', 'Review official environmental references, check what is and is not verified, and prepare a neutral concern summary for your own review.')}
          badgeText={copy('badge', 'Source-linked · No compliance verdicts')}
          badgeType="accent"
        />

        <div className="crematorium-environmental-hub__notice" role="note">
          <AlertTriangle size={20} aria-hidden="true" />
          <p>{copy('scopeNotice', 'Environmental requirements can depend on the facility, activity, location, and current official orders. This hub does not decide whether a facility complies or which authority has jurisdiction.')}</p>
        </div>

        <section className="crematorium-environmental-hub__section" aria-labelledby="environment-sources-heading">
          <div className="crematorium-environmental-hub__section-head">
            <div>
              <h2 id="environment-sources-heading">{copy('sourcesHeading', 'Official sources and provenance')}</h2>
              <p>{copy('sourcesIntro', 'Search source records by authority or topic. Historical guidance, rule indexes, and directories are labelled by type.')}</p>
              <p>{copy('sourceLanguageNote', 'Source titles and authority records stay in their published language; translated interface text is explanatory.')}</p>
            </div>
            <label className="crematorium-environmental-hub__search">
              <span>{copy('searchLabel', 'Search sources')}</span>
              <span className="crematorium-environmental-hub__search-control">
                <Search size={16} aria-hidden="true" />
                <input value={query} onChange={(event) => setQuery(event.target.value)} type="search" />
              </span>
            </label>
          </div>

          {sources.length === 0 ? (
            <p className="crematorium-environmental-hub__empty" role="status">{copy('noSources', 'No source records match this search. Clear the search to see the available records.')}</p>
          ) : (
            <div className="crematorium-environmental-hub__source-grid">
              {sources.map((source) => {
                const freshness = assessEnvironmentalSourceFreshness(source);
                return (
                  <article className="crematorium-environmental-hub__source-card" key={source.id}>
                    <div className="crematorium-environmental-hub__source-card-top">
                      <span className={`crematorium-environmental-hub__status is-${freshness.state}`}>{copy(`freshness.${freshness.state}`, freshness.state.replace('-', ' '))}</span>
                      <span className="crematorium-environmental-hub__source-kind">{source.sourceType.replaceAll('_', ' ')}</span>
                    </div>
                    <h3>{source.title}</h3>
                    <dl>
                      <div><dt>{copy('issuingAuthority', 'Issuing authority')}</dt><dd>{source.issuingAuthority}</dd></div>
                      <div><dt>{copy('jurisdiction', 'Jurisdiction')}</dt><dd>{source.jurisdiction}</dd></div>
                      <div><dt>{copy('publicationDate', 'Publication date')}</dt><dd>{source.publicationDate || copy('notStated', 'Not stated by source')}</dd></div>
                      <div><dt>{copy('lastVerified', 'Last checked')}</dt><dd>{source.lastVerifiedAt}</dd></div>
                      <div><dt>{copy('recordVersion', 'Record version')}</dt><dd>v{source.version}</dd></div>
                      <div><dt>{copy('legalStatus', 'Record status')}</dt><dd>{source.bindingStatus.replaceAll('_', ' ')}</dd></div>
                    </dl>
                    <p>{source.summary}</p>
                    <p className="crematorium-environmental-hub__source-caveat">{source.authorityScope}</p>
                    {freshness.needsReview && <p className="crematorium-environmental-hub__stale-note" role="status">{copy('sourceNeedsReview', 'This source record needs a maintainer freshness review.')}</p>}
                    <a href={source.canonicalUrl} target="_blank" rel="noreferrer noopener">
                      {copy('openSource', 'Open official source')} <ExternalLink size={14} aria-hidden="true" />
                    </a>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="crematorium-environmental-hub__section" aria-labelledby="facility-records-heading">
          <h2 id="facility-records-heading">{copy('facilityRecordsHeading', 'Facility-specific environmental records')}</h2>
          {FACILITY_ENVIRONMENTAL_RECORDS.length === 0 ? (
            <div className="crematorium-environmental-hub__empty" role="status">
              <p>{copy('facilityRecordsEmpty', 'No facility-specific environmental compliance record has been verified for this hub yet.')}</p>
              <p>{copy('absenceCaveat', 'An empty record list means information is unavailable here. It is not evidence of compliance, non-compliance, or a missing permit.')}</p>
            </div>
          ) : null}
          <p className="crematorium-environmental-hub__inline-links">
            <a href="/crematorium-directory">{copy('openFacilityDirectory', 'Open the existing public crematorium and burial-ground directory')}</a>
            <span>{copy('facilityDirectoryCaveat', 'Facility details and published operating notices should be confirmed from their linked municipal source.')}</span>
          </p>
        </section>

        <section className="crematorium-environmental-hub__section" aria-labelledby="concern-preparation-heading">
          <h2 id="concern-preparation-heading">{copy('prepareHeading', 'Prepare a concern summary')}</h2>
          <p>{copy('prepareIntro', 'This worksheet stays in the current page session. It does not upload files, save notes, or submit a complaint.')}</p>
          <form onSubmit={handlePrepare} noValidate>
            <div className="crematorium-environmental-hub__form-grid">
              <label>
                <span>{copy('stateLabel', 'State or Union Territory')} *</span>
                <select value={draft.jurisdiction} onChange={(event) => updateDraft('jurisdiction', event.target.value)} required>
                  <option value="">{copy('chooseState', 'Choose a jurisdiction')}</option>
                  {INDIAN_STATE_UT_OPTIONS.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
              <label>
                <span>{copy('categoryLabel', 'Concern category')} *</span>
                <select value={draft.category} onChange={(event) => updateDraft('category', event.target.value)} required>
                  {CONCERN_CATEGORIES.map(({ id, labelKey }) => <option key={id} value={id}>{t(labelKey, CATEGORY_FALLBACKS[id])}</option>)}
                </select>
              </label>
              <label>
                <span>{copy('observedDate', 'Observation date (optional)')}</span>
                <input type="date" value={draft.observedAt} onChange={(event) => updateDraft('observedAt', event.target.value)} />
              </label>
              <label>
                <span>{copy('facilityLabel', 'Public facility name or directory reference (optional)')}</span>
                <input maxLength={120} value={draft.facilityLabel} onChange={(event) => updateDraft('facilityLabel', event.target.value)} />
              </label>
              <label className="crematorium-environmental-hub__full-width">
                <span>{copy('notesLabel', 'Brief factual notes (optional)')}</span>
                <textarea maxLength={1000} rows={4} value={draft.notes} onChange={(event) => updateDraft('notes', event.target.value)} />
                <small>{copy('notesHint', 'Describe what you observed without names, identity numbers, contact details, or assumptions about a violation.')}</small>
              </label>
            </div>

            <fieldset className="crematorium-environmental-hub__evidence">
              <legend>{copy('evidenceHeading', 'Evidence checklist — references only; no files are uploaded')}</legend>
              {EVIDENCE_ITEMS.map(([id, label]) => (
                <label key={id}>
                  <input type="checkbox" checked={draft.evidence.includes(id)} onChange={() => toggleEvidence(id)} />
                  <span>{copy(`evidence.${id}`, label)}</span>
                </label>
              ))}
            </fieldset>

            <div className="crematorium-environmental-hub__privacy-warning" role="note">
              <strong>{copy('privacyHeading', 'Privacy reminder')}</strong>
              <p>{copy('privacyWarning', 'Do not enter bereaved-family names, exact private addresses, Aadhaar or other identity numbers, phone numbers, or medical details. Nothing in this worksheet is stored by the hub.')}</p>
              {(sensitiveContentDetected || sensitiveSummaryDetected) && <p role="status">{copy('sensitiveContentWarning', 'Sensitive-looking numbers or contact details were detected in the notes. The downloadable summary redacts common identifier patterns; review it before sharing.')}</p>}
            </div>

            {validationErrors.length > 0 && (
              <div className="crematorium-environmental-hub__errors" role="alert">
                <strong>{copy('validationHeading', 'Please review the following:')}</strong>
                <ul>{validationErrors.map((error) => <li key={error}>{error}</li>)}</ul>
              </div>
            )}

            <div className="crematorium-environmental-hub__actions">
              <button type="submit"><FileText size={16} aria-hidden="true" /> {copy('prepareButton', 'Review draft and authority route')}</button>
              <button type="button" className="secondary" onClick={() => window.print()}><Printer size={16} aria-hidden="true" /> {copy('printButton', 'Print this page')}</button>
            </div>
          </form>

          <div className="crematorium-environmental-hub__routing" aria-labelledby="routing-heading">
            <h3 id="routing-heading">{copy('routingHeading', 'Possible next steps — confirm locally')}</h3>
            <p>{copy('routingNotice', routing.notice)}</p>
            <ol>
              {routing.steps.map((step) => {
                const source = CREMATORIUM_ENVIRONMENTAL_SOURCES.find((item) => item.id === step.sourceId);
                return (
                  <li key={step.label}>
                    <strong>{step.label}</strong>
                    <span>{step.detail}</span>
                    {source && <a href={source.canonicalUrl} target="_blank" rel="noreferrer noopener">{copy('openDirectory', 'Open official directory')} <ExternalLink size={13} aria-hidden="true" /></a>}
                    {step.href && <a href={step.href}>{copy('openFacilityDirectory', 'Open facility directory')}</a>}
                  </li>
                );
              })}
            </ol>
          </div>

          {showSummary && (
            <div className="crematorium-environmental-hub__summary" aria-labelledby="summary-heading">
              <h3 id="summary-heading">{copy('summaryHeading', 'Editable preparation summary')}</h3>
              <label className="crematorium-environmental-hub__summary-editor">
                <span>{copy('summaryEditorLabel', 'Edit the draft before printing, downloading, or sharing it')}</span>
                <textarea aria-label={copy('summaryEditorLabel', 'Edit the draft before printing, downloading, or sharing it')} value={summaryText} onChange={(event) => setSummaryText(event.target.value)} rows={18} />
              </label>
              <p>{copy('summaryReview', 'Review and edit this text before sharing it. Civic Help Setu has not contacted or submitted anything to an authority.')}</p>
              <button type="button" onClick={handleDownload}><FileText size={16} aria-hidden="true" /> {copy('downloadButton', 'Download text summary')}</button>
            </div>
          )}
          <p className="crematorium-environmental-hub__feedback" aria-live="polite">{feedback}</p>
        </section>

        <section className="crematorium-environmental-hub__section crematorium-environmental-hub__correction" aria-labelledby="correction-heading">
          <h2 id="correction-heading">{copy('correctionHeading', 'Source corrections and human review')}</h2>
          <p>{copy('correctionCopy', 'Facility-directory corrections remain unverified until a maintainer checks them against a dated official publication. Use the existing facility directory correction workflow; this hub does not publish reports automatically.')}</p>
          <a href="/crematorium-directory">{copy('correctionLink', 'Open the existing facility directory correction workflow')}</a>
        </section>
      </div>
    </main>
  );
}
