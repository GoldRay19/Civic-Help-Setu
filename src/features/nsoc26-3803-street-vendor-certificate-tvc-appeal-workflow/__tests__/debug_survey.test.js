// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { maskSurveyIdField } from '../caseEngine.js';

describe('Survey debug', () => {
  it('test maskSurveyIdField', () => {
    const result = maskSurveyIdField('SRV-2026-001');
    console.log('maskSurveyIdField("SRV-2026-001"):', result);
    
    const result2 = maskSurveyIdField('GRV-12345');
    console.log('maskSurveyIdField("GRV-12345"):', result2);
    
    const result3 = maskSurveyIdField('TKN-abc');
    console.log('maskSurveyIdField("TKN-abc"):', result3);
    
    const result4 = maskSurveyIdField('');
    console.log('maskSurveyIdField(""):', result4);
    
    const result5 = maskSurveyIdField(undefined);
    console.log('maskSurveyIdField(undefined):', result5);
    
    const result6 = maskSurveyIdField(null);
    console.log('maskSurveyIdField(null):', result6);
  });
});
