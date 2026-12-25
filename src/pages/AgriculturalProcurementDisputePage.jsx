import { useMemo, useState } from 'react';
import { ExternalLink, FileText, Plus, Printer, RotateCcw, Search, ShieldAlert, Wheat, X } from 'lucide-react';
import StandardPageHeader from '../components/common/StandardPageHeader';
import { useLanguage } from '../context/LanguageContext';
import {
  AGRI_PROCUREMENT_SOURCES,
  AGRI_STATES_UTS,
  PROCUREMENT_CHANNELS,
  PROCUREMENT_DISPUTE_TYPES,
  PROCUREMENT_EVIDENCE,
  PROCUREMENT_EVENT_TYPES,
  PROCUREMENT_WORKFLOW_STATES,
} from '../data/agriculturalProcurementDisputeData.js';
import {
  assessProcurementSourceFreshness,
  buildProcurementDisputeSummary,
  routeProcurementDispute,
  searchProcurementSources,
  transitionProcurementWorkflow,
  validateProcurementDraft,
} from '../services/agriculturalProcurementDisputeService.js';
import { containsSensitivePII, redactSensitiveText } from '../services/civicService3601Module.js';
import './AgriculturalProcurementDisputePage.css';

const INITIAL_DRAFT = {
  state: '', districtOrMarket: '', channel: 'unknown', type: 'weighment', observedAt: '', notes: '',
  evidenceIds: [], events: [], workflowState: 'draft', fciCmrRiceMiller: false,
  recordDetails: {
    quantityOnRecord: '', quantityObserved: '', qualityReason: '', deductionLabel: '',
    amountShown: '', amountReceived: '', expectedPaymentDate: '', paymentDate: '',
  },
};

