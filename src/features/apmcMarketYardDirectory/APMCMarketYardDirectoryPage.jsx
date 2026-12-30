import { useMemo, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Search, Printer, Filter, ArrowUpDown, CheckCircle, Clock, AlertCircle, Info } from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader';
import { useLanguage } from '../../context/LanguageContext';
import {
  MARKET_AUCTION_SOURCES,
  MARKET_STATES_UTS,
  MARKET_TOPICS,
  AUTHORITY_LEVELS,
  FEE_HEADS,
  TRADER_LICENCE_CATEGORIES,
  VERIFICATION_MARK_STATUSES,
  SOURCE_REVIEW_STATES,
  assessApmcSourceFreshness,
  searchApmcRecords,
  getApmcJurisdictionStatus,
  validateApmcObservation,
  buildApmcPreparationSummary,
  exportTransactionChecklist,
} from '../../services/apmcMarketYardService.js';
import { containsSensitivePII, redactSensitiveText } from '../../services/civicService3601Module.js';
import './APMCMarketYardDirectoryPage.css';

const CHECKLIST_ITEMS = Object.freeze([
  { id: 'fee-market', label: 'Market Fee (Regular)' },
  { id: 'fee-weighbridge', label: 'Weighbridge Calibration / Stamping Fee' },
  { id: 'fee-licence-renewal', label: 'Trader Licence Renewal Fee' },
  { id: 'fee-category-change', label: 'Category / Scope Change Fee' },
  { id: 'fee-late-penalty', label: 'Late Renewal Penalty / Surcharge' },
  { id: 'fee-arrears', label: 'Prior-Period Arrears' },
  { id: 'fee-sample-refund', label: 'Sample Refund Deposit' },
  { id: 'fee-inspection', label: 'Inspection Fee' },
  { id: 'commodity-rules', label: 'Commodity-Specific Rules' },
  { id: 'grievance-channels', label: 'Grievance Channels' },
  { id: 'fee-versioning', label: 'Fee Source Versioning' },
]);

const TOPIC_LABELS = Object.freeze({
  'fee-heads': 'Fee Heads & Rates',
  'trader-licence': 'Trader Licensing',
  'weighbridge-calibration': 'Weighbridge Calibration',
  'late-renewal': 'Late Renewal',
  'category-change': 'Category Change',
  'arrears': 'Prior-Period Arrears',
  'user-reported-charge': 'User-Reported Charge',
  'commodity-rules': 'Commodity-Specific Rules',
  'grievance-channels': 'Grievance Channels',
  'fee-versioning': 'Fee Source Versioning',
});

const INITIAL_DRAFT = Object.freeze({
  jurisdiction: '',
  topic: 'fee-heads',
  observedAt: '',
  notes: '',
  checklist: [],
});

