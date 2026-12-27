// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import NSOC26GuideCatalogue from './NSOC26GuideCatalogue.jsx';

describe('NSOC26 guide catalogue custom workspace integration', () => {
  afterEach(() => cleanup());

  it('loads the #5443 workspace through the existing catalogue route', async () => {
    render(
      <MemoryRouter initialEntries={['/nsoc26-guides/5443']}>
        <Routes>
          <Route path="/nsoc26-guides/:issueId" element={<NSOC26GuideCatalogue />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: 'Service-change notice and objection workspace' })).toBeTruthy();
    expect(screen.getByLabelText('Notice or record title')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Private preparation notes' })).toBeNull();
  });
});
