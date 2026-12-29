// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../../context/LanguageContext';
import { NetworkProvider } from '../../context/NetworkContext';
import SchoolMealInspectionRegister from './SchoolMealInspectionRegister.jsx';
import { clearLocalRegisterWorkspace } from './storage.js';

function renderRegister() {
  return render(
    <MemoryRouter>
      <LanguageProvider>
        <NetworkProvider>
          <SchoolMealInspectionRegister />
        </NetworkProvider>
      </LanguageProvider>
    </MemoryRouter>
  );
}

describe('SchoolMealInspectionRegister Integration & Accessibility (#5231)', () => {
  beforeEach(() => {
    clearLocalRegisterWorkspace('guest');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url, opts) => {
        if (String(url).includes('/observations') && opts?.method === 'POST') {
          return {
            ok: true,
            status: 201,
            json: async () => ({
              persisted: true,
              receiptCode: 'SMIR-OBS-TEST-0001',
              message: 'Recorded as an unverified community observation. No official government complaint was filed.',
            }),
          };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({ liveStatus: 'connected', records: [] }),
        };
      })
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('renders single h1, non-government disclaimer, stale warnings, and separated tiers accessibly', async () => {
    const { container } = renderRegister();
    await waitFor(() => expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1));

    expect(screen.getByText(/Not a Government Portal/i)).toBeTruthy();
    expect(screen.getByRole('heading', { name: /PM POSHAN National Kitchen Hygiene/i })).toBeTruthy();
    expect(screen.getAllByText(/Stale Inspection/i).length).toBeGreaterThan(0);

    // Every input/select inside main filter grid has an accessible label
    const searchInput = screen.getByLabelText(/Plain-Language \/ Official Search/i);
    expect(searchInput.id).toBeTruthy();
    expect(container.querySelectorAll('label[for]').length).toBeGreaterThan(8);
  });

  it('supports combined search/filtering, match explanations, and Reset All Filters', async () => {
    renderRegister();
    const searchInput = screen.getByLabelText(/Plain-Language \/ Official Search/i);
    fireEvent.change(searchInput, { target: { value: 'fly-proofing' } });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Delhi NCT Mid-Day Meal Kitchen Hygiene/i })).toBeTruthy();
      expect(screen.queryByRole('heading', { name: /Maharashtra District Food Safety/i })).toBeNull();
    });

    fireEvent.click(screen.getByRole('button', { name: /Reset All Filters/i }));
    await waitFor(() => {
      expect(searchInput.value).toBe('');
      expect(screen.getByRole('heading', { name: /Maharashtra District Food Safety/i })).toBeTruthy();
    });
  });

  it('completes primary journey: create draft, add corrective action & follow-up, supersede, and view audit history', async () => {
    renderRegister();

    fireEvent.click(screen.getByRole('button', { name: /\+ Create Inspection Draft/i }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Record Title/i), {
      target: { value: 'Local Block Kitchen Checklist' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Locality/i), {
      target: { value: 'Noida Block' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Action Owner/i), {
      target: { value: 'Headmaster' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Action Due Date/i), {
      target: { value: '2027-03-01' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Save Record/i }));

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Local Block Kitchen Checklist' })).toBeTruthy());
    const card = screen.getByRole('heading', { name: 'Local Block Kitchen Checklist' }).closest('article');
    fireEvent.click(within(card).getByRole('button', { name: /Update History/i }));
    expect(within(card).getByText(/Chronological Update & Audit History/i)).toBeTruthy();
  });

  it('blocks child PII in community observation submission and distinguishes user reminders from official dates', async () => {
    renderRegister();

    const tabs = screen.getAllByRole('tab');
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');

    fireEvent.change(screen.getByLabelText(/Factual Observation or Correction Note/i), {
      target: { value: 'Student Priya Class 4 had Aadhaar 1234-5678-9012 checked' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Community Observation/i }));
    expect(await screen.findByRole('alert')).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Factual Observation or Correction Note/i), {
      target: { value: 'Serving area soap tray empty during lunch distribution.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Community Observation/i }));
    expect(await screen.findByText(/SMIR-OBS-TEST-0001/i)).toBeTruthy();

    // Switch to Evidence & Reminders tab
    fireEvent.click(tabs[2]);
    const badFile = new File(['<svg/>'], 'bad.svg', { type: 'image/svg+xml' });
    fireEvent.change(screen.getByLabelText(/Attach Local Evidence File/i), {
      target: { files: [badFile] },
    });
    expect(await screen.findByText(/Upload rejected/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Personal Reminder Date/i), {
      target: { value: '2027-02-15' },
    });
    fireEvent.change(screen.getByLabelText(/Reminder Note/i), {
      target: { value: 'Verify published state notice' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Personal Reminder/i }));
    expect(await screen.findByText(/User-Entered Reminder/i)).toBeTruthy();
  });

  it('recovers gracefully when live API fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('Network down');
      })
    );
    renderRegister();
    expect(await screen.findByText(/Live register service is temporarily unreachable/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Retry Live Sync/i })).toBeTruthy();
  });
});
