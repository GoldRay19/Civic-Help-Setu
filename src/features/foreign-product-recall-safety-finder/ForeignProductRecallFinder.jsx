import { useMemo, useState } from 'react';
import { AlertTriangle, ClipboardCopy, ExternalLink, Globe2, Search, ShieldCheck } from 'lucide-react';
import {
  buildRecallSearchTerms,
  filterRecallSources,
  getRecallComparisonChecklist,
  getRecallEmptyState,
  getRecallEvidenceNotice,
  getRecallScopeNotice,
  getRecallSource,
  getRecallSourceFreshness,
  getRecallSafetyNotice,
  PRODUCT_CATEGORIES,
  RECALL_REGIONS,
  RECALL_SOURCES,
  validateRecallFilters,
} from './productRecallFinderService';
import './ForeignProductRecallFinder.css';

function Field({ label, children }) {
  return <label className="fprf-field"><span>{label}</span>{children}</label>;
}

export default function ForeignProductRecallFinder() {
  const [region, setRegion] = useState('all');
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('us-cpsc');
  const [product, setProduct] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [lot, setLot] = useState('');
  const [searchTerms, setSearchTerms] = useState('');
  const [feedback, setFeedback] = useState('');
  const [showChecklist, setShowChecklist] = useState(false);

  const filters = { region, category, query };
  const validation = validateRecallFilters(filters);
  const sources = useMemo(() => filterRecallSources(filters), [region, category, query]);
  const selected = sources.find((source) => source.id === selectedId) || null;

  const resetFilters = () => {
    setRegion('all');
    setCategory('all');
    setQuery('');
  };

  const prepareSearch = () => {
    const result = buildRecallSearchTerms({ product, brand, model, lot });
    if (!result.ok) {
      setFeedback(result.errors.join(' '));
      setSearchTerms('');
      return;
    }
    setSearchTerms(result.query);
    setFeedback('Search terms prepared. Copy them into each official recall database and compare exact product identifiers.');
  };

  const copyTerms = async () => {
    try {
      await navigator.clipboard.writeText(searchTerms);
      setFeedback('Search terms copied. No external database has been searched automatically.');
    } catch {
      setFeedback('Copy is unavailable. Select and copy the search terms manually.');
    }
  };

  return (
    <main className="fprf-page">
      <header className="fprf-hero">
        <div className="fprf-kicker"><Globe2 size={16}/> NSOC26 · International consumer safety</div>
        <h1>Foreign Product Recall and Consumer Safety Alert Finder for Indian Buyers</h1>
        <p>Find official recall databases in major overseas markets, prepare exact product search terms and compare the notice against the product you bought. A recall search is a safety check, not a product certification.</p>
        <div className="fprf-safety"><AlertTriangle size={18}/><p>{getRecallSafetyNotice()}</p></div>
      </header>

      <section className="fprf-scope"><ShieldCheck size={17}/><p>{getRecallScopeNotice()}</p></section>

      <section className="fprf-panel">
        <div className="fprf-heading"><div><small>Official recall databases</small><h2>Choose the product market and category</h2></div></div>
        <div className="fprf-filters">
          <Field label="Region / market"><select value={region} onChange={(event) => { setRegion(event.target.value); setSelectedId(''); }}><option value="all">All regions</option>{RECALL_REGIONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
          <Field label="Product category"><select value={category} onChange={(event) => setCategory(event.target.value)}><option value="all">All categories</option>{PRODUCT_CATEGORIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
          <Field label="Search authority or database"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try CPSC, Health Canada, Safety Gate..."/></Field>
        </div>
        <div className="fprf-result-bar"><strong>{sources.length} official sources</strong><button type="button" onClick={resetFilters}>Clear filters</button></div>
        {!validation.ok && <p className="fprf-error">{validation.errors.join(' ')}</p>}
        {sources.length === 0 && <div className="fprf-empty"><strong>{getRecallEmptyState().title}</strong><p>{getRecallEmptyState().message}</p><button type="button" onClick={resetFilters}>Show all sources</button></div>}
        {sources.length > 0 && <div className="fprf-card-grid">{sources.map((source) => <article className={selected?.id === source.id ? 'fprf-card fprf-card--active' : 'fprf-card'} key={source.id}>
          <div className="fprf-card-meta"><span>{RECALL_REGIONS.find((item) => item.id === source.region)?.label}</span><span className={'fprf-freshness fprf-freshness--' + getRecallSourceFreshness(source).state}>{getRecallSourceFreshness(source).label}</span></div>
          <h3>{source.authority}</h3><p>{source.title}</p><small>Last reviewed: {source.lastVerified}</small>
          <button type="button" onClick={() => setSelectedId(source.id)} aria-pressed={selected?.id === source.id}>{selected?.id === source.id ? 'Selected source' : 'View search instructions'}</button>
        </article>)}</div>}
      </section>

      {selected && <section className="fprf-panel">
        <div className="fprf-heading"><div><small>Official database details</small><h2>{selected.title}</h2></div><Search size={22}/></div>
        <div className="fprf-source-meta"><strong>{selected.authority}</strong><span>{RECALL_REGIONS.find((item) => item.id === selected.region)?.label}</span><span>Last verified: {selected.lastVerified}</span></div>
        <h3>Official scope</h3><p className="fprf-copy">{selected.officialScope}</p>
        <h3>How to search</h3><p className="fprf-copy">{selected.searchTips}</p>
        <h3>What to do if you find a match</h3><p className="fprf-copy">{selected.nextSteps}</p>
        <div className="fprf-time"><AlertTriangle size={16}/><p><strong>Time-sensitive:</strong> {selected.timeSensitiveReason}</p></div>
        <div className="fprf-links"><a href={selected.url} target="_blank" rel="noreferrer">Open official recall database <ExternalLink size={13}/></a>{selected.reportUrl && <a href={selected.reportUrl} target="_blank" rel="noreferrer">Report an unsafe product / consumer concern <ExternalLink size={13}/></a>}</div>
      </section>}

      <section className="fprf-panel">
        <div className="fprf-heading"><div><small>Product identification</small><h2>Prepare exact recall search terms</h2></div></div>
        <p className="fprf-muted">Use product identifiers from the label or packaging. Do not enter order numbers, payment information, home address or personal identity details.</p>
        <div className="fprf-form-grid">
          <Field label="Product name"><input value={product} onChange={(event) => setProduct(event.target.value)} maxLength={120} placeholder="e.g. electric kettle"/></Field>
          <Field label="Brand / manufacturer"><input value={brand} onChange={(event) => setBrand(event.target.value)} maxLength={100} placeholder="Brand printed on the product"/></Field>
          <Field label="Model / product code"><input value={model} onChange={(event) => setModel(event.target.value)} maxLength={100} placeholder="Model or product code"/></Field>
          <Field label="Lot / batch / serial range"><input value={lot} onChange={(event) => setLot(event.target.value)} maxLength={100} placeholder="Only product batch identifiers"/></Field>
        </div>
        <button type="button" className="fprf-primary" onClick={prepareSearch}>Prepare recall search terms</button>
        {searchTerms && <div className="fprf-query"><pre>{searchTerms}</pre><button type="button" onClick={copyTerms}><ClipboardCopy size={15}/> Copy search terms</button></div>}
        {feedback && <p className="fprf-feedback" role="status">{feedback}</p>}
      </section>

      <section className="fprf-panel">
        <div className="fprf-heading"><div><small>Compare and act safely</small><h2>Recall matching checklist</h2></div></div>
        <p className="fprf-muted">{getRecallEvidenceNotice()}</p>
        <button type="button" className="fprf-secondary" onClick={() => setShowChecklist((value) => !value)}>{showChecklist ? 'Hide' : 'Show'} product comparison checklist</button>
        {showChecklist && <ol className="fprf-checklist">{getRecallComparisonChecklist().map((item) => <li key={item}>{item}</li>)}</ol>}
      </section>

      <footer className="fprf-footer"><ShieldCheck size={18}/><p>Official recall databases have different product coverage and update schedules. Check the original issuing authority notice and the seller / manufacturer remedy. A product not found in one database is not thereby proven safe, and an overseas recall does not automatically establish the legal status of every version sold in India.</p></footer>
    </main>
  );
}
