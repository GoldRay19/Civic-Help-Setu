import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CalendarClock, ExternalLink, FileImage, FileText, Info, ShieldCheck, TreeDeciduous } from 'lucide-react';
import {
  amendTreeNotice,
  createObjectionDraft,
  createTreeNotice,
  findTreeNoticeConflicts,
  getAttachmentPrivacyNotice,
  getDeadlineState,
  getTreeCitizenParticipationNotice,
  getTreeJurisdictionProfile,
  getTreeJurisdictionSourceState,
  TREE_JURISDICTION_PROFILES,
  TREE_STATES_AND_UTS,
  readTreeWorkspace,
  validateAttachmentFile,
  writeTreeWorkspace,
} from './treeFellingNoticeService';
import './TreeFellingNoticeGuide.css';

function Field({ label, children }) {
  return <label className="tng-field"><span>{label}</span>{children}</label>;
}

async function sanitizeImageToPng(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 3000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Image processing is unavailable in this browser.');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((result) => result ? resolve(result) : reject(new Error('The image could not be re-encoded.')), 'image/png');
  });
  return blob;
}

function NoticeForm({ onSave, onCancel }) {
  const [state, setState] = useState('Delhi');
  const [localAuthority, setLocalAuthority] = useState('');
  const [applicationReference, setApplicationReference] = useState('');
  const [treeDescription, setTreeDescription] = useState('');
  const [locationDescription, setLocationDescription] = useState('');
  const [objectionDeadline, setObjectionDeadline] = useState('');
  const [purpose, setPurpose] = useState('');
  const [authority, setAuthority] = useState('');
  const [url, setUrl] = useState('');
  const [publishedAt, setPublishedAt] = useState('');
  const [checkedAt, setCheckedAt] = useState('');
  const [error, setError] = useState('');
  const submit = (event) => {
    event.preventDefault();
    const result = createTreeNotice({
      jurisdiction: state + ' — ' + localAuthority, applicationReference, treeDescription, locationDescription,
      objectionDeadline, purpose,
      source: { authority, url, publishedAt, checkedAt },
    });
    if (!result.ok) { setError(result.errors.join(' ')); return; }
    onSave(result.notice);
  };
  return (
    <form className="tng-form" onSubmit={submit}>
      <div className="tng-heading"><div><small>Public notice record</small><h3>Add tree-felling permission notice</h3></div><button type="button" className="tng-secondary" onClick={onCancel}>Close</button></div>
      <p className="tng-warning">Use the public notice or official application record. Do not enter private resident names or exact home addresses.</p>
      <div className="tng-form-grid">
        <Field label="State / Union Territory"><select value={state} onChange={(event) => setState(event.target.value)}>{TREE_STATES_AND_UTS.map((item) => <option key={item}>{item}</option>)}</select></Field>
        <Field label="Local authority / district / ward"><input value={localAuthority} onChange={(event) => setLocalAuthority(event.target.value)} maxLength={120} required/></Field>
        <Field label="Application / notice reference"><input value={applicationReference} onChange={(event) => setApplicationReference(event.target.value)} maxLength={100} required/></Field>
        <Field label="Tree description"><input value={treeDescription} onChange={(event) => setTreeDescription(event.target.value)} maxLength={300} required placeholder="Species / count if stated in notice"/></Field>
        <Field label="Public location description"><input value={locationDescription} onChange={(event) => setLocationDescription(event.target.value)} maxLength={240} required placeholder="Park / public road / ward"/></Field>
        <Field label="Objection deadline"><input type="date" value={objectionDeadline} onChange={(event) => setObjectionDeadline(event.target.value)} required/></Field>
        <Field label="Stated purpose (optional)"><input value={purpose} onChange={(event) => setPurpose(event.target.value)} maxLength={300}/></Field>
      </div>
      <h4>Official source</h4>
      <div className="tng-form-grid">
        <Field label="Permission authority"><input value={authority} onChange={(event) => setAuthority(event.target.value)} maxLength={120} required/></Field>
        <Field label="Official notice / rule URL"><input type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://" required/></Field>
        <Field label="Notice publication date"><input type="date" value={publishedAt} onChange={(event) => setPublishedAt(event.target.value)} required/></Field>
        <Field label="Source last checked"><input type="date" value={checkedAt} onChange={(event) => setCheckedAt(event.target.value)} required/></Field>
      </div>
      {error && <p className="tng-error" role="alert">{error}</p>}
      <button type="submit">Save notice record</button>
    </form>
  );
}