export default function AgriculturalProcurementDisputePage() {
  const { t } = useLanguage();
  const [draft, setDraft] = useState(INITIAL_DRAFT);
  const [query, setQuery] = useState('');
  const [sourceChannel, setSourceChannel] = useState('all');
  const [errors, setErrors] = useState([]);
  const [eventError, setEventError] = useState('');
  const [eventDraft, setEventDraft] = useState({ date: '', type: PROCUREMENT_EVENT_TYPES[0], note: '' });
  const [summary, setSummary] = useState('');
  const [notice, setNotice] = useState('');
  const [checkedEvidence, setCheckedEvidence] = useState({});
  const [eventSequence, setEventSequence] = useState(0);
  const copy = (key, fallback) => t(`agriProcurement.${key}`, fallback);

  const route = routeProcurementDispute({ channel: draft.channel, state: draft.state, fciCmrRiceMiller: draft.fciCmrRiceMiller });
  const sources = useMemo(() => searchProcurementSources({ query, channel: sourceChannel }), [query, sourceChannel]);
  const sensitiveContentDetected = validateProcurementDraft(draft).sensitiveContentDetected || containsSensitivePII(summary);
  const changeDraft = (key, value) => {
    setDraft((current) => ({ ...current, [key]: value, ...(current.workflowState !== 'draft' ? { workflowState: transitionProcurementWorkflow(current.workflowState, 'edit').state } : {}) }));
    setSummary('');
    setNotice('');
  };
  const changeRecordDetail = (key, value) => {
    setDraft((current) => ({ ...current, recordDetails: { ...current.recordDetails, [key]: value }, ...(current.workflowState !== 'draft' ? { workflowState: transitionProcurementWorkflow(current.workflowState, 'edit').state } : {}) }));
    setSummary('');
    setNotice('');
  };
  const clearWorksheet = () => {
    setDraft(INITIAL_DRAFT);
    setCheckedEvidence({});
    setEventDraft({ date: '', type: PROCUREMENT_EVENT_TYPES[0], note: '' });
    setEventSequence(0);
    setErrors([]);
    setEventError('');
    setSummary('');
    setNotice(copy('cleared', 'The current in-page worksheet was cleared.'));
  };
  const toggleEvidence = (id) => {
    setCheckedEvidence((current) => ({ ...current, [id]: !current[id] }));
    setDraft((current) => ({ ...current, evidenceIds: current.evidenceIds.includes(id) ? current.evidenceIds.filter((entry) => entry !== id) : [...current.evidenceIds, id] }));
    setSummary('');
  };
  const addEvent = () => {
    if (!eventDraft.date || !eventDraft.type) {
      setEventError(copy('eventRequired', 'Choose an event date and type before adding it.'));
      return;
    }
    if (eventDraft.note.length > 1000) {
      setEventError(copy('eventTooLong', 'Timeline notes must be 1,000 characters or fewer.'));
      return;
    }
    if (containsSensitivePII(eventDraft.note) || /\b(?:otp|password|passcode|pin|cvv|ifsc|upi)\b/i.test(eventDraft.note)) {
      setEventError(copy('removeSensitive', 'Remove personal identifiers, account details, contact details, and credentials.'));
      return;
    }
    const nextSequence = eventSequence + 1;
    setEventSequence(nextSequence);
    setDraft((current) => ({ ...current, events: [...current.events, { ...eventDraft, id: `event-${nextSequence}` }] }));
    setEventDraft({ date: '', type: PROCUREMENT_EVENT_TYPES[0], note: '' });
    setEventError('');
    setSummary('');
  };
  const removeEvent = (id) => {
    setDraft((current) => ({ ...current, events: current.events.filter((event) => event.id !== id) }));
    setSummary('');
  };
  const prepareSummary = (event) => {
    event.preventDefault();
    const result = buildProcurementDisputeSummary({ ...draft, workflowState: 'prepared' });
    setErrors(result.errors);
    setSummary(result.ok ? result.text : '');
    setNotice(result.ok ? copy('summaryReady', 'Summary prepared for your review. Nothing was sent.') : '');
    if (result.ok) setDraft((current) => ({ ...current, workflowState: 'prepared' }));
  };
  const updateWorkflow = (action) => {
    const result = transitionProcurementWorkflow(draft.workflowState, action);
    if (!result.ok) return;
    setDraft((current) => ({ ...current, workflowState: result.state }));
    setSummary('');
    setNotice(copy(`workflow.${result.state}`, PROCUREMENT_WORKFLOW_STATES[result.state]));
  };
  const downloadSummary = () => {
    if (!summary) return;
    const blob = new Blob([redactSensitiveText(summary)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'agricultural-procurement-dispute-preparation.txt';
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice(copy('downloaded', 'A text summary was downloaded. Review it before sharing.'));
  };
  const resetSources = () => { setQuery(''); setSourceChannel('all'); };
  const linkedSources = route.sourceIds.map((id) => AGRI_PROCUREMENT_SOURCES.find((source) => source.id === id)).filter(Boolean);

  return (
    <main className="agri-procurement" aria-label={copy('title', 'Agricultural Procurement Dispute Builder')}>
      <div className="agri-procurement__container">
        <StandardPageHeader
          eyebrow={copy('eyebrow', 'Agricultural procurement preparation')}
          eyebrowIcon={<Wheat size={16} aria-hidden="true" />}
          title={copy('title', 'Agricultural Procurement Weighment, Quality Deduction and Payment Dispute Builder')}
          subtitle={copy('subtitle', 'Organise records and a dated chronology, then prepare neutral questions and source-linked next steps for your own review.')}
          badgeText={copy('badge', 'Private session · No filing or eligibility decision')}
          badgeType="accent"
        />

        <div className="agri-procurement__notice" role="note">
          <ShieldAlert size={21} aria-hidden="true" />
          <p>{copy('scopeNotice', 'Market rules, public procurement procedures, private terms, deductions, and payment schedules differ by transaction and jurisdiction. This workspace does not decide whether a deduction is allowed, a payment is due, or a dispute will succeed.')}</p>
        </div>

        <section className="agri-procurement__section" aria-labelledby="agri-sources-title">
          <h2 id="agri-sources-title">{copy('sourcesHeading', 'Official source and route directory')}</h2>
          <p>{copy('sourcesIntro', 'Sources are shown with their authority, jurisdiction, dates, and limits. No state or local route is inferred where a current primary source is not included.')}</p>
          <div className="agri-procurement__source-toolbar">
            <label>
              <span>{copy('searchSources', 'Search sources')}</span>
              <span className="agri-procurement__searchbox"><Search size={16} aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></span>
            </label>
            <label>
              <span>{copy('channelFilter', 'Transaction context')}</span>
              <select value={sourceChannel} onChange={(event) => setSourceChannel(event.target.value)}>
                <option value="all">{copy('allContexts', 'All contexts')}</option>
                {PROCUREMENT_CHANNELS.map((item) => <option key={item.id} value={item.id}>{t(item.labelKey, item.id)}</option>)}
              </select>
            </label>
            <button className="secondary" type="button" onClick={resetSources}><RotateCcw size={15} aria-hidden="true" /> {copy('reset', 'Reset filters')}</button>
          </div>
          {sources.length ? (
            <div className="agri-procurement__source-grid">
              {sources.map((source) => {
                const freshness = assessProcurementSourceFreshness(source);
                return (
                  <article className="agri-procurement__source-card" key={source.id}>
                    <div className="agri-procurement__tags"><span>{source.ruleType}</span><span>{source.status}</span>{freshness.needsReview && <span className="agri-procurement__warning-tag">{copy(`freshness.${freshness.state}`, freshness.state)}</span>}</div>
                    <h3>{source.title}</h3>
                    <p>{source.summary}</p>
                    <dl>
                      <div><dt>{copy('authority', 'Issuing authority')}</dt><dd>{source.issuingAuthority}</dd></div>
                      <div><dt>{copy('jurisdiction', 'Jurisdiction')}</dt><dd>{source.jurisdiction}</dd></div>
                      <div><dt>{copy('publicationDate', 'Publication date')}</dt><dd>{source.publicationDate || copy('notStated', 'Not stated by source')}</dd></div>
                      <div><dt>{copy('effectiveDate', 'Effective date')}</dt><dd>{source.effectiveDate || copy('notStated', 'Not stated by source')}</dd></div>
                      <div><dt>{copy('lastVerified', 'Last verified')}</dt><dd>{source.lastVerifiedAt}</dd></div>
                    </dl>
                    <p className="agri-procurement__scope-note">{source.scopeNote}</p>
                    <a href={source.canonicalUrl} target="_blank" rel="noreferrer noopener">{copy('openSource', 'Open original source')} <ExternalLink size={14} aria-hidden="true" /></a>
                  </article>
                );
              })}
            </div>
          ) : <p className="agri-procurement__empty" role="status">{copy('emptySources', 'No source matches these filters. Reset filters or use the official authority route shown in its current notice.')}</p>}
          <p className="agri-procurement__uncertainty" role="status">{copy('sourceFreshnessNote', 'The source review date is a maintenance check, not proof that a rule is active. Missing publication/effective dates remain unstated.')}</p>
        </section>

        <section className="agri-procurement__section" aria-labelledby="agri-workspace-title">
          <h2 id="agri-workspace-title">{copy('workspaceHeading', 'Build a private procurement record')}</h2>
          <p>{copy('workspaceIntro', 'The worksheet exists in this page session only. Do not enter account credentials, full identity numbers, private addresses, or personal names. No files are uploaded or saved.')}</p>
          <form onSubmit={prepareSummary} noValidate>
            <div className="agri-procurement__form-grid">
              <label>
                <span>{copy('stateLabel', 'State or Union Territory')} *</span>
                <select value={draft.state} onChange={(event) => changeDraft('state', event.target.value)} required>
                  <option value="">{copy('chooseState', 'Choose jurisdiction')}</option>
                  {AGRI_STATES_UTS.map((state) => <option key={state} value={state}>{state}</option>)}
                </select>
              </label>
              <label>
                <span>{copy('channelLabel', 'Transaction channel')} *</span>
                <select value={draft.channel} onChange={(event) => changeDraft('channel', event.target.value)} required>
                  {PROCUREMENT_CHANNELS.map((item) => <option key={item.id} value={item.id}>{t(item.labelKey, item.id)}</option>)}
                </select>
              </label>
              <label>
                <span>{copy('typeLabel', 'Dispute topic')} *</span>
                <select value={draft.type} onChange={(event) => changeDraft('type', event.target.value)} required>
                  {PROCUREMENT_DISPUTE_TYPES.map((item) => <option key={item.id} value={item.id}>{t(item.labelKey, item.id)}</option>)}
                </select>
              </label>
              <label>
                <span>{copy('observedDate', 'Date shown on your record (optional)')}</span>
                <input type="date" value={draft.observedAt} onChange={(event) => changeDraft('observedAt', event.target.value)} />
              </label>
              <label className="agri-procurement__wide">
                <span>{copy('districtOrMarket', 'District, market, or agency label (optional)')}</span>
                <input maxLength={160} value={draft.districtOrMarket} onChange={(event) => changeDraft('districtOrMarket', event.target.value)} />
                <small>{copy('districtHint', 'Do not enter a private address, account ID, or individual person’s name.')}</small>
              </label>
            </div>

            {draft.channel === 'public-procurement' && (
              <label className="agri-procurement__specific-route"><input type="checkbox" checked={draft.fciCmrRiceMiller} onChange={(event) => changeDraft('fciCmrRiceMiller', event.target.checked)} />
                <span>{copy('fciCmrScope', 'Show the FCI notice only if this concerns a rice miller delivering custom-milled rice (CMR) to FCI. It is not a general farmer/MSP grievance route.')}</span>
              </label>
            )}

            <div className="agri-procurement__route-note" role="status">
              <strong>{copy('routeGuidanceHeading', 'Possible route and limits')}</strong>
              <p>{route.explanation}</p>
              <ul>{route.guidance.map((item) => <li key={item}>{item}</li>)}</ul>
              {linkedSources.length > 0 && <div className="agri-procurement__route-links">{linkedSources.map((source) => <a key={source.id} href={source.canonicalUrl} target="_blank" rel="noreferrer noopener">{source.title} <ExternalLink size={13} aria-hidden="true" /></a>)}</div>}
              <p>{copy('routeNoGuarantee', 'A route suggestion is informational and does not confirm jurisdiction, acceptance, filing, or outcome.')}</p>
            </div>

            <fieldset className="agri-procurement__record-fields">
              <legend>{copy('recordDetailsHeading', 'Details copied from records (optional; user-entered)')}</legend>
              <label><span>{copy('quantityOnRecord', 'Quantity shown on record')}</span><input type="number" min="0" step="any" value={draft.recordDetails.quantityOnRecord} onChange={(event) => changeRecordDetail('quantityOnRecord', event.target.value)} /></label>
              <label><span>{copy('quantityObserved', 'Quantity you recorded or observed')}</span><input type="number" min="0" step="any" value={draft.recordDetails.quantityObserved} onChange={(event) => changeRecordDetail('quantityObserved', event.target.value)} /></label>
              <label><span>{copy('qualityReason', 'Quality or grading explanation shown')}</span><input maxLength={500} value={draft.recordDetails.qualityReason} onChange={(event) => changeRecordDetail('qualityReason', event.target.value)} /></label>
              <label><span>{copy('deductionLabel', 'Deduction label shown')}</span><input maxLength={500} value={draft.recordDetails.deductionLabel} onChange={(event) => changeRecordDetail('deductionLabel', event.target.value)} /></label>
              <label><span>{copy('amountShown', 'Amount shown on record')}</span><input type="number" min="0" step="any" value={draft.recordDetails.amountShown} onChange={(event) => changeRecordDetail('amountShown', event.target.value)} /></label>
              <label><span>{copy('amountReceived', 'Amount received as shown by your own record')}</span><input type="number" min="0" step="any" value={draft.recordDetails.amountReceived} onChange={(event) => changeRecordDetail('amountReceived', event.target.value)} /></label>
              <label><span>{copy('expectedDate', 'Expected payment date stated in a record (optional)')}</span><input type="date" value={draft.recordDetails.expectedPaymentDate} onChange={(event) => changeRecordDetail('expectedPaymentDate', event.target.value)} /></label>
              <label><span>{copy('paymentDate', 'Payment date shown on a record (optional)')}</span><input type="date" value={draft.recordDetails.paymentDate} onChange={(event) => changeRecordDetail('paymentDate', event.target.value)} /></label>
            </fieldset>

            <label className="agri-procurement__notes-label">
              <span>{copy('notesLabel', 'Short factual notes (optional)')}</span>
              <textarea maxLength={1500} rows={4} value={draft.notes} onChange={(event) => changeDraft('notes', event.target.value)} />
              <small>{copy('notesHint', 'Describe only what the record says or what you observed. Do not allege wrongdoing or enter personal details.')}</small>
            </label>

            <fieldset className="agri-procurement__evidence">
              <legend>{copy('evidenceHeading', 'Evidence inventory — checklist only; no upload')}</legend>
              {PROCUREMENT_EVIDENCE.map((item) => <label key={item.id}><input type="checkbox" checked={Boolean(checkedEvidence[item.id])} onChange={() => toggleEvidence(item.id)} /><span>{t(`agriProcurement.evidence.${item.id}`, item.label)}</span></label>)}
            </fieldset>

            <section className="agri-procurement__timeline" aria-labelledby="agri-timeline-title">
              <h3 id="agri-timeline-title">{copy('timelineHeading', 'User-entered timeline')}</h3>
              <p>{copy('timelineIntro', 'Dates and descriptions are your notes, not an official status or statutory deadline.')}</p>
              <div className="agri-procurement__form-grid">
                <label><span>{copy('eventDate', 'Event date')} *</span><input type="date" value={eventDraft.date} onChange={(event) => setEventDraft((current) => ({ ...current, date: event.target.value }))} /></label>
                <label><span>{copy('eventType', 'Event type')} *</span><select value={eventDraft.type} onChange={(event) => setEventDraft((current) => ({ ...current, type: event.target.value }))}>{PROCUREMENT_EVENT_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}</select></label>
                <label className="agri-procurement__wide"><span>{copy('eventNotes', 'Factual event note (optional)')}</span><textarea rows={2} maxLength={1000} value={eventDraft.note} onChange={(event) => setEventDraft((current) => ({ ...current, note: event.target.value }))} /></label>
              </div>
              <button className="secondary" type="button" onClick={addEvent}><Plus size={15} aria-hidden="true" /> {copy('addEvent', 'Add timeline event')}</button>
              {eventError && <p className="agri-procurement__error" role="alert">{eventError}</p>}
              {draft.events.length ? <ol className="agri-procurement__event-list">{[...draft.events].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)).map((event) => <li key={event.id}><strong>{event.date} · {event.type}</strong>{event.note && <p>{event.note}</p>}<button className="icon-button" type="button" aria-label={`${copy('removeEvent', 'Remove event')} ${event.date}`} onClick={() => removeEvent(event.id)}><X size={14} aria-hidden="true" /></button></li>)}</ol> : <p className="agri-procurement__empty">{copy('emptyTimeline', 'No user-entered events yet.')}</p>}
            </section>

            <div className="agri-procurement__privacy" role="note">
              <strong>{copy('privacyHeading', 'Privacy reminder')}</strong>
              <p>{copy('privacyBody', 'This page does not need Aadhaar/PAN, bank credentials, OTPs, account numbers, private addresses, trader identity, or uploaded documents. Notes remain in page memory only. Pattern masking on download is limited; read the complete file before sharing.')}</p>
              {sensitiveContentDetected && <p role="status">{copy('sensitiveDetected', 'Sensitive-looking details were found. Remove them before preparing a summary.')}</p>}
            </div>
            {errors.length > 0 && <div className="agri-procurement__error" role="alert"><strong>{copy('validationHeading', 'Please review these fields:')}</strong><ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul></div>}
            <div className="agri-procurement__actions">
              <button type="submit"><FileText size={15} aria-hidden="true" /> {copy('prepareSummary', 'Prepare and review summary')}</button>
              <button className="secondary" type="button" onClick={() => window.print()}><Printer size={15} aria-hidden="true" /> {copy('print', 'Print page')}</button>
              {draft.workflowState === 'prepared' && <button className="secondary" type="button" onClick={() => updateWorkflow('markContacted')}>{copy('markContacted', 'Mark that I contacted an authority')}</button>}
              {draft.workflowState === 'user-marked-contacted' && <button className="secondary" type="button" onClick={() => updateWorkflow('logResponse')}>{copy('markResponse', 'Mark that I recorded a response')}</button>}
              {draft.workflowState === 'response-recorded' && <button className="secondary" type="button" onClick={() => updateWorkflow('close')}>{copy('closeWorkspace', 'Mark worksheet closed')}</button>}
              {draft.workflowState === 'closed-by-user' && <button className="secondary" type="button" onClick={() => updateWorkflow('reopen')}>{copy('reopenWorkspace', 'Reopen worksheet')}</button>}
              <button className="secondary" type="button" onClick={clearWorksheet}><RotateCcw size={14} aria-hidden="true" /> {copy('clearWorkspace', 'Clear in-page worksheet')}</button>
            </div>
          </form>
          {summary && <div className="agri-procurement__summary" aria-labelledby="agri-summary-heading">
            <h3 id="agri-summary-heading">{copy('summaryHeading', 'Editable preparation summary')}</h3>
            <label><span>{copy('summaryEditorLabel', 'Review and edit before downloading')}</span><textarea rows={20} value={summary} onChange={(event) => setSummary(event.target.value)} /></label>
            <p>{copy('summaryDisclaimer', 'The summary is not submitted automatically. Confirm all details, source dates, and scope before sharing.')}</p>
            <button type="button" onClick={downloadSummary}><FileText size={15} aria-hidden="true" /> {copy('download', 'Download text summary')}</button>
          </div>}
          <p className="agri-procurement__feedback" aria-live="polite">{notice}</p>
        </section>

        <section className="agri-procurement__section" aria-labelledby="agri-boundaries-title">
          <h2 id="agri-boundaries-title">{copy('boundariesHeading', 'Route boundaries and review')}</h2>
          <ul>
            <li>{copy('marketBoundary', 'Regulated market procedures depend on the market and state source. The e-NAM references describe platform context, not a universal fee, deadline, or deduction rule.')}</li>
            <li>{copy('publicBoundary', 'For a public procurement issue, first identify the agency and the route in its current notice. CPGRAMS describes a government-service grievance channel, with exclusions; it is not a private-buyer dispute channel.')}</li>
            <li>{copy('privateBoundary', 'For a private buyer, this worksheet does not identify an authority or interpret contract terms. Use the written terms and verify any outside route with the relevant official source.')}</li>
            <li>{copy('reviewBoundary', 'Official source records change only through a maintainer-reviewed code change with a dated primary source and an appended history entry. User observations are never promoted to official facts.')}</li>
          </ul>
          <p>{copy('offlineNote', 'The source directory and worksheet work without live data requests. External portals require connectivity; if a portal is unavailable, verify its current status later. No source ingestion or submission occurs automatically.')}</p>
        </section>
      </div>
    </main>
  );
}
