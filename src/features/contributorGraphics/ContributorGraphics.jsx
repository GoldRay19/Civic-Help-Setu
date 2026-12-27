import { useRef, useState, useEffect } from 'react';
import Artwork from './artwork';
import {
  lookup,
  sizes,
  achievements,
  displayName,
  disclaimer,
  fresh,
  lifetime,
  profile,
} from './records';
import './graphics.css';

async function png(svg) {
  const url = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(svg)], {
      type: 'image/svg+xml;charset=utf-8',
    }),
  );
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext('2d').drawImage(image, 0, 0);
    return await new Promise((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject()), 'image/png'),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
function Studio({ record }) {
  const svg = useRef(null);
  const [expired, expire] = useState(!fresh(record));
  const [value, rename] = useState('');
  const [privacy, share] = useState('none');
  const [format, resize] = useState('card');
  const [dark, theme] = useState(true);
  const [initials, toggle] = useState(false);
  const [selection, choose] = useState(0);
  const [message, say] = useState('');
  useEffect(() => {
    const timer = setTimeout(
      () => expire(true),
      Math.max(0, record.checked + lifetime - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [record]);
  const choices = achievements(record);
  const item = choices[selection];
  const identity = profile(record.login, privacy);
  const name = displayName(value);
  const date = new Date(record.checked).toISOString().slice(0, 10);
  const description = [
    'Civic Help Setu',
    item.type,
    name,
    identity,
    item.title,
    'Public activity checked ' + date,
    item.link,
    disclaimer,
  ]
    .filter(Boolean)
    .join(' · ');
  async function download() {
    say('Preparing PNG…');
    try {
      const file = await png(svg.current);
      if (!svg.current || !fresh(record)) {
        expire(true);
        return;
      }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = 'civic-help-setu-' + format + '.png';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      say('PNG ready. Use the text description when sharing.');
    } catch {
      say(
        'Could not create the image. Retry in a browser with canvas support.',
      );
    }
  }
  if (expired || !fresh(record))
    return (
      <p role="alert">
        Activity check expired. Check public activity again before exporting.
      </p>
    );
  return (
    <>
      <p>
        Only confirmed options appear. Rank uses GitHub’s first 100 project
        contributors, with equal counts tied. First Voyage requires a merged PR.
        Certificates express community thanks only.
      </p>
      <label>
        Display name
        <input
          autoComplete="off"
          value={value}
          onChange={(e) => rename(e.target.value)}
          placeholder="Name to show"
        />
      </label>
      {!name && (
        <p role="status">
          Enter a name up to 80 characters. Leave out job titles and official
          claims.
        </p>
      )}
      <label>
        Recognition
        <select
          value={selection}
          onChange={(e) => choose(Number(e.target.value))}
        >
          {choices.map((c, i) => (
            <option value={i} key={c.title}>
              {c.type} — {c.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        Layout
        <select value={format} onChange={(e) => resize(e.target.value)}>
          {Object.entries(sizes).map(([id, [w, h]]) => (
            <option key={id} value={id}>
              {id} · {w} × {h}
            </option>
          ))}
        </select>
      </label>
      <label>
        Public profile
        <select value={privacy} onChange={(e) => share(e.target.value)}>
          <option value="none">Omit handle and profile</option>
          <option value="handle">Show GitHub handle</option>
          <option value="link">Show GitHub profile URL</option>
        </select>
      </label>
      <label>
        <input
          type="checkbox"
          checked={initials}
          onChange={() => toggle(!initials)}
        />{' '}
        Use initials instead of the star
      </label>
      <label>
        <input type="checkbox" checked={dark} onChange={() => theme(!dark)} />{' '}
        Dark background
      </label>
      <p>
        <a href={'https://' + item.link}>Check the public evidence</a>. The
        evidence link may identify a contributor even when the handle is hidden.
        Display names are self-selected.
      </p>
      {name && (
        <>
          <Artwork
            {...{
              name,
              identity,
              format,
              dark,
              initials,
              item,
              date,
              description,
            }}
            svgRef={svg}
          />
          <label>
            Accessible text description
            <textarea readOnly rows={4} value={description} />
          </label>
          <button type="button" onClick={download}>
            Download PNG
          </button>
          <p role="status">{message}</p>
        </>
      )}
    </>
  );
}
export default function ContributorGraphics({ verify = lookup }) {
  const [record, set] = useState(null),
    [busy, wait] = useState(false),
    [error, fail] = useState('');
  async function check(e) {
    e.preventDefault();
    const login = new FormData(e.currentTarget).get('login');
    set(null);
    fail('');
    wait(true);
    try {
      set(await verify(login));
    } catch (err) {
      fail(err.message || 'Lookup failed. Please retry.');
    } finally {
      wait(false);
    }
  }
  return (
    <section className="appreciation" aria-labelledby="appreciation-heading">
      <h2 id="appreciation-heading">Contributor appreciation graphics</h2>
      <p>
        Make a banner, square post or share card from your public work. GitHub
        receives the username for lookup. Your display name and image stay in
        this browser.
      </p>
      <form onSubmit={check}>
        <label>
          Public GitHub username
          <input
            name="login"
            required
            maxLength={39}
            autoComplete="off"
            disabled={busy}
            onChange={() => {
              set(null);
              fail('');
            }}
          />
        </label>
        <button disabled={busy}>
          {busy ? 'Checking…' : 'Check public activity'}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {record && <Studio record={record} />}
    </section>
  );
}
