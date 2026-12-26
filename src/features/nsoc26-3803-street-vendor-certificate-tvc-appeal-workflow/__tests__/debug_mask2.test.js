// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { buildMaskedExportPayload } from '../caseEngine.js';

describe('Mask debug 2', () => {
  it('test full payload with all fields', () => {
    const payload = buildMaskedExportPayload({
      recordId: 'test-001',
      caseId: 'CASE-001',
      vendorLabel: 'Test Vendor',
      identityRef: '1234 5678 9012',
      phoneRef: '9876501234',
      emailRef: 'test@example.org',
      bankAccountRef: '391045672819',
      ifscRef: 'SBIN0004321',
      upiRef: 'user@okbank',
    });
    const { maskedFields, caseRecord } = payload;
    console.log('maskedFields:', maskedFields);
    console.log('caseRecord.identityRef:', caseRecord.identityRef);
    console.log('caseRecord.bankAccountRef:', caseRecord.bankAccountRef);
    console.log('caseRecord.ifscRef:', caseRecord.ifscRef);
    console.log('caseRecord.upiRef:', caseRecord.upiRef);
    console.log('caseRecord.phoneRef:', caseRecord.phoneRef);
    console.log('caseRecord.emailRef:', caseRecord.emailRef);
  });
});
