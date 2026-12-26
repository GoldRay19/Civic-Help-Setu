// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { buildMaskedExportPayload } from '../caseEngine.js';

describe('Bank debug 2', () => {
  it('test bank account masking with full fields', () => {
    const payload = buildMaskedExportPayload({
      ...require('../caseEngine.js').createEmptyRecord(),
      identityRef: '1234 5678 9012',
      bankAccountRef: '391045672819',
      ifscRef: 'SBIN0004321',
      upiRef: 'user@okbank',
      phoneRef: '9876501234',
      emailRef: 'test@example.org',
    });
    const { maskedFields, caseRecord } = payload;
    console.log('maskedFields:', maskedFields);
    console.log('typeof caseRecord.bankAccountRef:', typeof caseRecord.bankAccountRef);
    console.log('caseRecord.bankAccountRef:', caseRecord.bankAccountRef);
    // Check if it's undefined
    if (caseRecord.bankAccountRef === undefined) {
      console.log('bankAccountRef IS undefined');
    } else {
      console.log('bankAccountRef is NOT undefined, value:', caseRecord.bankAccountRef);
    }
  });
});
