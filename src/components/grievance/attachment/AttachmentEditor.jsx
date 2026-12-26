import { useContext, useEffect, useRef, useState } from 'react';
import { LanguageContext } from '../../../context/LanguageContext';
import { draw, makePreview, readAttachment, removeSelection, validBox } from './redaction';
import './editor.css';

const fallback = (_, label) => label;

function ImageEditor({ bitmap, boxes, change, pending, setPending, fail }) {
  const canvas = useRef(null);
  const origin = useRef(null);
  const [coords, setCoords] = useState(['', '', '', '']);
  const { width, height } = bitmap;
  const valid = coords.every(v => v !== '') && validBox(coords.map(Number), width, height);

  useEffect(() => {
    try { draw(canvas.current, bitmap, boxes); }
    catch { fail('Image display failed. Clear the attachment and try another file.'); }
  }, [bitmap, boxes, fail]);

  function point(event) {
    const rect = canvas.current.getBoundingClientRect();
    const x = (event.clientX - rect.left) * width / rect.width;
    const y = (event.clientY - rect.top) * height / rect.height;
    return [Math.max(0, Math.min(x, width)), Math.max(0, Math.min(y, height))];
  }
  function select(event) {
    if (!origin.current || !event.isPrimary) return;
    const [a, b] = origin.current;
    const [x, y] = point(event);
    const left = Math.floor(Math.min(a, x));
    const top = Math.floor(Math.min(b, y));
    setCoords([left, top, Math.ceil(Math.max(a, x)) - left, Math.ceil(Math.max(b, y)) - top].map(String));
    setPending(true);
  }
  function reset() {
    setCoords(['', '', '', '']);
    setPending(false);
  }
  return <>
    <p>Drag over private details or enter pixel coordinates from the top left. Cover faces, signatures, codes and surrounding edges. Apply each box before previewing. No automatic image detection.</p>
    <div className="redact-frame">
      <canvas ref={canvas} aria-label="Working image with applied black boxes"
        onPointerDown={event => {
          if (!event.isPrimary) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          origin.current = point(event);
        }}
        onPointerMove={select}
        onPointerCancel={() => { origin.current = null; }}
        onPointerUp={event => { if (event.isPrimary) { select(event); origin.current = null; } }} />
      {valid && <span aria-hidden="true" style={{
        left: coords[0] / width * 100 + '%', top: coords[1] / height * 100 + '%',
        width: coords[2] / width * 100 + '%', height: coords[3] / height * 100 + '%',
      }} />}
    </div>
    <fieldset>
      <legend>Box position · image {width} × {height} pixels</legend>
      <div className="redact-fields">{['Left', 'Top', 'Width', 'Height'].map((label, index) =>
        <label key={label}>{label}<input type="number" min={index < 2 ? 0 : 1}
          max={index % 2 ? height : width} value={coords[index]} onChange={e => {
            setCoords(coords.map((n, i) => i === index ? e.target.value : n));
            setPending(true);
          }} /></label>)}</div>
      {pending && <p role="status">{valid ? 'Selection pending. Apply it to remove pixels.' : 'Enter a non-empty box inside the image.'}</p>}
      <div className="redact-actions">
        <button className="btn" disabled={!valid} onClick={() => { change([...boxes, coords.map(Number)]); reset(); }}>Apply box</button>
        <button className="btn" disabled={!pending} onClick={reset}>Cancel selection</button>
        <button className="btn" disabled={!boxes.length} onClick={() => change(boxes.slice(0, -1))}>Undo last box</button>
      </div>
    </fieldset>
  </>;
}

function Preview({ preview, back, record }) {
  const [approved, setApproved] = useState(false);
  const { url, text, image } = preview;
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const [ready, setReady] = useState(!image);
  const [error, setError] = useState(false);

  function download() {
    if (!ready || error || !approved || !url) return;
    const link = document.createElement('a');
    link.href = url;
    link.download = 'grievance-redacted.' + (image ? 'png' : 'txt');
    try { link.click(); } catch { setError(true); return; }
    setApproved(false);
    record('Download requested');
  }
  return <>
    <h4 tabIndex={-1} ref={heading}>3. Inspect the export copy</h4>
    {error ? <p role="alert">Preview failed. Return to editing and try again.</p> :
      image ? <img src={url} alt="Flattened PNG export preview" onLoad={() => setReady(true)} onError={() => setError(true)} /> :
        <pre>{text}</pre>}
    <p>Zoom in or read the entire copy. Check names, addresses and indirect clues. An edited copy may still identify someone. Keep the original separately.</p>
    <label><input type="checkbox" disabled={!ready || error} checked={approved}
      onChange={e => setApproved(e.target.checked)} /> I reviewed this exact copy and want to download it.</label>
    <div className="redact-actions">
      <button className="btn" onClick={back}>Return to editing</button>
      <button className="btn" disabled={!ready || error || !approved} onClick={download}>Download redacted copy</button>
    </div>
  </>;
}

