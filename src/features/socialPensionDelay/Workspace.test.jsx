// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Workspace from './Workspace.jsx';
import { STORAGE_KEY } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

function setValue(el, value) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

function findButton(label) {
  return [...container.querySelectorAll('button')].find((btn) =>
    btn.textContent.trim().toLowerCase().includes(label.toLowerCase())
  );
}

beforeEach(() => {
  window.localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Social pension delay workspace UI', () => {
  it('renders clear loading state when isLoading is true', () => {
    act(() => {
      root.render(<Workspace isLoading initialToday="2026-12-26" />);
    });
    const status = container.querySelector('[role="status"][aria-busy="true"]');
    expect(status).toBeTruthy();
    expect(status.textContent).toContain('Loading multi-department social pension');
  });

  it('handles malformed browser storage gracefully with a clear recovery action', () => {
    window.localStorage.setItem(STORAGE_KEY, '{corrupt json');
    act(() => {
      root.render(<Workspace initialToday="2026-12-26" />);
    });
    const alert = container.querySelector('[role="alert"]');
    expect(alert.textContent).toContain('unreadable');
    const clearBtn = findButton('Clear unreadable saved data');
    expect(clearBtn).toBeTruthy();
    act(() => {
      clearBtn.click();
    });
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(container.textContent).toContain('Cleared unreadable saved browser data.');
  });

  it('handles unavailable browser storage without crashing', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('SecurityError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    });
    act(() => {
      root.render(<Workspace initialToday="2026-12-26" />);
    });
    expect(container.querySelector('[role="alert"]').textContent).toContain('Browser storage could not be read');
    expect(container.querySelectorAll('.spd-stage-btn')).toHaveLength(4);
  });

  it('supports keyboard navigation across stages and searchable navigation with empty state recovery', () => {
    act(() => {
      root.render(<Workspace initialToday="2026-12-26" />);
    });

    const stageButtons = [...container.querySelectorAll('.spd-stage-btn')];
    expect(stageButtons).toHaveLength(4);
    expect(stageButtons[0].getAttribute('aria-current')).toBe('step');

    act(() => {
      stageButtons[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(stageButtons[1].getAttribute('aria-current')).toBe('step');

    const searchInput = container.querySelector('#spd-search');
    setValue(searchInput, 'no-such-term-xyz');
    expect(container.textContent).toContain('No stages, actors, document categories');

    const clearSearch = findButton('Clear search');
    act(() => {
      clearSearch.click();
    });
    expect(container.querySelectorAll('.spd-stage-btn')).toHaveLength(4);
  });

  it('enforces privacy-safe input handling and separates personal notes from community observations', () => {
    act(() => {
      root.render(<Workspace initialToday="2026-12-26" />);
    });

    const noteTextarea = container.querySelector('.spd-note-form textarea');
    setValue(noteTextarea, 'Aadhaar 1234 5678 9012 and otp 9988');
    expect(container.querySelector('.spd-note-form [role="alert"]').textContent).toContain('without numbers');
    expect(findButton('Save personal note').disabled).toBe(true);

    setValue(noteTextarea, 'Check with district office on enquiry report');
    act(() => {
      container.querySelector('.spd-note-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('Personal notes (1)');
    expect(container.textContent).toContain('Check with district office on enquiry report');

    const kindSelect = container.querySelector('.spd-note-form select');
    setValue(kindSelect, 'Community observation');
    setValue(noteTextarea, 'Applicants reported long queue on Monday');
    act(() => {
      container.querySelector('.spd-note-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('Community observations (1)');
    expect(container.textContent).toContain('Unverified community report');
  });

  it('supports configurable jurisdiction rules, source flagging, workflow history logging, and exports', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const prevCreate = URL.createObjectURL;
    const prevRevoke = URL.revokeObjectURL;
    const createObjectURL = vi.fn(() => 'blob:mock-url');
    const revokeObjectURL = vi.fn();
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;

    try {
      act(() => {
        root.render(<Workspace initialToday="2026-12-26" />);
      });

      // Configure custom jurisdiction rule and reject bad URL first
      act(() => {
        findButton('Configure jurisdiction rules').click();
      });
      const configForm = container.querySelector('.spd-config-form');
      const urlInput = configForm.querySelectorAll('input[type="url"]')[0];
      const titleInput = configForm.querySelectorAll('input[type="text"]')[2];
      const authorityInput = configForm.querySelectorAll('input[type="text"]')[3];
      setValue(titleInput, 'State Welfare Circular');
      setValue(authorityInput, 'Social Justice Department');
      setValue(urlInput, 'javascript:alert(1)');
      act(() => {
        configForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      });
      expect(configForm.querySelector('[role="alert"]').textContent).toContain('valid http(s) URL');

      setValue(urlInput, 'https://sjsa.maharashtra.gov.in/en/schemes');
      act(() => {
        configForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      });
      expect(container.textContent).toContain('User-configured rule (unverified)');
      expect(container.textContent).toContain('State Welfare Circular');

      // Flag a source unavailable
      act(() => {
        findButton('Flag unavailable or outdated').click();
      });
      const flagInput = container.querySelector('.spd-mini-form input');
      setValue(flagInput, 'Circular link failed to open');
      act(() => {
        container.querySelector('.spd-mini-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      });
      expect(container.textContent).toContain('Flagged / reported source issues (1)');

      // Record status history entry and check checklist progress
      const logForm = container.querySelector('.spd-log-form');
      act(() => {
        logForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      });
      expect(container.textContent).toContain('Chronological status history (1)');

      const checkbox = container.querySelector('.spd-checklist input[type="checkbox"]');
      act(() => {
        checkbox.click();
      });
      expect(container.querySelector('[role="progressbar"]').getAttribute('aria-valuenow')).not.toBe('0');

      // Copy brief & download
      await act(async () => {
        findButton('Copy enquiry brief').click();
      });
      expect(writeText).toHaveBeenCalledTimes(1);
      expect(writeText.mock.calls[0][0]).toContain('Social pension enquiry');

      act(() => {
        findButton('Download checklist (.txt)').click();
        findButton('Export snapshot (.json)').click();
      });
      expect(createObjectURL).toHaveBeenCalledTimes(2);
      expect(clickSpy).toHaveBeenCalledTimes(2);
    } finally {
      clickSpy.mockRestore();
      URL.createObjectURL = prevCreate;
      URL.revokeObjectURL = prevRevoke;
    }
  });
});
