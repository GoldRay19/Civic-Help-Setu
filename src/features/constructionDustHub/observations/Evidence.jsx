import { useEffect, useRef, useState } from 'react';
import {
  isJpegBytes, isPngBytes, MAX_EVIDENCE_IMAGE_BYTES, METADATA_REMOVAL_STATUS,
  stripImageMetadata,
} from '../../../utils/imageMetadataStripper.js';
import { REDACTION_CHECKLIST_ITEMS } from '../privacy.js';

async function cleanPhoto(file) {
  if (!file.size || file.size > MAX_EVIDENCE_IMAGE_BYTES) return null;
  const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const supported = (file.type === 'image/jpeg' && isJpegBytes(header)) ||
    (file.type === 'image/png' && isPngBytes(header));
  if (!supported) return null;

  // Require a fresh rendering. Never use a partial binary cleanup or the original as a fallback.
  const result = await stripImageMetadata(file);
  if (!result.ok || result.status !== METADATA_REMOVAL_STATUS.STRIPPED_VIA_CANVAS) return null;
  return new Blob([result.bytes], { type: result.mimeType });
}

function Preview({ photo, remove }) {
  const preview = useRef(null);
  const [reviewed, setReviewed] = useState(false);
  useEffect(() => {
    const href = URL.createObjectURL(photo);
    preview.current.src = href;
    return () => URL.revokeObjectURL(href);
  }, [photo]);
  return <>
    <p>Original metadata and filename removed. Check the image itself for faces, signs, reflections and identifying views.</p>
    <img ref={preview} alt="Cleaned observation for your private visual review"/>
    <label className="dust-check"><input type="checkbox" checked={reviewed} onChange={e => setReviewed(e.target.checked)}/>
      I reviewed the pixels and want a separate local copy.</label>
    <div className="dust-btn-row">
      {reviewed && <button className="dust-btn" type="button" onClick={() => {
        const link = document.createElement('a');
        link.href = preview.current.src;
        link.download = photo.type === 'image/png' ? 'observation.png' : 'observation.jpg';
        link.click();
      }}>Download cleaned photo</button>}
      <button className="dust-btn" type="button" onClick={remove}>Remove photo</button>
    </div>
  </>;
}

export default function Evidence({ photo, onChange }) {
  const [checks, setChecks] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const ready = REDACTION_CHECKLIST_ITEMS.every(({ key }) => checks[key]);

  async function select(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !ready || busy) return;
    setBusy(true);
    setError(false);
    try {
      const clean = await cleanPhoto(file);
      if (!clean) setError(true);
      else onChange(clean);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return <details open={photo ? true : undefined}>
    <summary>Optional photo · local processing only</summary>
    <p>Skip photos if there is any risk of retaliation. Stay in a public area. Never enter a site, approach vehicles or confront anyone. Crop or obscure identifying details before selecting a file.</p>
    <p>No upload. Only the cleaned copy stays in this page until removed or cleared. The original remains on your device. A view can reveal your location even after metadata removal.</p>
    {photo ? <Preview photo={photo} remove={() => { setChecks({}); onChange(null); }}/> :
      <fieldset className="dust-fieldset" disabled={busy}>
        <legend>Confirm all four checks to choose a photo</legend>
        {REDACTION_CHECKLIST_ITEMS.map(({ key, label }) =>
          <label key={key} className="dust-check"><input type="checkbox" checked={!!checks[key]}
            onChange={e => setChecks({ ...checks, [key]: e.target.checked })}/>{label}</label>)}
        <label>Redacted JPEG or PNG, up to 5 MB
          <input disabled={!ready} type="file" accept="image/jpeg,image/png" onChange={select}/>
        </label>
      </fieldset>}
    <div role="status">{busy && 'Removing photo metadata…'}</div>
    {error && <p role="alert">Could not safely process this image. No photo attached. Try a smaller JPEG or PNG, or continue with text only.</p>}
  </details>;
}
