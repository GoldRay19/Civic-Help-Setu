import { useState } from 'react';
import { depositLetter, TENANT_GUIDANCE_SOURCES, tenantRouteGuide } from '../../services/tenantDepositGuidance';

function SourceLink({ source }) {
  return <a href={source.url} target="_blank" rel="noopener noreferrer">{source.name}</a>;
}

export default function TenantDepositRouteGuide({ state, district, agreement, arrangement, onAgreementChange, onArrangementChange, onDownload }) {
  const [letterType, setLetterType] = useState('statement');
  const [letter, setLetter] = useState('');
  const guide = tenantRouteGuide({ state, district, agreement, arrangement });

  function sourceLabel(source) {
    return <> · {source.authority} · checked {source.checked}</>;
  }

  return <section className="tddp-card" aria-labelledby="tenant-route-guide-title">
    <h2 id="tenant-route-guide-title">Find a starting point for your deposit dispute</h2>
    <p>Rent rules depend on the property location and arrangement. A directory link does not establish which forum can decide your claim.</p>
    <label className="tddp-field">Written agreement or registration record available?
      <select className="tddp-select" value={agreement === null ? 'unknown' : agreement ? 'yes' : 'no'}
        onChange={(e) => onAgreementChange(e.target.value === 'unknown' ? null : e.target.value === 'yes')}>
        <option value="unknown">Not sure</option>
        <option value="yes">Yes, available</option>
        <option value="no">No, not available</option>
      </select>
    </label>
    <label className="tddp-field">Rental arrangement
      <select className="tddp-select" value={arrangement} onChange={(e) => onArrangementChange(e.target.value)}>
        <option value="unknown">Not sure</option>
        <option value="tenancy">Tenancy</option>
        <option value="licence">Leave and licence</option>
      </select>
    </label>
    {guide.start && <p><span className="tddp-badge tddp-badge--verified">Verified Official Source</span> {guide.start.text} <SourceLink source={TENANT_GUIDANCE_SOURCES[guide.start.source]} />
      {sourceLabel(TENANT_GUIDANCE_SOURCES[guide.start.source])}</p>}
    {guide.directoryDistrict && <p>{guide.directoryDistrict} appears in the state directory. Open the directory to confirm current contact details.</p>}
    {guide.questions.length > 0 && <ul aria-label="Details to confirm">{guide.questions.map((q) => <li key={q}>{q}</li>)}</ul>}
    <ul aria-label="Other official support channels">
      <li><span className="tddp-badge tddp-badge--tier">General Guidance</span> <SourceLink source={TENANT_GUIDANCE_SOURCES.legal} />{sourceLabel(TENANT_GUIDANCE_SOURCES.legal)}. Ask the appropriate legal-services authority about assistance and eligibility.</li>
      <li><span className="tddp-badge tddp-badge--tier">General Guidance</span> <SourceLink source={TENANT_GUIDANCE_SOURCES.consumer} />{sourceLabel(TENANT_GUIDANCE_SOURCES.consumer)}. This is a general consumer channel. Confirm whether your matter is a consumer grievance before using it.</li>
    </ul>
    <details>
      <summary>Prepare a neutral deposit letter</summary>
      <p>Review and edit the text yourself. Avoid names, account details and identity numbers on shared devices. The draft stays in memory until you choose to download it.</p>
      <label className="tddp-field">Letter purpose
        <select className="tddp-select" value={letterType} onChange={(e) => { setLetterType(e.target.value); setLetter(''); }}>
          <option value="statement">Request an itemised statement</option>
          <option value="return">Request deposit return</option>
        </select>
      </label>
      <button type="button" className="tddp-btn" onClick={() => setLetter(depositLetter(letterType))}>Prepare letter</button>
      {letter && <>
        <label className="tddp-field">Review and edit letter
          <textarea className="tddp-textarea" rows={5} value={letter} onChange={(e) => setLetter(e.target.value)} />
        </label>
        <button type="button" className="tddp-btn" onClick={() => onDownload(letter)}>Download reviewed letter</button>
      </>}
    </details>
  </section>;
}
