import React, { useEffect, useState } from 'react';
import { getUnresolvedConflictsForService } from '../../services/sourceConflictService';
import { coverage, evidence } from './serviceEvidence';

const stages = {
  prepare: 'Confirm the current checklist and any exceptions with the listed office before gathering copies.',
  pending: 'A receipt confirms submission only. Keep it private and check progress through the issuing office or its official tracker.',
  correction: 'Check what needs correction and the response deadline on the official notice. Use only the channel named by the office.',
  decision: 'Read the written decision. For delays or disputes, ask the issuing office for its grievance or review route and applicable deadlines.'
};

export default function ServiceEvidenceGuide({ service }) {
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false);
  const [review, setReview] = useState('loading');
  const [match, setMatch] = useState('');
  const [stage, setStage] = useState('prepare');
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    try {
      setReview(getUnresolvedConflictsForService(service.id).length ? 'conflict' : 'clear');
    } catch {
      setReview('error');
    }
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, [service.id]);

  const area = coverage(service.jurisdiction);
  const sources = Array.isArray(service.officialSources) ? service.officialSources : [];
  const documents = Array.isArray(service.documents) ? service.documents.filter(d => typeof d === 'string' && d.trim()) : [];
  const authority = typeof service.department === 'string' && service.department.trim();
  const ready = area.complete && authority && match === 'yes';
  return (
    <section aria-label="Check service guidance" style={{ marginBlock: '1.5rem', padding: '1rem', border: '1px solid var(--border-light)', borderRadius: '1rem', overflowWrap: 'anywhere', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '0.75rem' }}>
      <h3>Check your service guidance</h3>
      <p>Navigation only. Civic Help Setu cannot submit, approve or guarantee a service, make legal decisions or dispatch emergency help.</p>
      <p><strong>{authority || 'Authority unknown'}</strong><br />{area.text}</p>
      <p>Guide last verified · {evidence({ lastVerified: service.lastVerified }, false).date}<br />Rule version · {service.ruleVersion || 'Not recorded'}</p>
      <div role="status">
        {offline && <p>Offline. Saved guidance may be stale. Reconnect to open sources or contact the office directly.</p>}
        {review === 'loading' && <p>Checking source conflicts…</p>}
        {review === 'error' && <p>Conflict check failed. Confirm details with the office.</p>}
        {review === 'conflict' && <p>Sources disagree. Ask the authority to resolve the differences before acting.</p>}
        {!sources.length && <p>No sources available. Confirm the rules directly with the authority.</p>}
      </div>
      {sources.map((source, index) => {
        const item = evidence(source, review === 'conflict');
        return (
          <div key={index} style={{ borderInlineStart: '3px solid currentColor', paddingInlineStart: '0.75rem' }}>
            <strong>{source?.name || 'Unnamed source'}</strong>
            <p>Last verified · {item.date} · {item.freshness}</p>
            <p>Source confidence · {['error', 'loading'].includes(review) ? 'Unknown' : item.confidence}</p>
            {!item.url ? 'Official link unavailable or unconfirmed' : offline ? item.url :
              <a href={item.url} rel="noreferrer">{item.url}</a>}
          </div>
        );
      })}
      <p>Confidence reflects source checks, not eligibility. Confirm local requirements, especially for missing or dated records.</p>
      <label>Does the service location fall within the area above?
        <select style={{ display: 'block', width: '100%', minHeight: 44 }} value={match} onChange={event => {
          setMatch(event.target.value);
          setStage('prepare');
        }}>
          <option value="">Choose an answer</option>
          <option value="yes">Yes</option>
          <option value="no">No</option>
          <option value="unsure">Not sure</option>
        </select>
      </label>
      <div aria-live="polite">
        {!area.complete || !authority ? <p>Coverage or authority incomplete. Confirm the responsible office before using this guide.</p> :
          !match ? <p>Choose a location match to see the next step.</p> :
          !ready && <p>Use the Authority Navigator below to check the relevant state, district or local body before relying on this checklist.</p>}
      </div>
      {ready && (
        <>
          <label>Where are you in the process?
            <select style={{ display: 'block', width: '100%', minHeight: 44 }} value={stage} onChange={event => setStage(event.target.value)}>
              <option value="prepare">Preparing documents</option>
              <option value="pending">Submitted or pending</option>
              <option value="correction">Correction requested</option>
              <option value="decision">Decision or delay</option>
            </select>
          </label>
          <p role="status">{stages[stage]}</p>
          {stage === 'prepare' && (documents.length ?
            <ul style={{ paddingInlineStart: '1.25rem' }}>{documents.map(doc => <li key={doc}>{doc}</li>)}</ul> :
            <p>No document list available. Request one from the office.</p>)}
        </>
      )}
      <p>Spot an error? Report the service name, public source URL and discrepancy to the civic support desk. Never share IDs, receipts or document scans.</p>
    </section>
  );
}
