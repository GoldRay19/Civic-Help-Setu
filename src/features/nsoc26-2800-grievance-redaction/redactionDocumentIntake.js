export const MAX_TEXT_FILE_BYTES = 1024 * 1024;
export const MAX_SOURCE_TEXT_CHARACTERS = 200000;
export const ACCEPTED_TEXT_FILE_TYPES = Object.freeze(['text/plain']);

export function normalizePortalText(value) {
  return String(value || '')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u0000/g, '')
    .normalize('NFKC');
}

export function validateTextFile(file) {
  if (!file) return { ok: false, error: 'Choose a text file.' };
  const name = String(file.name || '');
  const extensionAllowed = /\.txt$/i.test(name);
  const typeAllowed = ACCEPTED_TEXT_FILE_TYPES.includes(file.type) || file.type === '';
  if (!extensionAllowed || !typeAllowed) return { ok: false, error: 'Only plain-text .txt files are supported. PDF, image and office documents are not inspected.' };
  if (!Number.isFinite(file.size) || file.size <= 0 || file.size > MAX_TEXT_FILE_BYTES) {
    return { ok: false, error: 'Text file must be larger than zero and no more than 1 MB.' };
  }
  return { ok: true };
}

export function validateSourceText(text) {
  const normalized = normalizePortalText(text);
  if (!normalized.trim()) return { ok: false, error: 'Paste or import grievance text before scanning.' };
  if (normalized.length > MAX_SOURCE_TEXT_CHARACTERS) {
    return { ok: false, error: 'Text exceeds the 200,000-character local processing limit.' };
  }
  return { ok: true, text: normalized };
}

export async function readLocalTextFile(file) {
  const validation = validateTextFile(file);
  if (!validation.ok) return validation;
  try {
    const rawText = await file.text();
    const result = validateSourceText(rawText);
    if (!result.ok) return result;
    return {
      ok: true,
      text: result.text,
      intake: {
        sourceType: 'local-text-file',
        mediaType: 'text/plain',
        byteSize: file.size,
        characterCount: result.text.length,
        importedAt: new Date().toISOString(),
        originalFileNameStored: false,
        uploadPerformed: false,
      },
    };
  } catch {
    return { ok: false, error: 'The text file could not be read in this browser.' };
  }
}

export function createPasteIntake(text) {
  const result = validateSourceText(text);
  if (!result.ok) return result;
  return {
    ok: true,
    text: result.text,
    intake: {
      sourceType: 'pasted-text',
      mediaType: 'text/plain',
      byteSize: null,
      characterCount: result.text.length,
      importedAt: new Date().toISOString(),
      originalFileNameStored: false,
      uploadPerformed: false,
    },
  };
}

export function buildFindingContext(text, finding, radius = 32, allFindings = []) {
  const source = normalizePortalText(text);
  if (!finding || finding.start < 0 || finding.end > source.length || finding.end <= finding.start) return null;

  const start = Math.max(0, finding.start - radius);
  const end = Math.min(source.length, finding.end + radius);

  const maskRange = (rangeStart, rangeEnd) => {
    let output = source.slice(rangeStart, rangeEnd);
    const related = (allFindings || [])
      .filter((item) => item.id !== finding.id && item.start >= rangeStart && item.end <= rangeEnd)
      .sort((left, right) => right.start - left.start);
    for (const item of related) {
      const localStart = item.start - rangeStart;
      const localEnd = item.end - rangeStart;
      output = output.slice(0, localStart) + (item.maskedValue || '••••') + output.slice(localEnd);
    }
    return output;
  };

  return {
    before: maskRange(start, finding.start),
    maskedMatch: finding.maskedValue,
    after: maskRange(finding.end, end),
    start,
    end,
  };
}

export function getDocumentIntakeLimitations() {
  return [
    'Only plain-text .txt files and pasted text are supported.',
    'PDF, image, scan, spreadsheet and office-document attachments are not inspected.',
    'The browser does not perform OCR or upload source text to a remote model.',
    'Imported text is normalized before scanning; review the normalized source before redacting.',
    'Large files are limited to 1 MB and 200,000 characters for predictable local processing.',
  ];
}
