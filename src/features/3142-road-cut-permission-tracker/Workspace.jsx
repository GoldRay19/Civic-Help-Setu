import React, { useMemo, useState } from 'react';

import './workspace.css';

import {
  buildPermitRecord,
  buildDefectRecord,
  getProgress,
  matchesQuery,
  validatePermitDateRange,
  validateRestorationDeadline,
  formatDate,
  isPermitExpired,
  isDefectOverdue,
  searchPermits,
  searchDefects,
  addPermit,
  addDefect,
  getPermit,
  getDefect,
  areas,
  authorities,
} from './engine.js';

const cfg = {
  title: 'Road-Cut Permission and Post-Utility Excavation Restoration Tracker',
  summary:
    'Public register of road-cut permits, utility owner, permitted stretch, restoration deadline, inspection and defect-liability period. Residents can submit location-bounded post-restoration defect observations.',
  tasks: [
    {
      id: 'authority',
      label: 'Identify the road authority',
      detail: 'Confirm whether the road is municipal, panchayat, State PWD, national highway or another agency\'s asset.',
    },
    {
      id: 'permit',
      label: 'Record a new road-cut permit',
      detail: 'Enter permit ID, road segment, utility purpose, issuing authority and validity period.',
    },
    {
      id: 'defect',
      label: 'Submit a post-restoration defect observation',
      detail: 'Report a location-bounded defect after restoration, linked to the originating permit.',
    },
    {
      id: 'track',
      label: 'Track unresolved restoration defects',
      detail: 'View defects separately from original excavation records, with inspection outcomes and liability tracking.',
    },
  ],
  prompts: [
    'Who owns and maintains this road segment?',
    'Which authority issues road-cutting permission?',
    'What is the permit validity period and restoration deadline?',
    'What restoration specification and inspection process apply?',
    'Who is responsible if the reinstated surface fails or damages nearby access?',
  ],
  verify: [
    'Road-owning authority (municipal body, PWD, NHAI or panchayat)',
    'Official road-cutting permit / work-order register',
    'Relevant utility provider\'s coordination and restoration conditions',
    'Road authority\'s public works and grievance portal',
  ],
};

