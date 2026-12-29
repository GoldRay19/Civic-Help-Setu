import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LearnRoutes from '../../learn/LearnRoutes.jsx';

describe('emergency restoration route registration', () => {
  it('registers a unique auto-discovered Learn route with an explicit scope summary', async () => {
    const route = (await import('../../learn/routes/district-emergency-public-service-restoration.js')).default[0];
    expect(route.path).toBe('district-emergency-public-service-restoration');
    expect(route.load).toBeTypeOf('function');
    expect(route.summary).toMatch(/unverified restoration claims/);
    const markup = renderToString(
      <MemoryRouter initialEntries={['/learn']}>
        <Routes><Route path="/learn/*" element={<LearnRoutes />} /></Routes>
      </MemoryRouter>,
    );
    expect(markup).toContain('District Emergency Public Service Restoration Dashboard');
  });
});
