// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import routes from '../../learn/routes/apprenticeship-dispute-workspace';
import { blankDraft, documentCategories } from './workspaceModel';

let root;
const authState = vi.hoisted(() => ({ user: null, getSessionToken: null }));

vi.mock('../../context/AuthContext', () => ({
  useOptionalAuth: () => authState,
}));

afterEach(() => {
  if (root) act(() => root.unmount());
  authState.user = null;
  authState.getSessionToken = null;
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

async function mountWorkspace(fetcher) {
  vi.stubGlobal('fetch', fetcher);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const { default: Workspace } = await routes[0].load();
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <Workspace />
      </MemoryRouter>,
    );
  });
  return host;
}

function setValue(element, value, eventName = 'change') {
  act(() => {
    const prototype = Object.getPrototypeOf(element);
    const descriptor = Object.getOwnPropertyDescriptor(prototype, 'value');
    if (descriptor?.set) descriptor.set.call(element, value);
    else element.value = value;
    element.dispatchEvent(new Event(eventName, { bubbles: true }));
    if (eventName === 'input') {
      element.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
}

function findButton(host, text) {
  return [...host.querySelectorAll('button')].find((btn) => btn.textContent.trim() === text);
}

it('shows loading state initially and transitions to unavailable-source state on fetch error', async () => {
  let rejectFetch;
  const pendingFetch = new Promise((_, reject) => {
    rejectFetch = reject;
  });
  vi.stubGlobal('fetch', () => pendingFetch);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);

  const { default: Workspace } = await routes[0].load();
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);

  await act(async () => {
    root.render(
      <MemoryRouter>
        <Workspace />
      </MemoryRouter>,
    );
  });

  expect(host.querySelector('[aria-busy="true"]').textContent).toContain('Loading');

  await act(async () => {
    rejectFetch(new Error('offline'));
  });

  expect(host.querySelector('[role="alert"]').textContent).toContain('unavailable');
});

it('separates official disclosures, observations, and private notes with accessible controls and filters', async () => {
  const fetcher = vi.fn(async () => ({
    ok: true,
    json: async () => ({
      'in-stipend-notice': { state: 'approved', revision: 1, reason: null },
      'mh-rdsde-authority': { state: 'pending', revision: 1, reason: 'Broken link' },
    }),
  }));

  const host = await mountWorkspace(fetcher);
  expect(host.textContent).toContain('Partial review data');

  // Verify accessible labels exist for all filter controls
  for (const field of host.querySelectorAll('select, input[type="search"]')) {
    expect(field.labels.length).toBeGreaterThan(0);
  }

  // Verify distinct layers
  expect(host.querySelectorAll('[data-layer="official-disclosure"]').length).toBeGreaterThan(0);

  // Empty search state
  const searchInput = host.querySelector('input[type="search"]');
  setValue(searchInput, 'zzzznonexistentterm', 'input');
  expect(host.textContent).toContain('No matching records');

  act(() => findButton(host, 'Clear all filters').click());
  expect(host.querySelectorAll('article').length).toBeGreaterThanOrEqual(10);

  // Unavailable jurisdiction state
  const jurisdictionSelect = host.querySelector('select');
  setValue(jurisdictionSelect, 'unavailable');
  expect(host.textContent).toContain('Unavailable jurisdiction source');
  expect(host.textContent).toContain('Do not reuse another state');

  // Select covered jurisdiction to enable observations, status history, and private notes
  setValue(jurisdictionSelect, 'MH');
  expect(host.querySelector('[data-layer="resident-observations"]')).not.toBeNull();
  expect(host.querySelector('[data-layer="status-history"]')).not.toBeNull();
  expect(host.querySelector('[data-layer="private-notes"]')).not.toBeNull();
  expect(host.textContent).toContain('Maharashtra guidance overview');
});

it('enforces privacy checks, workflow status history, review-gated export, and sanitized JSON import', async () => {
  const host = await mountWorkspace(vi.fn(async () => ({ ok: false })));
  const jurisdictionSelect = host.querySelector('select');
  setValue(jurisdictionSelect, 'TN');

  const downloadBtn = findButton(host, 'Download TXT summary');
  const printBtn = findButton(host, 'Print checklist');
  expect(downloadBtn.disabled).toBe(true);
  expect(printBtn.disabled).toBe(true);

  // Add a status history event
  const eventInput = host.querySelector('.appdis-history-form input[type="text"]');
  setValue(eventInput, 'Sent written stipend clarification request', 'input');
  await act(async () => {
    host.querySelector('.appdis-history-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  expect(host.querySelector('.appdis-timeline').textContent).toContain('Sent written stipend clarification request');

  // Inject sensitive data in private notes -> export must stay locked and alert shown
  const privateTextarea = host.querySelector('[data-layer="private-notes"] textarea');
  setValue(privateTextarea, 'My OTP is 998877', 'input');
  expect(privateTextarea.getAttribute('aria-invalid')).toBe('true');
  expect(host.querySelector('[data-layer="private-notes"] [role="alert"]').textContent).toContain('OTP');
  expect(host.querySelector('[data-layer="private-notes"] [role="alert"]').textContent).not.toContain('998877');

  const reviewCheckbox = host.querySelector('.appdis-review-gate input[type="checkbox"]');
  expect(reviewCheckbox.disabled).toBe(true);

  // Fix note -> review gate enables -> editing revokes approval
  setValue(privateTextarea, 'Kept written attendance notes locally.', 'input');
  expect(privateTextarea.getAttribute('aria-invalid')).toBe('false');
  expect(reviewCheckbox.disabled).toBe(false);

  act(() => reviewCheckbox.click());
  expect(downloadBtn.disabled).toBe(false);
  expect(printBtn.disabled).toBe(false);

  // Edit checklist document checkbox -> revokes review confirmation
  const docCheckbox = host.querySelector('.appdis-fieldset input[type="checkbox"]');
  act(() => docCheckbox.click());
  expect(downloadBtn.disabled).toBe(true);

  // Import JSON with untrusted link -> stripped safely
  const fileInput = host.querySelector('input[type="file"]');
  const importFile = {
    name: 'backup.json',
    size: 700,
    type: 'application/json',
    text: async () =>
      JSON.stringify({
        ...blankDraft,
        jurisdiction: 'TN',
        documents: [documentCategories[0]],
        officialReferences: ['https://untrusted.example.com'],
        approved: true,
      }),
  };
  Object.defineProperty(fileInput, 'files', { value: [importFile] });
  await act(async () => {
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));
  });
  expect(host.querySelector('.appdis-preview').textContent).not.toContain('untrusted.example.com');
  expect(host.querySelector('.appdis-preview').textContent).toContain(`[x] ${documentCategories[0]}`);
  expect(downloadBtn.disabled).toBe(true);
});

it('submits correction reports without personal notes and shows admin review queue toggle only for admins', async () => {
  const fetcher = vi.fn(async (_url, options) => {
    if (options?.method === 'POST') {
      return { ok: true, status: 200, json: async () => ({}) };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        'in-contract-record': { state: 'approved', revision: 0, reason: null },
        'mh-rdsde-authority': { state: 'pending', revision: 1, reason: 'Broken link' },
      }),
    };
  });

  authState.user = { id: 'admin-1', role: 'admin' };
  authState.getSessionToken = async () => 'fake-token';

  const host = await mountWorkspace(fetcher);
  const queueToggle = [...host.querySelectorAll('label')].find((lbl) =>
    lbl.textContent.includes('review queue'),
  );
  expect(queueToggle).toBeDefined();

  // Filter to review queue only -> shows the single pending record
  act(() => queueToggle.querySelector('input').click());
  expect(host.querySelectorAll('article')).toHaveLength(1);
  expect(host.querySelector('article').getAttribute('data-source-id')).toBe('mh-rdsde-authority');

  // Switch back to guest and verify correction report sends only structured fields
  act(() => root.unmount());
  authState.user = null;
  authState.getSessionToken = null;
  fetcher.mockClear();

  const guestHost = await mountWorkspace(fetcher);
  const firstForm = guestHost.querySelector('.appdis-correction-form');
  await act(async () => {
    firstForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });

  const postCall = fetcher.mock.calls.find(([, opts]) => opts?.method === 'POST');
  expect(postCall).toBeDefined();
  const payload = JSON.parse(postCall[1].body);
  expect(Object.keys(payload).sort()).toEqual(['action', 'id', 'reason', 'revision']);
  expect(payload.action).toBe('report');
});
