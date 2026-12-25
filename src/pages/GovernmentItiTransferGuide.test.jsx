import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import GovernmentItiTransferGuide from './GovernmentItiTransferGuide';

describe('GovernmentItiTransferGuide', () => {
  it('renders the guide workflow, privacy safeguards and source-state feedback', () => {
    const html = renderToStaticMarkup(<GovernmentItiTransferGuide />);
    expect(html).toContain("Government ITI Trade Change and Institute Transfer Procedure Guide");
    expect(html).toContain('Who makes the decision?');
    expect(html).toContain('Preparation checklist');
    expect(html).toContain('Last verified locally: not yet verified');
    expect(html).toContain('never disclose OTPs or passwords');
    expect(html).toContain('role="status"');
  });
});