export default function TreeFellingNoticeGuide() {
  const [workspace, setWorkspace] = useState(() => readTreeWorkspace());
  const [panel, setPanel] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [amendedDeadline, setAmendedDeadline] = useState('');
  const [amendmentReason, setAmendmentReason] = useState('');
  const [observations, setObservations] = useState('');
  const [assumptions, setAssumptions] = useState('');
  const [requestedAction, setRequestedAction] = useState('');
  const [draft, setDraft] = useState(null);
  const [attachment, setAttachment] = useState(null);
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedState, setSelectedState] = useState('Delhi');
  const [error, setError] = useState('');
  const selected = workspace.notices.find((item) => item.id === selectedId) || null;
  const conflicts = useMemo(() => findTreeNoticeConflicts(workspace.notices), [workspace.notices]);
  const deadline = selected ? getDeadlineState(selected.objectionDeadline) : null;
  const jurisdictionProfile = getTreeJurisdictionProfile(selectedState);
  const jurisdictionSourceState = getTreeJurisdictionSourceState(jurisdictionProfile);

  useEffect(() => () => {
    if (attachmentUrl) URL.revokeObjectURL(attachmentUrl);
  }, [attachmentUrl]);

  const persist = (next, message) => {
    setWorkspace(next);
    const result = writeTreeWorkspace(next);
    setError(result.ok ? '' : result.message);
    setNotice(message);
  };

  const saveNotice = (record) => {
    persist({ ...workspace, notices: [record, ...workspace.notices] }, 'Notice saved locally as a community-entered record pending review.');
    setSelectedId(record.id);
    setPanel('');
  };

  const saveAmendment = (event) => {
    event.preventDefault();
    const result = amendTreeNotice(selected, { objectionDeadline: amendedDeadline, reason: amendmentReason });
    if (!result.ok) { setError(result.error); return; }
    persist({ ...workspace, notices: workspace.notices.map((item) => item.id === selectedId ? result.notice : item) }, 'Notice amendment saved as a new revision; the prior deadline is retained in history.');
    setAmendmentReason('');
  };

  const buildDraft = (event) => {
    event.preventDefault();
    const result = createObjectionDraft({ noticeId: selectedId, observations, assumptions, requestedAction });
    if (!result.ok) { setError(result.error); return; }
    setDraft(result.draft);
    setError('');
    setNotice('Factual objection draft prepared. It has not been submitted to the authority.');
  };

  const addAttachment = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    const valid = validateAttachmentFile(file);
    if (!valid.ok) { setError(valid.error); return; }
    try {
      const blob = await sanitizeImageToPng(file);
      if (attachmentUrl) URL.revokeObjectURL(attachmentUrl);
      setAttachment({ blob, name: file.name.replace(/\.[^.]+$/, '') + '-metadata-stripped.png', size: blob.size });
      setAttachmentUrl(URL.createObjectURL(blob));
      setError('');
      setNotice('Image re-encoded as PNG. Embedded metadata is not retained. The image remains in page memory only.');
    } catch (processingError) {
      setError(processingError.message || 'The image could not be sanitized.');
    }
  };

  const downloadAttachment = () => {
    if (!attachment) return;
    const url = URL.createObjectURL(attachment.blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = attachment.name;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const copyDraft = async () => {
    if (!draft) return;
    const text = [
      'Subject: Objection / request for clarification regarding tree-felling notice ' + selected?.applicationReference,
      '',
      'Jurisdiction: ' + selected?.jurisdiction,
      'Notice authority: ' + selected?.source.authority,
      'Application / notice reference: ' + selected?.applicationReference,
      'Factual observations:',
      draft.observations,
      '',
      'Assumptions / matters requiring confirmation:',
      draft.assumptions || 'None stated.',
      '',
      'Requested action / clarification:',
      draft.requestedAction,
      '',
      'Official notice source: ' + selected?.source.url,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setNotice('Objection draft copied. Submit it through the authority’s official process before the deadline.');
    } catch {
      setError('Clipboard access is unavailable. Copy the draft text manually.');
    }
  };

  return (
    <main className="tng-page">
      <header className="tng-hero"><small>NSOC26 · Urban tree protection</small><h1>Urban Tree-Felling Permission Notice and Citizen Objection Preparation Guide</h1><p>Understand the notice authority, application reference and objection deadline, then prepare a factual response.</p><div className="tng-warning"><AlertCircle size={18} aria-hidden="true"/><span>Only selected State profiles are source-backed below; other State / UT routes remain unverified. No complete live notice database is connected, so an empty notice list does not mean that no permission exists.</span></div></header>

      <section className="tng-panel" aria-labelledby="tng-jurisdiction-title">
        <div className="tng-heading"><div><small>State / UT law and local authority</small><h2 id="tng-jurisdiction-title">Jurisdiction-specific permission, objection and appeal routes</h2></div><TreeDeciduous size={22} aria-hidden="true"/></div>
        <Field label="Select State / Union Territory"><select value={selectedState} onChange={(event) => setSelectedState(event.target.value)}>{TREE_STATES_AND_UTS.map((item) => <option key={item}>{item}</option>)}</select></Field>
        <div className="tng-jurisdiction-status"><strong>{jurisdictionProfile.statute}</strong><span>{jurisdictionSourceState.label}</span></div>
        <p><strong>Responsible authority:</strong> {jurisdictionProfile.authority}</p>
        <p><strong>Permission process:</strong> {jurisdictionProfile.permissionRoute}</p>
        <p><strong>Citizen objection / participation:</strong> {getTreeCitizenParticipationNotice(selectedState)}</p>
        <p><strong>Appeal route:</strong> {jurisdictionProfile.appealRoute}</p>
        <p><strong>Evidence to preserve:</strong> {jurisdictionProfile.evidenceRoute}</p>
        <p className="tng-warning">{jurisdictionProfile.caution}</p>
        <div className="tng-source-links">{jurisdictionProfile.sources.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.title} <ExternalLink size={12} aria-hidden="true"/></a>)}</div>
        <h3>Verified jurisdiction profiles</h3>
        <div className="tng-profile-grid">{TREE_JURISDICTION_PROFILES.map((profile) => <article key={profile.state}>
          <strong>{profile.state}</strong><small>{profile.statute}</small>
          <p><b>Objection:</b> {getTreeCitizenParticipationNotice(profile.state)}</p>
          <p><b>Appeal:</b> {profile.appealRoute}</p>
        </article>)}</div>
      </section>

      <section className="tng-panel" aria-labelledby="tng-citizen-prep-title">
        <div className="tng-heading"><div><small>Citizen participation</small><h2 id="tng-citizen-prep-title">Prepare a factual objection or request for clarification</h2></div><FileText size={20} aria-hidden="true"/></div>
        <ul className="tng-guidance-list">
          <li>Describe only what you personally observed or what the official notice states; separate assumptions and questions.</li>
          <li>Ask for the permission order, tree inventory, species / girth, site plan, inspection report and compensatory-plantation conditions where relevant.</li>
          <li>Check whether the actual notice invites public comments and note its exact deadline. Do not assume a public objection period from another State.</li>
          <li>Submit through the official Tree Officer / Tree Authority channel and retain the acknowledgement. The guide does not submit objections automatically.</li>
          <li>Appeal limitation periods are different from public-objection windows. Read the order and current statute before filing.</li>
        </ul>
        <p className="tng-warning">Do not enter private resident names, phone numbers, identity numbers or exact home addresses in public objection text. Use a public location description and only necessary evidence.</p>
      </section>

      <section className="tng-panel" aria-labelledby="tng-notices-title"><div className="tng-heading"><div><small>Source-linked notice records</small><h2 id="tng-notices-title">Tree-felling notices</h2></div><button type="button" onClick={() => setPanel('add')}><TreeDeciduous size={15} aria-hidden="true"/> Add notice</button></div>{workspace.notices.length ? <div className="tng-notice-list">{workspace.notices.map((item) => { const due = getDeadlineState(item.objectionDeadline); return <button type="button" key={item.id} className={selectedId === item.id ? 'is-selected' : ''} onClick={() => { setSelectedId(item.id); setDraft(null); }}><strong>{item.applicationReference}</strong><span>{item.treeDescription} · {item.jurisdiction}</span><small>{due.label} · revision {item.revision}</small></button>; })}</div> : <p className="tng-empty">No public notices loaded. Check the local tree authority / municipal notice board; do not assume that no permission exists.</p>}{conflicts.length > 0 && <p className="tng-conflict" role="status"><AlertCircle size={16} aria-hidden="true"/> {conflicts.length} source conflict(s) found for repeated application references. Verify amendments with the issuing authority.</p>}</section>

      {panel === 'add' && <section className="tng-panel"><NoticeForm onSave={saveNotice} onCancel={() => setPanel('')}/></section>}

      {selected && <section className="tng-panel" aria-labelledby="tng-selected-title"><div className="tng-heading"><div><small>Notice detail · revision {selected.revision}</small><h2 id="tng-selected-title">{selected.applicationReference}</h2><p>{selected.treeDescription} · {selected.locationDescription}</p></div><span className={`tng-deadline tng-deadline--${deadline.status}`}>{deadline.label}</span></div><p className="tng-muted">{selected.jurisdiction} · Authority: {selected.source.authority}</p><a href={selected.source.url} target="_blank" rel="noreferrer">Open official notice / rule <ExternalLink size={13} aria-hidden="true"/></a><p><strong>Stated purpose:</strong> {selected.purpose || 'Not stated in entered record'}</p><p><strong>Objection deadline:</strong> {selected.objectionDeadline}</p>
        <form className="tng-form" onSubmit={saveAmendment}><h3>Record an amendment</h3><div className="tng-form-grid"><Field label="Amended objection deadline"><input type="date" value={amendedDeadline} onChange={(event) => setAmendedDeadline(event.target.value)}/></Field><Field label="Amendment reason / reference"><input value={amendmentReason} onChange={(event) => setAmendmentReason(event.target.value)} maxLength={240} required/></Field></div><button type="submit" className="tng-secondary">Save notice amendment</button></form>
        {selected.amendmentHistory.length > 0 && <details className="tng-history"><summary>{selected.amendmentHistory.length} amendment(s) recorded</summary>{selected.amendmentHistory.map((item) => <p key={item.id}>{item.previousDeadline} → {item.nextDeadline} · {item.reason}</p>)}</details>}
        <form className="tng-form" onSubmit={buildDraft}><h3>Prepare a factual objection / clarification draft</h3><Field label="Observed facts (max 1,200 characters)"><textarea value={observations} onChange={(event) => setObservations(event.target.value)} maxLength={1200} rows={4} required placeholder="Describe only what you personally observed or what the notice states."/></Field><Field label="Assumptions / facts requiring confirmation (max 500 characters)"><textarea value={assumptions} onChange={(event) => setAssumptions(event.target.value)} maxLength={500} rows={2}/></Field><Field label="Requested action or clarification (max 500 characters)"><textarea value={requestedAction} onChange={(event) => setRequestedAction(event.target.value)} maxLength={500} rows={2} required placeholder="Request access to the permission order or a site inspection."/></Field><button type="submit">Generate objection draft</button></form>
        {draft && <div className="tng-draft"><strong>Draft ready — not submitted</strong><p>Observations and assumptions are kept in separate sections. Check the facts and submit through the authority’s official route before the deadline.</p><button type="button" onClick={copyDraft}>Copy objection draft</button></div>}
        <div className="tng-attachment"><h3><FileImage size={17} aria-hidden="true"/> Optional evidence image</h3><p>{getAttachmentPrivacyNotice()}</p><input type="file" accept="image/jpeg,image/png,image/webp" onChange={addAttachment}/>{attachment && <div className="tng-attachment-preview"><img src={attachmentUrl} alt="Sanitized evidence preview"/><div><strong>{attachment.name}</strong><p>{Math.round(attachment.size / 1024)} KB · PNG re-encoded</p><button type="button" onClick={downloadAttachment}>Download sanitized image</button></div></div>}</div>
      </section>}

      {error && <p className="tng-error" role="alert">{error}</p>}{notice && <p className="tng-success" role="status">{notice}</p>}{workspace.error && <p className="tng-error" role="alert">{workspace.error}</p>}
      <footer className="tng-footer"><ShieldCheck size={18} aria-hidden="true"/><p>Permission and objection procedures vary by jurisdiction. Confirm the responsible authority, notice amendments and appeal route. Attachments are sanitized in the browser and are not uploaded.</p></footer>
    </main>
  );
}