export default function APMCMarketYardDirectoryPage() {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState('fee-heads');
  const [status, setStatus] = useState('all');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [draft, setDraft] = useState(INITIAL_DRAFT);
  const [errors, setErrors] = useState([]);
  const [summaryText, setSummaryText] = useState('');
  const [feedback, setFeedback] = useState('');
  const [checkedItems, setCheckedItems] = useState({});
  const copy = (key, fallback) => t(`apmcMarketYardDirectory.${key}`, fallback);

  // Search and filter records based on current filters
  const { results, orderingExplanation } = useMemo(
    () => searchApmcRecords({ query, topic, status, jurisdiction: jurisdictionFilter }),
    [query, topic, status, jurisdictionFilter]
  );

  // Jurisdiction freshness/status for the selected jurisdiction
  const jurisdictionStatus = useMemo(
    () => getApmcJurisdictionStatus(draft.jurisdiction),
    [draft.jurisdiction]
  );

  // Validate the observation draft when notes change
  const validation = useMemo(() => validateApmcObservationWithCommodity(draft), [draft]);
  const sensitiveContentDetected = validation.sensitiveContentDetected || containsSensitivePII(summaryText);

  const updateDraft = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setSummaryText('');
    setFeedback('');
  };

  const toggleChecklist = (id) => {
    setCheckedItems((current) => ({ ...current, [id]: !current[id] }));
    setSummaryText('');
  };

  const handlePrepare = (event) => {
    event.preventDefault();
    const result = buildApmcPreparationSummary({
      ...draft,
      checklist: CHECKLIST_ITEMS.map((item) => ({ ...item, checked: Boolean(checkedItems[item.id]) })),
    });
    setErrors(result.errors);
    setSummaryText(result.ok ? result.text : '');
    setFeedback(result.ok ? copy('summaryReady', 'Draft ready for your review. Nothing was sent.') : '');
  };

  const handleDownload = () => {
    if (!summaryText) return;
    const blob = new Blob([redactSensitiveText(summaryText)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'apmc-market-yard-preparation.txt';
    anchor.click();
    URL.revokeObjectURL(url);
    setFeedback(copy('downloaded', 'A redacted preparation summary was downloaded.'));
  };

  const resetFilters = () => {
    setQuery('');
    setTopic('fee-heads');
    setStatus('all');
    setJurisdictionFilter('all');
  };

  const linkedSource = (sourceId) => MARKET_AUCTION_SOURCES.find((source) => source.id === sourceId);

  return (
    <main className="apmc-market-yard-directory" aria-label={copy('title', 'APMC Market-Yard Fee, Weighbridge and Trader-Licence Directory')}>
      <div className="apmc-market-yard-directory__container">
        <StandardPageHeader
          eyebrow={copy('eyebrow', 'APMC market-yard directory')}
          eyebrowIcon={<Info size={15} aria-hidden="true" />}
          title={copy('title', 'APMC Market-Yard Fee, Weighbridge and Trader-Licence Information Directory')}
          subtitle={copy('subtitle', 'Find official market fee schedules, trader licence guidelines, weighbridge verification rules, and prepare a neutral record when a published procedure or charge needs clarification.')}
          badgeText={copy('badge', 'Official sources · State rules kept distinct')}
          badgeType="accent"
        />

        <div className="apmc-market-yard-directory__notice" role="note">
          <AlertCircle size={20} aria-hidden="true" />
          <p>{copy('scopeNotice', 'Fee schedules, licence requirements, and charges can vary by state and market yard. This hub does not decide whether a trader is licensed, a charge is lawful, or a fee is correctly applied. It presents published data only and explicitly separates official tariff data from user-reported charges.')}</p>
        </div>

        <section className="apmc-market-yard-directory__section" aria-labelledby="market-data-heading">
          <h2 id="market-data-heading">{copy('portalsHeading', 'Official market data and platform references')}</h2>
          <p>{copy('portalsIntro', 'Live arrival and price data is opened at the issuing portal. The hub does not cache market figures or present a portal price as a guaranteed sale price.')}</p>
          <div className="apmc-market-yard-directory__portal-grid">
            <article>
              <h3>e-NAM</h3>
              <p>{copy('enamScope', 'Platform guidance is distinct from the state trader licence, local auction procedure, and market-yard fee schedule.')}</p>
              <a href="https://enam.gov.in/stakeholders-Involved/traders" target="_blank" rel="noreferrer noopener">{copy('openEnamTrader', 'Open official e-NAM trader information')} <ExternalLink size={14} aria-hidden="true" /></a>
              <small>{copy('portalChecked', 'Source last verified')}: {MARKET_AUCTION_SOURCES.find((source) => source.id === 'enam-trader-information')?.lastVerifiedAt}</small>
            </article>
            <article>
              <h3>AGMARKNET</h3>
              <p>{copy('agmarknetScope', 'Open the official market data portal for market/date/commodity arrivals and prices. Check the selected market and reporting date on the portal.')}</p>
              <a href="https://agmarknet.gov.in/" target="_blank" rel="noreferrer noopener">{copy('openAgmarknet', 'Open AGMARKNET')} <ExternalLink size={14} aria-hidden="true" /></a>
              <small>{copy('portalChecked', 'Source last verified')}: {MARKET_AUCTION_SOURCES.find((source) => source.id === 'agmarknet-market-data')?.lastVerifiedAt}</small>
            </article>
          </div>
        </section>

        <section className="apmc-market-yard-directory__section" aria-labelledby="market-sources-heading">
          <div className="apmc-market-yard-directory__section-head">
            <div>
              <h2 id="market-sources-heading">{copy('recordsHeading', 'Published information and source register')}</h2>
              <p>{copy('recordsIntro', 'Filter verified statements by topic, record status, and jurisdiction. Results sort by title and stable ID.')}</p>
            </div>
            <label className="apmc-market-yard-directory__search">
              <span>{copy('searchLabel', 'Search records and sources')}</span>
              <span><Search size={16} aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></span>
            </label>
          </div>
          <div className="apmc-market-yard-directory__filters">
            <label>
              <span>{copy('topicFilter', 'Topic')}</span>
              <select value={topic} onChange={(event) => setTopic(event.target.value)}>
                <option value="all">{copy('allTopics', 'All topics')}</option>
                {Object.keys(TOPIC_LABELS).map((key) => (
                  <option key={key} value={key}>
                    {t(TOPIC_LABELS[key], TOPIC_LABELS[key])}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>{copy('statusFilter', 'Record status')}</span>
              <select value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="all">{copy('allStatuses', 'All statuses')}</option>
                <option value="official">{copy('officialPublished', 'Official published tariff')}</option>
                <option value="unverified">{copy('unverifiedSubmission', 'Unverified submission')}</option>
                <option value="stale">{copy('stale', 'Stale (exceeds review interval)')}</option>
              </select>
            </label>
            <label>
              <span>{copy('jurisdictionFilter', 'Jurisdiction')}</span>
              <select value={jurisdictionFilter} onChange={(event) => setJurisdictionFilter(event.target.value)}>
                <option value="all">{copy('allJurisdictions', 'All jurisdictions')}</option>
                {MARKET_STATES_UTS.map((stateName) => (
                  <option key={stateName} value={stateName}>{stateName}</option>
                ))}
              </select>
            </label>
            <button className="secondary" type="button" onClick={resetFilters}><ArrowUpDown size={15} aria-hidden="true" /> {copy('resetFilters', 'Reset filters')}</button>
          </div>

          {results.length ? (
            <div className="apmc-market-yard-directory__record-grid">
              {results.map((record) => {
                const freshness = assessApmcSourceFreshness(record);
                const topicEntry = Object.keys(TOPIC_LABELS).find((k) => TOPIC_LABELS[k] === record.topic) || record.topic;
                const statusLabel = {
                  official: copy('officialPublished', 'Official published tariff'),
                  unverified: copy('unverifiedSubmission', 'Unverified submission'),
                  stale: copy('stale', 'Stale (exceeds review interval)'),
                }[record.status] || record.status;
                return (
                  <article key={record.id} className="apmc-market-yard-directory__record">
                    <div className="apmc-market-yard-directory__record-tags">
                      <span className={`apmc-market-yard-directory__status is-${record.status}`}>`{statusLabel}</span>
                      <span>{topicEntry ? t(TOPIC_LABELS[topic], TOPIC_LABELS[topic]) : record.topic}</span>
                      {freshness.needsReview && <span className="apmc-market-yard-directory__status is-review">{copy(`freshness.${freshness.state}`, freshness.state)}</span>}
                    </div>
                    <h3>{record.title}</h3>
                    <p>{record.plainLanguage || record.summary || ''}</p>
                    <dl>
                      <div><dt>{copy('jurisdictionLabel', 'Jurisdiction')}</dt><dd>{record.jurisdiction}</dd></div>
                      <div><dt>{copy('authorityLevelLabel', 'Authority scope')}</dt><dd>{record.authorityLevel}</dd></div>
                      <div><dt>{copy('recordVersion', 'Record version')}</dt><dd>v{record.version}</dd></div>
                      {record.sourceId && <>
                        <div><dt>{copy('publicationDate', 'Publication date')}</dt><dd>{record.publicationDate || copy('notStated', 'Not stated by source')}</dd></div>
                        <div><dt>{copy('effectiveDate', 'Effective date')}</dt><dd>{record.effectiveDate || copy('notStated', 'Not stated by source')}</dd></div>
                        <div><dt>{copy('lastVerified', 'Last verified')}</dt><dd>{String(record.lastCheckedAt).slice(0, 10)}</dd></div>
                      </>}
                    </dl>
                    {record.sourceId && <p className="apmc-market-yard-directory__scope-note">{record.scopeNote}</p>}
                    {record.sourceId && <a href={record.canonicalUrl} target="_blank" rel="noreferrer noopener">{copy('sourceTitle', 'View source')}<ExternalLink size={14} aria-hidden="true" /></a>}
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="apmc-market-yard-directory__empty" role="status">{copy('emptyRecords', 'No verified records match these filters. Reset filters or check the official source directly; missing records do not mean a rule or notice does not exist.')}</p>
          )}
          <div className="apmc-market-yard-directory__coverage-note" role="status">
            <strong>{copy('stateCoverageTitle', 'State and local coverage')}</strong>
            <p>{copy('stateCoverageBody', 'This build has no verified state/local auction notices, fee schedules, or trader registers. It will not fill those gaps with national assumptions.')}</p>
            {draft.jurisdiction && <p>{jurisdictionStatus.explanation}</p>}
          </div>
        </section>

        <section className="apmc-market-yard-directory__section" aria-labelledby="market-preparation-heading">
          <h2 id="market-preparation-heading">{copy('prepareHeading', 'Prepare a procedural clarification record')}</h2>
          <p>{copy('prepareIntro', 'The worksheet is kept in this page session only. It does not upload files, save a profile, submit a complaint, or contact a market authority.')}</p>
          <form onSubmit={handlePrepare} noValidate>
            <div className="apmc-market-yard-directory__form-grid">
              <label>
                <span>{copy('stateLabel', 'State or Union Territory')} *</span>
                <select value={draft.jurisdiction} onChange={(event) => updateDraft('jurisdiction', event.target.value)} required>
                  <option value="">{copy('chooseState', 'Choose a jurisdiction')}</option>
                  {MARKET_STATES_UTS.map((stateName) => (
                    <option key={stateName} value={stateName}>{stateName}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>{copy('topicLabel', 'Topic')} *</span>
                <select value={draft.topic} onChange={(event) => updateDraft('topic', event.target.value)} required>
                  {Object.keys(TOPIC_LABELS).map((key) => (
                    <option key={key} value={key}>
                      {t(TOPIC_LABELS[key], TOPIC_LABELS[key])}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>{copy('observedDate', 'Notice or observation date (optional)')}</span>
                <input type="date" value={draft.observedAt} onChange={(event) => updateDraft('observedAt', event.target.value)} />
              </label>
              <label className="apmc-market-yard-directory__wide">
                <span>{copy('notesLabel', 'Short factual notes (optional)')}</span>
                <textarea maxLength={1000} rows={4} value={draft.notes} onChange={(event) => updateDraft('notes', event.target.value)} />
                <small>{copy('notesHint', 'Describe the published record or procedure you want clarified. Do not name a trader or allege wrongdoing.')}</small>
              </label>
            </div>

            <fieldset className="apmc-market-yard-directory__checklist">
              <legend>{copy('checklistHeading', 'Preparation checklist — references only')}</legend>
              {CHECKLIST_ITEMS.map((item) => (
                <label key={item.id}><input type="checkbox" checked={Boolean(checkedItems[item.id])} onChange={() => toggleChecklist(item.id)} /><span>{item.label}</span></label>
              ))}
            </fieldset>

            <div className="apmc-market-yard-directory__privacy" role="note">
              <strong>{copy('privacyHeading', 'Privacy reminder')}</strong>
              <p>{copy('privacyBody', 'Do not enter Aadhaar/PAN, bank details, phone/email, OTPs, passwords, trader licence numbers, private addresses, or personal names. This page does not need credentials or identity documents.')}</p>
              {sensitiveContentDetected && <p role="status">{copy('sensitiveWarning', 'Sensitive-looking details were detected. Remove them before preparing or sharing a summary.')}</p>}
            </div>

            {errors.length > 0 && <div className="apmc-market-yard-directory__errors" role="alert"><strong>{copy('validationHeading', 'Please review:')}</strong><ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul></div>}
            <div className="apmc-market-yard-directory__actions">
              <button type="submit"><Info size={15} aria-hidden="true" /> {copy('buildSummary', 'Build and review summary')}</button>
              <button className="secondary" type="button" onClick={() => window.print()}><Printer size={15} aria-hidden="true" /> {copy('printPage', 'Print page')}</button>
            </div>
          </form>
          {summaryText && (
            <div className="apmc-market-yard-directory__summary" aria-labelledby="market-summary-heading">
              <h3 id="market-summary-heading">{copy('summaryHeading', 'Editable preparation summary')}</h3>
              <label><span>{copy('summaryEditorLabel', 'Review and edit before printing or downloading')}</span><textarea rows={18} value={summaryText} onChange={(event) => setSummaryText(event.target.value)} /></label>
              <p>{copy('summaryDisclaimer', 'The draft remains under your control and has not been submitted to an authority. Dated source citations are included.')}</p>
              <button type="button" onClick={handleDownload}><Info size={15} aria-hidden="true" /> {copy('downloadSummary', 'Download text summary')}</button>
            </div>
          )}
          <p className="apmc-market-yard-directory__feedback" aria-live="polite">{feedback}</p>
        </section>

        <section className="apmc-market-yard-directory__section" aria-labelledby="market-routing-heading">
          <h2 id="market-routing-heading">{copy('routingHeading', 'Where to verify and report a procedural question')}</h2>
          <ol>
            <li>{copy('routingLocal', 'For a local market-yard, fee, or licence question, use the current notice or contact details published by the relevant state Marketing Department or APMC. The hub does not select a competent local office.')}</li>
            <li>{copy('routingEnam', 'For an e-NAM platform or trader-account process, use the official e-NAM trader information and help links. Account credentials stay on e-NAM, never in this hub.')}</li>
            <li>{copy('routingData', 'For arrivals and price publications, check the exact market, commodity, unit, and reporting date shown by AGMARKNET.')}</li>
          </ol>
          <p className="apmc-market-yard-directory__routing-caveat">{copy('noFiling', 'External actions remain user-controlled. Civic Help Setu does not file reports or decide whether a procedure was irregular.')}</p>
          <p><a href="https://enam.gov.in/stakeholders-Involved/traders" target="_blank" rel="noreferrer noopener">{copy('officialNextStep', 'Open the official e-NAM trader information page')} <ExternalLink size={14} aria-hidden="true" /></a></p>
        </section>

        <section className="apmc-market-yard-directory__section" aria-labelledby="market-review-heading">
          <h2 id="market-review-heading">{copy('reviewHeading', 'Human review and corrections')}</h2>
          <p>{copy('reviewBody', 'Official source records are versioned and changed only after maintainer review against a dated primary source. Public observations are not imported into these records. To suggest a correction, keep the source URL, issuing authority, publication/effective date, and exact changed field; do not include trader/customer personal data.')}</p>
          <p>{copy('reviewLimits', 'This version provides a user-controlled preparation summary and links to official channels; it has no public reporting backend or automatic source ingestion. No submission or approval is implied.')}</p>
        </section>
      </div>
    </main>
  );
}