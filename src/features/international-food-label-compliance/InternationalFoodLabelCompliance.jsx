import { useMemo, useState } from 'react';
import { AlertCircle, BookOpenCheck, ExternalLink, Globe2, ShieldCheck } from 'lucide-react';
import {
  buildFoodLabelReview,
  FOOD_MARKETS,
  FOOD_TYPES,
  getFoodExportChecklist,
  getFoodMarket,
  getFoodMarketSources,
  getFoodSourceFreshness,
  getFoodScopeNotice,
  getFoodPrivacyNotice,
  LABEL_ELEMENTS,
  validateFoodReviewNote,
} from './foodLabelComplianceService';
import './InternationalFoodLabelCompliance.css';

function Field({ label, children }) {
  return <label className="iflc-field"><span>{label}</span>{children}</label>;
}

export default function InternationalFoodLabelCompliance() {
  const [marketId, setMarketId] = useState('us');
  const [productName, setProductName] = useState('');
  const [foodType, setFoodType] = useState('prepacked');
  const [exportFormat, setExportFormat] = useState('Retail prepacked label');
  const [review, setReview] = useState(null);
  const [checked, setChecked] = useState([]);
  const [note, setNote] = useState('');
  const [feedback, setFeedback] = useState('');
  const [showChecklist, setShowChecklist] = useState(false);

  const market = getFoodMarket(marketId);
  const sources = useMemo(() => getFoodMarketSources(marketId), [marketId]);
  const progress = review ? checked.length : 0;

  const generateReview = (event) => {
    event.preventDefault();
    const result = buildFoodLabelReview({ marketId, productName, foodType, exportFormat });
    if (!result.ok) {
      setFeedback(result.errors.join(' '));
      setReview(null);
      return;
    }
    setReview(result.review);
    setChecked([]);
    setFeedback('Preparation checklist generated. No compliance verdict has been made.');
  };

  const toggleQuestion = (id) => setChecked((current) => current.includes(id)
    ? current.filter((item) => item !== id)
    : [...current, id]);

  const validateNote = (value) => {
    const result = validateFoodReviewNote(value);
    setFeedback(result.ok ? 'Internal note is non-identifying.' : result.message);
    if (result.ok) setNote(value);
  };

  return (
    <main className="iflc-page">
      <header className="iflc-hero">
        <div className="iflc-kicker"><Globe2 size={16}/> NSOC26 · Export food information</div>
        <h1>International Food Product Labelling and Allergen Compliance Starter for Indian Exporters</h1>
        <p>Compare official destination-market food labelling resources and prepare a product-specific review checklist before artwork approval or export. Allergen rules, mandatory particulars and exemptions differ between markets.</p>
        <div className="iflc-notice"><ShieldCheck size={18}/><p>{getFoodPrivacyNotice()}</p></div>
      </header>

      <div className="iflc-scope"><AlertCircle size={17}/><p>{getFoodScopeNotice()}</p></div>

      <section className="iflc-panel">
        <div className="iflc-heading"><div><small>Destination market sources</small><h2>Choose the export market</h2></div><BookOpenCheck size={22}/></div>
        <Field label="Destination market"><select value={marketId} onChange={(event) => { setMarketId(event.target.value); setReview(null); setChecked([]); }}>{FOOD_MARKETS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
        <div className="iflc-market-card"><strong>{market.authority}</strong><p>{market.label} requirements must be checked for the exact product category, packaging and sub-jurisdiction.</p></div>
        <div className="iflc-source-grid">{sources.map((source) => <article key={source.id}>
          <div className="iflc-source-top"><strong>{source.title}</strong><span className={'iflc-freshness iflc-freshness--' + getFoodSourceFreshness(source).state}>{getFoodSourceFreshness(source).label}</span></div>
          <small>{source.authority} · Last reviewed {source.lastVerified}</small>
          <small>Official guidance scope</small>
          <p>{source.officialScope}</p>
          <ul>{source.marketNotes.map((item) => <li key={item}>{item}</li>)}</ul>
          {source.timeSensitive && <p className="iflc-time-sensitive">Time-sensitive: confirm the current official requirements before approving artwork or shipping.</p>}
          <a href={source.url} target="_blank" rel="noreferrer">Open official guidance <ExternalLink size={13}/></a>
        </article>)}</div>
      </section>

      <section className="iflc-panel">
        <div className="iflc-heading"><div><small>Product-specific preparation</small><h2>Create a destination label review</h2></div></div>
        <form className="iflc-form" onSubmit={generateReview}>
          <div className="iflc-form-grid">
            <Field label="Product name / generic description"><input value={productName} onChange={(event) => setProductName(event.target.value)} maxLength={120} required placeholder="e.g. roasted chickpea snack"/></Field>
            <Field label="Food presentation type"><select value={foodType} onChange={(event) => setFoodType(event.target.value)}>{FOOD_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
            <Field label="Intended label format"><select value={exportFormat} onChange={(event) => setExportFormat(event.target.value)}><option>Retail prepacked label</option><option>Bulk / food service packaging</option><option>Direct sale packaging</option><option>Supplement / special dietary label</option><option>Not yet determined</option></select></Field>
          </div>
          <button type="submit" className="iflc-primary">Generate review checklist</button>
        </form>
        {review && <div className="iflc-review" aria-live="polite">
          <div className="iflc-review-top"><div><small>Preparation record · {review.generatedAt.slice(0, 10)}</small><h3>{review.productName} → {review.market.label}</h3></div><span className="iflc-status">Not a compliance assessment</span></div>
          <p className="iflc-muted">{review.notice}</p>
          <div className="iflc-progress"><div><strong>{progress} / {LABEL_ELEMENTS.length}</strong><span>review questions checked</span></div><div className="iflc-progress-track"><span style={{ width: (progress / LABEL_ELEMENTS.length * 100) + '%' }}/></div></div>
          <div className="iflc-question-list">{review.questions.map((item) => <label key={item.id}>
            <input type="checkbox" checked={checked.includes(item.id)} onChange={() => toggleQuestion(item.id)}/>
            <span><strong>{item.label}</strong><small>{item.question}</small></span>
          </label>)}</div>
          <p className="iflc-muted">Checking a question means you reviewed it, not that the label passed the requirement. Keep supporting evidence and obtain qualified regulatory review.</p>
          <Field label="Non-confidential internal note (optional)"><textarea rows={2} maxLength={500} value={note} onChange={(event) => validateNote(event.target.value)} placeholder="e.g. Ask importer to confirm destination-language artwork review."/></Field>
          <div className="iflc-links">{review.sources.map((source) => <a href={source.url} target="_blank" rel="noreferrer" key={source.id}>{source.title} <ExternalLink size={13}/></a>)}</div>
        </div>}
        {feedback && <p className="iflc-feedback" role="status">{feedback}</p>}
      </section>

      <section className="iflc-panel">
        <div className="iflc-heading"><div><small>Export readiness</small><h2>Cross-market review checklist</h2></div></div>
        <p className="iflc-muted">This list is a starting point only. A product-specific standard or exemption may add or change requirements.</p>
        <button type="button" className="iflc-secondary" onClick={() => setShowChecklist((value) => !value)}>{showChecklist ? 'Hide' : 'Show'} export review checklist</button>
        {showChecklist && <ol className="iflc-export-checklist">{getFoodExportChecklist().map((item) => <li key={item}>{item}</li>)}</ol>}
      </section>

      <footer className="iflc-footer"><ShieldCheck size={18}/><p>This feature does not certify a label, replace laboratory allergen risk assessment, approve export documentation or guarantee border clearance. Confirm current destination rules with the responsible food authority, importer and qualified regulatory professional before printing or shipping.</p></footer>
    </main>
  );
}
