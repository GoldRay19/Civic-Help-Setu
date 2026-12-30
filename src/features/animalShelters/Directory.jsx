import { useState } from 'react';
import { PawPrint } from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader';
import '../../components/veterinary/guide.css';
import {
  areas, contact, entries, isCurrent, officialUrl, referrals, rescueGuide, reviewDirectory,
  scheme, verifiedMaximum, wildlife,
} from './referrals';

function Citation({ source }) {
  const url = officialUrl(source);
  if (!url) return <p className="vet-source">Official source unavailable. Confirm with the authority.</p>;
  return (
    <p className="vet-source">
      <a href={url}>{source.authority}</a>
      {' · '}Checked <time dateTime={source.checked}>{source.checked}</time>
      {!isCurrent(source) && <strong> · Review needed. Confirm details with the authority.</strong>}
    </p>
  );
}

function Listing({ entry }) {
  const phone = contact(entry);
  const maximum = verifiedMaximum(entry);
  return (
    <article>
      <p>{entry.type} · {entry.area === 'delhi' ? 'Delhi' : areas[entry.area]}</p>
      <h3>{entry.name}{entry.site && ' · ' + entry.site}</h3>
      {entry.type === 'Shelter' && (
        <p>
          <strong>{maximum === null
            ? 'Capacity unconfirmed'
            : 'Verified published maximum of ' + maximum.toLocaleString('en-IN') + ' cattle'}</strong>
          {' · '}Current vacancies unconfirmed.
        </p>
      )}
      <p>{entry.detail}</p>
      {phone ? (
        <a href={phone} aria-label={'Call ' + entry.name + ' on ' + entry.phone}>{entry.phone}</a>
      ) : (
        <strong>Direct contact unavailable. Check the official listing or ask the local authority.</strong>
      )}
      <Citation source={entry.source} />
      {entry.id === 'spca' && <Citation source={rescueGuide} />}
    </article>
  );
}

export default function Directory({ records = entries }) {
  const [area, setArea] = useState('unsure');
  const [type, setType] = useState('');
  const { published, review } = reviewDirectory(records);
  const matches = referrals(published, area, type);
  const showShelters = matches.some(entry => entry.type === 'Shelter');
  let result = matches.length === 1 ? '1 listing' : matches.length + ' listings';
  if (area === 'other') {
    result = 'No local coverage here. Ask the municipality where the animal was last seen for its rescue team or veterinary service.';
  } else if (!matches.length) {
    result = 'No matching listings. Check with the local authority.';
  } else if (area === 'unsure') {
    result += ' · Confirm the boundary using a landmark before requesting dispatch. Council contacts are for enquiries until confirmed.';
  }
  return (
    <div className="container section vet-guide">
      <StandardPageHeader
        eyebrow="Animal welfare" eyebrowIcon={<PawPrint aria-hidden="true" />}
        breadcrumbs={[{ label: 'Learn', to: '/learn' }, { label: 'Animal rescue' }]}
        title="Animal shelters and rescue referrals"
        subtitle="Selected Delhi services. This directory cannot dispatch a team, file a complaint or reserve shelter space."
      />
      <aside aria-label="Safe reporting">
        <h2>Found an injured or distressed animal?</h2>
        <p>Stay clear of traffic and give the animal space. Keep children and pets back.
          Leave handling, medication and transport to trained responders. Never chase or corner the animal.</p>
        <p>Call the local rescue service. Describe the animal, visible injuries, hazards, time and last
          safe landmark. Share precise locations privately with responders. Ask for a reference and
          an alternate contact if help is unavailable.</p>
        <p>For wildlife in Delhi, use the Forest Department’s rescue service and avoid direct contact.</p>
        <Citation source={wildlife} />
      </aside>
      <section aria-labelledby="find-help">
        <h2 id="find-help">Find help where the animal was seen</h2>
        <div className="vet-fields">
          <label>Incident area
            <select value={area} onChange={event => setArea(event.target.value)}>
              {Object.entries(areas).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <label>Service
            <select value={type} onChange={event => setType(event.target.value)}>
              <option value="">All services</option>
              {['Rescue', 'Veterinary care', 'Shelter', 'Complaint'].map(value =>
                <option key={value}>{value}</option>)}
            </select>
          </label>
        </div>
        <p role="status">{result}</p>
        <p>If the animal crosses a boundary, update the first team with the new location.
          Ask for a handover and share the reference with the receiving authority.
          A nearby shelter does not establish municipal responsibility.</p>
        {review.length > 0 && <p role="alert">Possible duplicate organisations withheld for review. Contacts and capacities may conflict.</p>}
        {showShelters && (
          <details open>
            <summary>How to read shelter capacity</summary>
            <p>Figures are site limits in the Development Department directory. The Planning
              Department lists a different combined limit for its four recognised cattle shelters.
              Do not add these figures or infer free spaces. Community reports remain unconfirmed.
              Ask the authority to confirm intake before travel.</p>
            <Citation source={scheme} />
          </details>
        )}
        <div className="vet-grid">
          {matches.map(entry => <Listing key={entry.id} entry={entry} />)}
        </div>
      </section>
    </div>
  );
}
