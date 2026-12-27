// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import RoadExcavationExplorer from './RoadExcavationExplorer.jsx';
import { clearAllExplorerStorage } from './storage.js';

describe('RoadExcavationExplorer interactive UI & accessibility (#6109)', () => {
  beforeEach(() => {
    clearAllExplorerStorage();
  });

  afterEach(() => {
    cleanup();
    clearAllExplorerStorage();
  });

  it('auto-registers under /learn/road-excavation-utility-restoration-explorer', async () => {
    render(
      <MemoryRouter initialEntries={['/learn/road-excavation-utility-restoration-explorer']}>
        <Routes>
          <Route path="/learn/*" element={<LearnRoutes />} />
        </Routes>
      </MemoryRouter>,
    );

    const heading = await screen.findByRole('heading', {
      level: 1,
      name: /Road Excavation Permission & Utility Restoration Coordination Explorer/i,
    });
    expect(heading).toBeTruthy();
  });

  it('supports keyboard tab navigation, tier separation, citizen journey redaction, and review workflow', () => {
    render(
      <MemoryRouter>
        <RoadExcavationExplorer initialAsOf="2026-12-27T12:00:00Z" />
      </MemoryRouter>,
    );

    // Filter to stale records
    fireEvent.change(screen.getByLabelText(/Verification & Source Health/i), {
      target: { value: 'stale' },
    });
    expect(screen.getByText(/State Highway Road-Cut Restoration Circular/i)).toBeTruthy();

    // Reset filters
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));

    // Keyboard tab navigation: Permits -> Jurisdiction Rules (5 Tiers)
    const permitsTab = screen.getByRole('tab', { name: /Permits & Coordination/i });
    fireEvent.keyDown(permitsTab, { key: 'ArrowRight' });
    expect(
      screen.getByRole('heading', { name: /Separate Rule Tiers/i }),
    ).toBeTruthy();

    // Open Citizen Journey & test user-entered chronology PII redaction
    fireEvent.click(screen.getByRole('tab', { name: /Citizen Journey & Evidence/i }));
    fireEvent.click(screen.getByRole('button', { name: /Next step/i }));
    fireEvent.click(screen.getByRole('button', { name: /Next step/i }));
    fireEvent.click(screen.getByRole('button', { name: /Next step/i }));
    fireEvent.change(screen.getByLabelText(/Factual note/i), {
      target: { value: 'Trench open; contact 9876543210' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add to chronology/i }));
    expect(screen.getByText(/User-Entered · Not Official/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-PHONE\]/)).toBeTruthy();

    // Open Review Queue & run validated sample ingestion as editor
    fireEvent.click(screen.getByRole('tab', { name: /Review Queue & Audit Log/i }));
    fireEvent.change(screen.getByLabelText(/Role Preview/i), {
      target: { value: 'editor' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Run validated sample ingestion batch/i }));
    expect(screen.getByText(/Last Ingestion Batch Summary/i)).toBeTruthy();
    expect(screen.getByText(/Hash chain: VALID/i)).toBeTruthy();
  });

  it('supports simulated error & retry state and language/low-bandwidth toggles', () => {
    render(
      <MemoryRouter>
        <RoadExcavationExplorer initialAsOf="2026-12-27T12:00:00Z" initialSimulatedState="error" />
      </MemoryRouter>,
    );
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Retry/i })).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByText(/हिन्दी अनुवाद अनौपचारिक सहायता सारांश है/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /लो-बैंडविड्थ दृश्य/i }));
    expect(screen.getByText(/सामान्य दृश्य/i)).toBeTruthy();
  });
});
