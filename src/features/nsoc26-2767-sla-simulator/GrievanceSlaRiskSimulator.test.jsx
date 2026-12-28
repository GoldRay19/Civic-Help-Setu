import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../../context/AuthContext';
import GrievanceSlaRiskSimulator from './GrievanceSlaRiskSimulator';

describe('grievance SLA risk simulator page', () => {
  it('renders the separate official deadline and advisory risk concepts', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <GrievanceSlaRiskSimulator />
      </AuthProvider>,
    );
    expect(html).toContain('Public grievance SLA risk simulator');
    expect(html).toContain('published service deadline');
    expect(html).toContain('Never automate penalties');
    expect(html).toContain('Register the published service deadline');
    expect(html).toContain('Calculate SLA risk');
  });

  it('explains privacy-minimised aggregate inputs and human review', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <GrievanceSlaRiskSimulator />
      </AuthProvider>,
    );
    expect(html).toContain('No complainant name, phone');
    expect(html).toContain('Review queue and correction pathway');
    expect(html).toContain('Request appeal');
    expect(html).toContain('Idempotent outbox');
  });

  it('provides model integrity, evaluation and retention sections', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <GrievanceSlaRiskSimulator />
      </AuthProvider>,
    );
    expect(html).toContain('Verify signed model metadata');
    expect(html).toContain('Brier score');
    expect(html).toContain('Clear all session data');
    expect(html).toContain('Threat model, data flow');
  });

  it('registers the feature in the auto-discovered Learn navigation', () => {
    const registry = readFileSync(new URL('../../learn/routes/grievance-sla-risk-prediction-simulator.js', import.meta.url), 'utf8');
    expect(registry).toContain("path: 'grievance-sla-risk-prediction-simulator'");
    expect(registry).toContain("import('../../features/nsoc26-2767-sla-simulator/GrievanceSlaRiskSimulator.jsx')");
  });
});
