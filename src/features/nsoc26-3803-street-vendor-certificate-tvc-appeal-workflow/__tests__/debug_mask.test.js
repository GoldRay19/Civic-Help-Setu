// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { buildMaskedExportPayload, createEmptyRecord } from '../caseEngine.js';

describe('Mask debug', () => {
  it('debug masking', () => {
    const record = {
      ...createEmptyRecord(),
      identityRef: '1234 5678 9012',
      bankAccountRef: '391045672819',
      ifscRef: 'SBIN0004321',
      phoneRef: '9876501234',
      emailRef: 'test@example.org',
    };
    const payload = buildMaskedExportPayload(record);
    const { maskedFields, caseRecord } = payload;
    console.log('maskedFields:', maskedFields);
    console.log('caseRecord.identityRef:', caseRecord.identityRef);
    console.log('caseRecord.bankAccountRef:', caseRecord.bankAccountRef);
    console.log('caseRecord.ifscRef:', caseRecord.ifscRef);
    console.log('caseRecord.upiRef:', caseRecord.upiRef);
    console.log('caseRecord.phoneRef:', caseRecord.phoneRef);
    console.log('caseRecord.emailRef:', caseRecord.emailRef);
    expect(maskedFields).toContain('identityRef');
    expect(maskedFields).toContain('bankAccountRef');
    expect(maskedFields).toContain('ifscRef');
    expect(maskedFields).toContain('upiRef');
    expect(maskedFields).toContain('phoneRef');
    expect(maskedFields).toContain('emailRef');
  });
});
