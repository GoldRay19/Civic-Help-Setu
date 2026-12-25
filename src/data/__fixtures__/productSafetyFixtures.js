/**
 * @file productSafetyFixtures.js
 * @description Deterministic test fixtures (binary JPEG/PNG/PDF bytes, sample intakes,
 * chronologies, PII payloads, and source governance items) for Issue #4902.
 */

export function makeMinimalJpegWithExifGps() {
  // SOI + APP1 Exif GPS + SOF0 + SOS + EOI
  const exifHeader = [
    0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // Exif\0\0
    0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, // MM TIFF header
    0x00, 0x01, // 1 IFD entry
    0x88, 0x25, 0x00, 0x04, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x1a, // GPSInfo tag 0x8825
    0x00, 0x00, 0x00, 0x00,
  ];
  const app1Len = exifHeader.length + 2;
  return Uint8Array.from([
    0xff, 0xd8, // SOI
    0xff, 0xe1, (app1Len >> 8) & 0xff, app1Len & 0xff, ...exifHeader,
    0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01, 0x11, 0x00, // SOF0
    0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x00, // SOS
    0xff, 0xd9, // EOI
  ]);
}

export function makeSpoofedHtmlAsPng() {
  return new TextEncoder().encode('<!DOCTYPE html><html><script>alert(1)</script></html>');
}

export function makeMinimalValidPdfWithInfo() {
  return new TextEncoder().encode(
    '%PDF-1.4\n' +
      '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n' +
      '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n' +
      '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >> endobj\n' +
      '4 0 obj << /Author (Asha Citizen) /Producer (Phone Scanner) >> endobj\n' +
      'trailer << /Root 1 0 R /Info 4 0 R >>\n%%EOF\n'
  );
}

export function createSampleIntake(overrides = {}) {
  return {
    productCategory: 'electrical_appliances',
    issueType: 'thermal_electrical_hazard',
    jurisdiction: 'Maharashtra',
    isECommerce: true,
    manufacturerContacted: false,
    productBrand: 'SampleCo',
    modelNumber: 'SH-RH2000',
    certificationMark: 'CM/L-1234567',
    batchCode: 'B26-NOV',
    mfgOrExpiryDate: '2026-11',
    purchaseDate: '2026-12-01',
    sellerOrPlatform: 'SampleMart Retail Online',
    maskedOrderRef: 'ORD-****8821',
    incidentDate: '2026-12-18',
    observedDefect: 'Smoke and scorching smell near power plug collar after 10 minutes of indoor use.',
    completedChecklistIds: [
      'model_identifier',
      'certification_mark',
      'batch_lot_serial',
      'mfg_expiry_dates',
      'purchase_invoice_masked',
      'seller_platform_details',
      'incident_timestamp',
      'observed_defect_factual',
    ],
    ...overrides,
  };
}

export function createSampleChronology() {
  return [
    {
      id: 'chr-1',
      occurredAt: '2026-12-01',
      eventType: 'purchase',
      channel: 'SampleMart Online',
      summary: 'Purchased room heater SH-RH2000 batch B26-NOV with invoice ending 8821.',
      evidenceRef: 'Invoice mask #8821',
    },
    {
      id: 'chr-2',
      occurredAt: '2026-12-18',
      eventType: 'defect_observed',
      channel: 'Home living room',
      summary: 'Observed smoke and scorching odour near plug base after 10 minutes.',
      evidenceRef: 'Label photo IMG_01',
    },
    {
      id: 'chr-3',
      occurredAt: '2026-12-19',
      eventType: 'safety_containment',
      channel: 'Wall MCB isolated',
      summary: 'Unplugged unit after switching off MCB and preserved unit intact in box.',
      evidenceRef: 'Boxed sample',
    },
  ];
}