export default function Workspace() {
  const [q, Sq] = useState(''),
    [done, Sd] = useState([]),
    [road, Sr] = useState(''),
    [owner, So] = useState('Not identified'),
    [utility, Su] = useState(''),
    [validityStart, Sv] = useState(''),
    [validityEnd, Sw] = useState(''),
    [notes, Sn] = useState(''),
    [defectDesc, Sddef] = useState(''),
    [restorationDeadline, Srestore] = useState(''),
    [inspectionOutcome, Sinsp] = useState('pending'),
    [msg, Sm] = useState('');

  useEffect(() => {}, []);

  const p = getProgress(cfg.tasks, done);
  const permits = useMemo(() => searchPermits(undefined, undefined, q), [q]);
  const defects = useMemo(() => searchDefects(undefined, undefined, q), [q]);
  const items = useMemo(() => cfg.tasks.filter(x => matchesQuery(x, q)), [q]);

  const toggle = id => Sd(v => v.includes(id) ? v.filter(x => x !== id) : [...v, id]);

  function download() {
    const record = buildPermitRecord({
      permitId: road || 'UNKNOWN',
      roadSegment: road || 'Not provided',
      utilityPurpose: utility || 'Not specified',
      issuingAuthority: owner || 'Not identified',
      validityStart: validityStart || '',
      validityEnd: validityEnd || '',
      notes: notes || '',
      completed: cfg.tasks.filter(x => done.includes(x.id)).map(x => x.label),
    });
    const u = window.URL.createObjectURL(
      new Blob([record], { type: 'text/plain;charset=utf-8' })
    );
    const a = document.createElement('a');
    a.href = u;
    a.download = 'road-cut-permit-enquiry.txt';
    a.click();
    window.URL.revokeObjectURL(u);
    Sm('Road-cut permit enquiry note downloaded.');
  }

  function addNewPermit() {
    try {
      const permitData = {
        permitId: 'PERMIT-' + Date.now(),
        roadSegment: road || 'Not provided',
        utilityPurpose: utility || 'Not specified',
        issuingAuthority: owner || 'Not identified',
        validityStart: validityStart || '',
        validityEnd: validityEnd || '',
      };
      const permit = addPermit(permitData);
      Sr(permit.roadSegment);
      So(permit.issuingAuthority);
      Sv(permit.validityStart);
      Sw(permit.validityEnd);
      Sn('Permit recorded successfully.');
      Sm('Permit recorded for ' + permit.roadSegment + '.');
    } catch (e) {
      Sm('Error: ' + e.message);
    }
  }

  function addNewDefect() {
    try {
      const defectData = {
        defectId: 'DEFECT-' + Date.now(),
        permitId: road || '',
        roadSegment: road || 'Not provided',
        defectDescription: defectDesc || 'No description',
        reportedDate: new Date().toISOString().slice(0, 10),
        restorationDeadline: restorationDeadline || '',
        inspectionOutcome: 'pending',
      };
      const defect = addDefect(defectData);
      Sddef('');
      Srestore('');
      Sinsp('pending');
      Sn('Defect recorded successfully for ' + defect.roadSegment + '.');
      Sm('Defect linked to road segment ' + defect.roadSegment + '.');
    } catch (e) {
      Sm('Error: ' + e.message);
    }
  }

  function clearForm() {
    Sr('');
    So('Not identified');
    Su('');
    Sv('');
    Sw('');
    Sn('');
    Sddef('');
    Srestore('');
    Sinsp('pending');
    Sm('Form cleared.');
  }

  return (
    <main className="cg-page">
      <header className="cg-hero">
        <span className="cg-kicker">Public works</span>
        <h1>{cfg.title}</h1>
        <p>{cfg.summary}</p>
      </header>

      <div className="cg-progress">
        <div>
          <span>Progress</span>
          <b>{p.completed}/{p.total} · {p.percent}%</b>
        </div>
      </div>

      <div className="cg-grid">
        <section className="cg-main">
          <article className="cg-card">
            <span className="cg-kicker">01</span>
            <h2>Permission checklist</h2>
            <input className="cg-search" value={q} onChange={e => Sq(e.target.value)} placeholder="Search…" />
            {items.map(x =>
              <label key={x.id}>
                <input type="checkbox" checked={done.includes(x.id)} onChange={() => toggle(x.id)} />
                <span><b>{x.label}</b> {x.detail}</span>
              </label>
            )}
            {!items.length && <p>No matching checks.</p>}
          </article>

          <article className="cg-card">
            <span className="cg-kicker">02</span>
            <h2>Authority questions</h2>
            <ul>{cfg.prompts.map(x => <li key={x}>{x}</li>)}</ul>
          </article>

          <article className="cg-card">
            <span className="cg-kicker">03</span>
            <h2>Permit worksheet</h2>
            <div className="cg-fields">
              <label>Road: <input value={road} onChange={e => Sr(e.target.value)} maxLength={160} /></label>
              <label>Authority:
                <select value={owner} onChange={e => So(e.target.value)}>
                  <option>Not identified</option>
                  <option>Municipal body</option>
                  <option>State PWD</option>
                  <option>National highway authority</option>
                  <option>Panchayat</option>
                  <option>Other</option>
                </select>
              </label>
              <label>Utility: <select value={utility} onChange={e => Su(e.target.value)}>
                <option>Not specified</option>
                <option>Water</option>
                <option>Sewer</option>
                <option>Electricity</option>
                <option>Telecom</option>
                <option>Other</option>
              </select></label>
              <label>Valid from: <input type="date" value={validityStart} onChange={e => Sv(e.target.value)} /></label>
              <label>Valid until: <input type="date" value={validityEnd} onChange={e => Sw(e.target.value)} /></label>
              <label>Notes:
                <textarea value={notes} onChange={e => Sn(e.target.value)} maxLength={900} />
              </label>
            </div>
            <div className="cg-actions">
              <button onClick={addNewPermit}>Record Permit</button>
              <button onClick={clearForm}>Clear</button>
            </div>
            <p>{msg || 'Enter road details.'}</p>
          </article>

          <article className="cg-card">
            <span className="cg-kicker">04</span>
            <h2>Permit Registry</h2>
            <p>Permits: {permits.length}</p>
            {permits.length > 0 ? (
              <ul>
                {permits.slice(0, 20).map(perm => (
                  <li key={perm.permitId}>
                    {perm.permitId} • {perm.roadSegment} • {perm.utilityPurpose} • {perm.issuingAuthority}
                  </li>
                ))}
              </ul>
            ) : (
              <p>No permits yet.</p>
            )}
          </article>
        </section>

        <aside className="cg-side">
          <article className="cg-card">
            <span className="cg-kicker">05</span>
            <h2>Defect Observations</h2>
            <p>Defects: {defects.length}</p>
            {defects.length > 0 ? (
              <ul>
                {defects.slice(0, 20).map(d => (
                  <li key={d.defectId}>
                    {d.defectId} • {d.roadSegment} • {d.inspectionOutcome}
                  </li>
                ))}
              </ul>
            ) : (
              <p>No defects yet.</p>
            )}
          </article>

          <article className="cg-card">
            <span className="cg-kicker">06</span>
            <h2>Report Defect</h2>
            <p>Road: {road || 'Not specified'}</p>
            <div className="cg-fields">
              <label>Description: <textarea value={defectDesc} onChange={e => Sddef(e.target.value)} maxLength={500} /></label>
              <label>Deadline: <input type="date" value={restorationDeadline} onChange={e => Srestore(e.target.value)} /></label>
              <label>Outcome:
                <select value={inspectionOutcome} onChange={e => Sinsp(e.target.value)}>
                  <option>pending</option>
                  <option>passed</option>
                  <option>failed</option>
                </select>
              </label>
            </div>
            <div className="cg-actions">
              <button onClick={addNewDefect}>Submit</button>
              <button onClick={clearForm}>Clear</button>
            </div>
          </article>

          <article className="cg-card">
            <h2>Unresolved</h2>
            {defects.filter(d => d.inspectionOutcome === 'pending').length > 0 && (
              <p>{defects.filter(d => d.inspectionOutcome === 'pending').length} pending</p>
            )}
            {defects.filter(d => d.inspectionOutcome === 'failed').length > 0 && (
              <p style="color:red">{defects.filter(d => d.inspectionOutcome === 'failed').length} failed</p>
            )}
          </article>
        </aside>
      </div>

      <footer>
        <p>Sources: {cfg.verify.join(', ')}</p>
        <p>Defects tracked separately from original excavations. No private details published.</p>
      </footer>
    </main>
  );
}