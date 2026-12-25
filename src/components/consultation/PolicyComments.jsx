import { useState } from 'react';
import StandardPageHeader from '../common/StandardPageHeader';
import { annexures, changes, checks, paper, questions, register, revision, versions } from './consultation';
import './comments.css';

const labels = { comments: 'Written comments', replies: 'Counter-comments', channel: 'Historical email' };
const blank = { author: '', comment: '', evidence: '', description: '' };

function Notices() {
  return <section>
    <h2>Notice history · closed</h2>
    <p><a href={register}>TRAI consultation register</a> · Checked 2026-12-24. Dates and channels below are historical. Do not send comments to this closed consultation.</p>
    {versions.map((row, index) => <article key={row.date}>
      <h3><a href={row.url}>{row.kind} · {row.date}</a></h3>
      {Object.entries(labels).map(([key, label]) => {
        const replaced = versions.slice(index + 1).some(next => next[key] !== row[key]);
        return <p key={key}>{label} · {replaced ? <><s>{row[key]}</s> (superseded)</> : row[key]}</p>;
      })}
    </article>)}
    {changes(versions).map(({ row, previous, fields }) => <aside key={row.date}>
      <strong>Change report · <a href={row.url}>{row.kind}</a></strong>
      {fields.map(key => <p key={key}>{labels[key]} · <a href={previous.url}>{previous[key]}</a> → <a href={row.url}>{row[key]}</a></p>)}
      {row.note && <p>{row.note}</p>}
      {!fields.length && !row.note && <p>Review the revised document for wording changes.</p>}
    </aside>)}
    <h3>Annexures and supporting material</h3>
    <a href={paper + '#page=48'}>Official list of acronyms · PDF page 48</a>
    {annexures.length ? annexures.map(item => <a key={item.url} href={item.url}>{item.title}</a>) :
      <p>No separately verified annexures in this collection. Check the <a href={paper}>complete paper</a> for supporting material.</p>}
  </section>;
}

export default function PolicyComments() {
  const [id, select] = useState(questions[0].id);
  const [drafts, setDrafts] = useState({});
  const [history, setHistory] = useState([]);
  const [message, setMessage] = useState('');
  const question = questions.find(item => item.id === id);
  const source = paper + '#page=' + question.page;
  const draft = drafts[id] || blank;
  const issues = checks(draft);

  function update(key, value) {
    setDrafts({ ...drafts, [id]: { ...draft, [key]: value } });
    setMessage('');
  }

  function save(event) {
    event.preventDefault();
    try {
      setHistory(revision(history, { ...draft, id }));
      setMessage('Revision recorded on this page. Change the alias before handing over to another contributor.');
    } catch (error) {
      setMessage(error.message);
    }
  }

  function download() {
    try {
      const data = JSON.stringify({ paper, versions, revisions: history }, null, 2);
      const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'policy-comments.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setMessage('Download unavailable. Copy the revisions below before leaving.');
    }
  }

  return <div className="container section policy-comments">
    <StandardPageHeader eyebrow="Public participation" title="Public consultation comments"
      subtitle="Explore a proposal, compare notice dates and prepare a response with supporting evidence." />
    <h2><a href={paper}>TRAI · Making ICT Accessible for Persons with Disabilities</a></h2>
    <p>Telecom Regulatory Authority of India · Consultation Paper 17/2017 · Selected questions</p>
    <Notices />
    <section>
      <h2>Compare the wording</h2>
      <label>Consultation question
        <select value={id} onChange={event => { select(event.target.value); setMessage(''); }}>
          {questions.map(item => <option key={item.id} value={item.id}>{item.id} · {item.title}</option>)}
        </select>
      </label>
      <div className="policy-columns" aria-live="polite">
        <article><h3>Official excerpt</h3><blockquote>“…{question.excerpt}…”</blockquote>
          <a href={source}>{id} · PDF page {question.page}</a></article>
        <article><h3>Generated explanation · unofficial</h3>
          <p>{question.explanation}</p><p>Groups to consider · {question.groups}</p>
          <a href={source}>Check explanation against {id}</a></article>
      </div>
    </section>
    <section>
      <h2>Draft together on this device</h2>
      <p>Use aliases and public references only. Everyone using this page can read all revisions. Nothing is submitted. Leaving clears this workspace. Downloaded files remain on your device.</p>
      <form autoComplete="off" onSubmit={save}>
        <label>Contributor alias<input required maxLength={60} value={draft.author} onChange={e => update('author', e.target.value)} /></label>
        <label>Comment on {id}<textarea required rows={5} maxLength={8000} value={draft.comment} onChange={e => update('comment', e.target.value)} /></label>
        <label>Evidence references (title, page or public URL)<textarea maxLength={2000} value={draft.evidence} onChange={e => update('evidence', e.target.value)} /></label>
        <label>Evidence description and relevance<textarea maxLength={2000} value={draft.description} onChange={e => update('description', e.target.value)} /></label>
        <aside><strong>Readability and evidence checks</strong>
          {issues.map(issue => <p key={issue}>{issue}</p>)}
          <p>Review plain language, descriptive links and text alternatives manually. These prompts cannot certify accessibility.</p>
        </aside>
        <button className="btn btn-primary">Record revision</button>
      </form>
      <p role="status">{message}</p>
      <h3>Revision history · all questions</h3>
      {!history.length && <p>No revisions recorded yet.</p>}
      {history.map(item => <details key={item.number}>
        <summary>#{item.number} · {item.question} · {item.author} · {item.saved}</summary>
        <a href={item.source}>Original question</a>
        <p>{item.comment}</p><p>Evidence · {item.evidence || 'None'}</p><p>{item.description}</p>
      </details>)}
      <button type="button" className="btn btn-secondary" disabled={!history.length} onClick={download}>Download recorded revisions (JSON)</button>
      <button type="button" className="btn btn-secondary" onClick={() => {
        if (window.confirm('Clear all drafts and revisions on this page?')) {
          setHistory([]); setDrafts({}); setMessage('Workspace cleared.');
        }
      }}>Clear workspace</button>
    </section>
  </div>;
}