export default function AttachmentEditor({ onHistory }) {
  const t = useContext(LanguageContext)?.t || fallback;
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener('offline', update);
    window.addEventListener('online', update);
    return () => {
      window.removeEventListener('offline', update);
      window.removeEventListener('online', update);
    };
  }, []);
  const [item, setItem] = useState(null);
  const [boxes, setBoxes] = useState([]);
  const [pending, setPending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const bitmap = useRef(null);
  const previewUrl = useRef(null);
  const editor = useRef(null);
  const count = item?.kind === 'text' ? item.count : boxes.length;
  function discardPreview() {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = null;
    setPreview(null);
  }

  useEffect(() => () => {
    generation.current++;
    bitmap.current?.close();
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
  }, []);

  function clear() {
    generation.current++;
    bitmap.current?.close();
    bitmap.current = null;
    setItem(null);
    discardPreview();
    setBusy(false);
    setBoxes([]);
    setPending(false);
    setError('');
    onHistory(null);
  }

  async function open(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    clear();
    const id = generation.current;
    setBusy(true);
    try {
      const next = await readAttachment(file);
      if (generation.current !== id) { next.bitmap?.close(); return; }
      bitmap.current = next.bitmap;
      setItem(next);
      onHistory('Attachment opened locally');
    } catch {
      if (generation.current === id) setError('Cannot open this file. Check format, size and dimensions, then choose another copy.');
    } finally { if (generation.current === id) setBusy(false); }
  }

  async function prepare() {
    if (!count || pending || busy) return;
    const id = generation.current;
    setBusy(true);
    setError('');
    try {
      const copy = await makePreview(item, boxes);
      if (generation.current !== id) return;
      const image = copy.type === 'image/png';
      const text = image ? '' : await copy.text();
      if (generation.current !== id) return;
      previewUrl.current = URL.createObjectURL(copy);
      setPreview({ url: previewUrl.current, image, text });
      onHistory('Preview created');
    } catch {
      if (generation.current === id) setError('Cannot build preview. Check for remaining identifiers or try another file.');
    } finally { if (generation.current === id) setBusy(false); }
  }

  function remove() {
    const { selectionStart, selectionEnd } = editor.current;
    try {
      const text = removeSelection(item.text, selectionStart, selectionEnd);
      setItem({ ...item, text, count: item.count + 1 });
      setError('');
    } catch { setError('Select the private text first. Use Shift and the arrow keys to select with a keyboard.'); }
  }

  return <section className="attachment-editor" aria-labelledby="attachment-title" data-private="true" translate="no">
    <h3 id="attachment-title">{t('grievance.redaction.title', 'Redact a grievance attachment')}</h3>
    <p>Work on a copy. This editor keeps the file in memory only. Nothing is uploaded, submitted or added to the organizer. Clear or leave to discard changes. Downloads remain on your device.</p>
    {offline && <p role="status">Offline. Local editing and downloads still work. Reconnect to check the official portal.</p>}
    {!item && <label>1. Choose a local attachment
      <input type="file" accept=".txt,.jpg,.jpeg,.png" disabled={busy} onChange={open} />
    </label>}
    {!item && <p>UTF-8 text up to 64 KiB or PNG/JPEG up to 5 MiB, 12 megapixels and 8192 pixels per side. Images export as one flattened PNG. PDF and office documents are unsupported.</p>}
    <p role="status">{busy ? 'Processing on this device…' : item ? count + ' removals applied' : 'No attachment loaded.'}</p>
    {error && <p role="alert">{error}</p>}
    {preview ? <Preview preview={preview} record={onHistory} back={discardPreview} /> :
      item && <fieldset disabled={busy}>
        <legend>2. Remove identifying details</legend>
        {item.kind === 'text' ? <>
          <p>Common ID, phone, account and email patterns are replaced with placeholders. Detection can miss details. Select remaining private text and remove it manually.</p>
          <label>Working text
            <textarea ref={editor} readOnly autoFocus spellCheck={false} autoComplete="off" value={item.text} />
          </label>
          <button className="btn" onClick={remove}>Remove selected text</button>
        </> : <ImageEditor bitmap={item.bitmap} boxes={boxes} change={setBoxes} pending={pending} setPending={setPending} fail={setError} />}
        <button className="btn" disabled={!count || pending} onClick={prepare}>Preview redacted copy</button>
      </fieldset>}
    {(item || busy) && <button className="btn" onClick={clear}>Clear attachment</button>}
  </section>;
}
