import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import './UnorganisedWorkerWelfareGapAnalyzerPage.css';
import {
  EVIDENCE_CATEGORIES,
  OFFICIAL_SOURCES,
  STATE_UTS,
  WORKER_CATEGORIES,
} from '../data/unorganisedWorkerWelfareJourneyData';
import {
  buildWelfarePreparationSummary,
  getSourceFreshness,
  getWelfareGap,
  getWorkerCategory,
} from '../services/unorganisedWorkerWelfareJourneyService';

const copy = (t, key, fallback) => t(`workerWelfareJourney.${key}`, fallback);

export default function UnorganisedWorkerWelfareGapAnalyzerPage() {
  const { language, t } = useLanguage();
  const [workerCategory, setWorkerCategory] = useState('');
  const [currentState, setCurrentState] = useState('');
  const [previousState, setPreviousState] = useState('');
  const [checkedEvidence, setCheckedEvidence] = useState([]);
  const [exportMessage, setExportMessage] = useState('');
  const selectedCategory = getWorkerCategory(workerCategory);
  const selectedStateRecord = STATE_UTS.find(({ name }) => name === currentState);
  const analysis = useMemo(
    () => getWelfareGap({ workerCategory, currentState, previousState, evidenceChecked: checkedEvidence }),
    [workerCategory, currentState, previousState, checkedEvidence]
  );

  const toggleEvidence = (id) => {
    setCheckedEvidence((existing) =>
      existing.includes(id) ? existing.filter((item) => item !== id) : [...existing, id]
    );
  };

  const exportSummary = () => {
    const result = buildWelfarePreparationSummary(
      { workerCategory, currentState, previousState },
      checkedEvidence
    );
    if (!result.valid) {
      setExportMessage(copy(t, 'exportError', 'Choose valid options before creating the summary.'));
      return;
    }
    let url;
    try {
      const blob = new Blob([result.text], { type: 'text/plain;charset=utf-8' });
      url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'worker-welfare-preparation-summary.txt';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      setExportMessage(copy(t, 'exportReady', 'A preparation summary was downloaded.'));
    } catch {
      if (url) URL.revokeObjectURL(url);
      setExportMessage(copy(t, 'exportFailure', 'The summary could not be downloaded. Please retry or use the checklist on screen.'));
    }
  };

  return (
    <main className="container section worker-welfare-page" aria-labelledby="worker-welfare-title">
      <header>
        <p className="page-header-badge">{copy(t, 'eyebrow', 'Worker registration and welfare')}</p>
        <h1 id="worker-welfare-title" className="page-header-title">
          {copy(t, 'title', 'Unorganised Worker Registration and Benefit Gap Analyzer')}
        </h1>
        <p className="page-header-subtitle">
          {copy(t, 'subtitle', 'Find the missing information and official routes to review across central and State/UT processes.')}
        </p>
        <p className="notice" role="note">
          {copy(t, 'disclaimer', 'This is a preparation guide, not an eligibility decision. Registration does not guarantee a benefit. Confirm current rules with the responsible authority.')}
        </p>
      </header>

      <section className="card" aria-labelledby="worker-welfare-scope-heading">
        <h2 id="worker-welfare-scope-heading">{copy(t, 'scopeHeading', 'Choose a broad work context')}</h2>
        <p>{copy(t, 'scopeText', 'Selections stay in this page session. Do not enter names, Aadhaar numbers, OTPs, passwords, bank credentials, or case narratives.')}</p>
        <div className="form-grid">
          <div className="form-group">
            <label htmlFor="worker-category">{copy(t, 'categoryLabel', 'Broad work category')}</label>
            <select id="worker-category" className="input-field" value={workerCategory} onChange={(event) => setWorkerCategory(event.target.value)}>
              <option value="">{copy(t, 'selectCategory', 'Select a category')}</option>
              {WORKER_CATEGORIES.map(({ id, label }) => <option key={id} value={id}>{copy(t, `category.${id}`, label)}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="current-state">{copy(t, 'currentStateLabel', 'Current State / Union Territory')}</label>
            <select id="current-state" className="input-field" value={currentState} onChange={(event) => setCurrentState(event.target.value)}>
              <option value="">{copy(t, 'selectState', 'Select a State / UT')}</option>
              {STATE_UTS.map(({ name }) => <option key={name} value={name}>{name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="previous-state">{copy(t, 'previousStateLabel', 'Prior State / UT (optional, if moved)')}</label>
            <select id="previous-state" className="input-field" value={previousState} onChange={(event) => setPreviousState(event.target.value)}>
              <option value="">{copy(t, 'notProvided', 'Not provided')}</option>
              {STATE_UTS.map(({ name }) => <option key={name} value={name}>{name}</option>)}
            </select>
          </div>
        </div>
      </section>

      <section className="card" aria-labelledby="worker-welfare-gap-heading">
        <h2 id="worker-welfare-gap-heading">{copy(t, 'gapHeading', 'Information to check next')}</h2>
        <p>{copy(t, 'gapIntro', 'These are information gaps, not findings about eligibility or entitlement.')}</p>
        <div role="status" aria-live="polite">
          {analysis.gaps.length ? (
            <ul>{analysis.gaps.map(({ id, message }) => <li key={id}>{message}</li>)}</ul>
          ) : (
            <p>{copy(t, 'noGaps', 'The basic preparation fields are complete. Continue by checking the official sources below.')}</p>
          )}
        </div>
        {selectedCategory?.relatedPath && (
          <p>
            {copy(t, 'relatedRoute', 'Related sector-specific route (review its sources and scope separately):')}{' '}
            <Link to={selectedCategory.relatedPath}>{selectedCategory.label}</Link>
          </p>
        )}
      </section>

      <section className="card" aria-labelledby="worker-welfare-registration-heading">
        <h2 id="worker-welfare-registration-heading">{copy(t, 'distinctionHeading', 'Central registration and State/UT welfare enrolment are different routes')}</h2>
        <p>{copy(t, 'centralStateText', 'The Ministry describes e-Shram as a central database for unorganised workers. This guide does not treat that registration as automatic enrolment in a State/UT board or as a guaranteed benefit. State/UT board requirements must be checked with that jurisdiction’s responsible authority.')}</p>
        <p>{copy(t, 'migrationText', 'If you have moved, do not assume a registration, application, or benefit transfers. Confirm the correct process with both relevant authorities.')}</p>
      </section>

      <section className="card" aria-labelledby="worker-welfare-evidence-heading">
        <h2 id="worker-welfare-evidence-heading">{copy(t, 'evidenceHeading', 'Evidence categories checklist')}</h2>
        <p>{copy(t, 'evidenceText', 'This checklist only reminds you to review categories. The relevant authority decides which records are required. Do not upload documents or enter identifiers here.')}</p>
        <fieldset>
          <legend>{copy(t, 'evidenceLegend', 'Categories reviewed against an official process')}</legend>
          {EVIDENCE_CATEGORIES.map(({ id, label }) => (
            <label className="checkbox-label" key={id}>
              <input type="checkbox" checked={checkedEvidence.includes(id)} onChange={() => toggleEvidence(id)} />
              <span>{copy(t, `evidence.${id}`, label)}</span>
            </label>
          ))}
        </fieldset>
      </section>

      <section className="card" aria-labelledby="worker-welfare-sources-heading">
        <h2 id="worker-welfare-sources-heading">{copy(t, 'sourcesHeading', 'Official sources and provenance')}</h2>
        <p>{copy(t, 'sourcesIntro', 'Central sources were checked on the date shown. Publication or effective dates are not stated here unless the issuing source provides them. State/UT routes remain unverified in this guide.')}</p>
        {language !== 'en' && <p role="note">{copy(t, 'sourceLanguageNote', 'Source titles and descriptions are maintained in English. The issuing authority’s page is the authoritative wording.')}</p>}
        <ul className="source-list">
          {OFFICIAL_SOURCES.map((source) => (
            <li key={source.id}>
              <h3><a href={source.url} target="_blank" rel="noreferrer">{source.title}</a></h3>
              <p>{source.authority} · {source.jurisdiction} · {copy(t, 'verifiedOn', 'Last verified')}: {source.lastVerifiedAt} · {copy(t, 'freshness', 'Freshness')}: {copy(t, `freshnessStatus.${getSourceFreshness(source)}`, getSourceFreshness(source))}</p>
              <p>{copy(t, 'publicationDate', 'Publication / effective date')}: {copy(t, 'notStated', 'Not stated on the source page reviewed')} · {copy(t, 'version', 'Guide version')}: {source.version}</p>
              <p>{source.describes}</p>
            </li>
          ))}
        </ul>
        {currentState && (
          <p role="status">
            {currentState}: {copy(t, 'stateUnverified', 'No State/UT board or welfare-enrolment source has been verified for this guide version. Check the relevant official State/UT labour department or board.')}
            {' '}{copy(t, 'lastReviewed', 'State/UT record checked')}: {selectedStateRecord?.lastReviewedAt || copy(t, 'notStated', 'Not stated')} · {copy(t, 'version', 'Guide version')}: {selectedStateRecord?.version || 'unknown'}.
          </p>
        )}
      </section>

      <section className="card" aria-labelledby="worker-welfare-export-heading">
        <h2 id="worker-welfare-export-heading">{copy(t, 'exportHeading', 'Private preparation summary')}</h2>
        <p>{copy(t, 'exportText', 'Create a plain-text checklist containing only the broad selections, checked evidence categories, and source links. Nothing is submitted or stored by this page.')}</p>
        <button className="btn btn-primary" type="button" onClick={exportSummary}>{copy(t, 'exportButton', 'Download preparation summary')}</button>
        <p role="status" aria-live="polite">{exportMessage}</p>
      </section>

      <section className="card" aria-labelledby="worker-welfare-next-heading">
        <h2 id="worker-welfare-next-heading">{copy(t, 'nextHeading', 'Related journeys')}</h2>
        <ul>
          <li><Link to="/unorganised-worker-scheme-resolution">Unorganised worker scheme enrollment and duplicate profile resolution</Link></li>
          <li><Link to="/unorganised-worker-profile-update">{copy(t, 'profileUpdate', 'Unorganised worker profile update preparation')}</Link></li>
          <li><Link to="/gig-worker-registration-journey">{copy(t, 'gigRoute', 'Platform and gig worker registration journey')}</Link></li>
          <li><Link to="/street-vendor-certificate">{copy(t, 'streetRoute', 'Street-vendor certificate guide')}</Link></li>
          <li><Link to="/domestic-worker-welfare">{copy(t, 'domesticRoute', 'Domestic-worker welfare finder')}</Link></li>
        </ul>
      </section>
    </main>
  );
}
