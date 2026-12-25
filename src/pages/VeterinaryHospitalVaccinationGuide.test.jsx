import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import VeterinaryHospitalVaccinationGuide from './VeterinaryHospitalVaccinationGuide';

describe('VeterinaryHospitalVaccinationGuide', () => {
  it('renders the guide workflow, privacy safeguards and source-state feedback', () => {
    const html = renderToStaticMarkup(<VeterinaryHospitalVaccinationGuide />);
    expect(html).toContain("Public Veterinary Hospital Service and Livestock Vaccination Camp Enquiry Guide");
    expect(html).toContain('Who makes the decision?');
    expect(html).toContain('Preparation checklist');
    expect(html).toContain('Last verified locally: not yet verified');
    expect(html).toContain('never disclose OTPs or passwords');
    expect(html).toContain('role="status"');
  });
});
