// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import PublicChildcareExplorerPage from './PublicChildcareExplorerPage.jsx';

afterEach(() => {
  cleanup();
});

describe('PublicChildcareExplorerPage (#4900)', () => {
  it('renders accessible main landmark, updates document title, and respects offline override', () => {
    render(<PublicChildcareExplorerPage offline={true} />);

    expect(
      screen.getByRole('main', {
        name: /Public Childcare Service Quality, Capacity and Inspection Record Explorer/i,
      })
    ).toBeTruthy();
    expect(document.title).toMatch(/Public Childcare Service Quality/i);
    expect(screen.getByText(/Offline \/ Low-Bandwidth Snapshot:/i)).toBeTruthy();
  });
});
