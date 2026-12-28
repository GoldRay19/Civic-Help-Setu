import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../../context/AuthContext';
import QueueWaitForecastDashboard from './QueueWaitForecastDashboard';

describe('queue wait forecast dashboard integration', () => {
  it('renders the advisory queue dashboard and its privacy boundaries', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <QueueWaitForecastDashboard />
      </AuthProvider>,
    );
    expect(html).toContain('Public-service queue wait-time forecast');
    expect(html).toContain('Forecasts never control the queue');
    expect(html).toContain('Appointment priority');
    expect(html).toContain('Do not enter token numbers');
    expect(html).toContain('Load demonstration data');
  });

  it('includes aggregate observations, freshness and uncertainty controls', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <QueueWaitForecastDashboard />
      </AuthProvider>,
    );
    expect(html).toContain('Add a 15-minute observation');
    expect(html).toContain('Maximum source age');
    expect(html).toContain('Observation quality');
    expect(html).toContain('Uncertainty');
    expect(html).toContain('Export CSV');
  });

  it('renders independent baseline calibration metrics', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <QueueWaitForecastDashboard />
      </AuthProvider>,
    );
    expect(html).toContain('Evaluate against independently observed waits');
    expect(html).toContain('Actual wait samples in minutes');
    expect(html).toContain('Mean absolute error');
    expect(html).toContain('Median absolute error');
    expect(html).toContain('Within 10 minutes');
  });

  it('exposes manual corrections as pending supervisor review rather than automatic changes', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <QueueWaitForecastDashboard />
      </AuthProvider>,
    );
    expect(html).toContain('Propose a wait-time correction');
    expect(html).toContain('Submit for supervisor review');
    expect(html).toContain('not active until a supervisor approves');
  });

  it('registers the dashboard in the auto-discovered Learn route registry', () => {
    const registry = readFileSync(new URL('../../learn/routes/public-service-queue-wait-time-forecast.js', import.meta.url), 'utf8');
    expect(registry).toContain("path: 'public-service-queue-wait-time-forecast'");
    expect(registry).toContain("import('../../features/nsoc26-2770-queue-forecast/QueueWaitForecastDashboard.jsx')");
  });
});
