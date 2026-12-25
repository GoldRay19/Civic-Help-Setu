// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { maskUpi, maskBankAccount, maskIfsc, maskSensitiveText } from '../caseEngine.js';
import { createEmptyRecord } from '../caseEngine.js';

describe('Mask debug', () => {
  it('test maskUpi', () => {
    console.log('maskUpi("test@example.org"):', maskUpi('test@example.org'));
    console.log('maskUpi("9876501234@upi"):', maskUpi('9876501234@upi'));
    console.log('maskUpi("user@okbank"):', maskUpi('user@okbank'));
  });
  
  it('test maskBankAccount', () => {
    console.log('maskBankAccount("391045672819"):', maskBankAccount('391045672819'));
  });
  
  it('test maskIfsc', () => {
    console.log('maskIfsc("SBIN0004321"):', maskIfsc('SBIN0004321'));
  });
  
  it('test full payload', () => {
    const record = {
      ...createEmptyRecord(),
      identityRef: '1234 5678 9012',
      bankAccountRef: '391045672819',
      ifscRef: 'SBIN0004321',
      phoneRef: '9876501234',
      emailRef: 'test@example.org',
      upiRef: 'user@okbank',  // Added this
    };
    const payload = require('../caseEngine.js').buildMaskedExportPayload(record);
    const { maskedFields, caseRecord } = payload;
    console.log('maskedFields:', maskedFields);
    console.log('caseRecord.upiRef:', caseRecord.upiRef);
  });
});
