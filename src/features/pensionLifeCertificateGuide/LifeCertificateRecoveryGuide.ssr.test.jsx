import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import routes from '../../learn/routes/pension-life-certificate-recovery-guide.js';
import LifeCertificateRecoveryGuide from './LifeCertificateRecoveryGuide.jsx';

describe('LifeCertificateRecoveryGuide SSR and route registry', () => {
  it('exposes a valid learn route definition without leading slash', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('pension-life-certificate-recovery-guide');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(typeof routes[0].load).toBe('function');
    expect(routes[0].title.length).toBeGreaterThan(10);
  });

  it('renders semantic landmarks, notices, provenance, assisted options, and separate deceased-pensioner guidance', () => {
    const html = renderToStaticMarkup(<LifeCertificateRecoveryGuide />);

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('class="plcr-skip-link"');
    expect(html).toContain('id="plcr-main"');
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('Large Text Mode');
    expect(html).toContain('Print Instructions');
    expect(html).toContain('cannot guarantee uninterrupted pension payment');
    expect(html).toContain('Zero Biometrics / Zero Credentials Policy');
    expect(html).toContain('Central-Administered Pension');
    expect(html).toContain('State / UT-Administered Pension');
    expect(html).toContain('Employer / Statutory Fund-Administered Pension');
    expect(html).toContain('Process Differences: Central vs. State/UT vs. Employer');
    expect(html).toContain('Cross-Channel Submission Comparison Matrix');
    expect(html).toContain('Assisted Service');
    expect(html).toContain('PSB Alliance Doorstep Banking');
    expect(html).toContain('Last verified:');
    expect(html).toContain('https://cpao.nic.in');
    expect(html).toContain('https://sparsh.defencepension.gov.in');
    expect(html).toContain('https://www.epfindia.gov.in');
    expect(html).toContain('https://epfigms.gov.in/');
    expect(html).toContain('https://www.doorsteppsba.com/');
    expect(html).toContain('Separate Guidance: Deceased Pensioner Cases');
    expect(html).toContain('Do not submit a life certificate');
    expect(html).toContain('Escalation Route for Non-Updated Status');
    expect(html).toContain('Authentication failure');
    expect(html).toContain('Offline submission');
    expect(html).toContain('Delayed status sync');
    expect(html).toContain('Authority change / migration');
    expect(html).toContain('Separate deceased-pensioner guidance');
  });
});
