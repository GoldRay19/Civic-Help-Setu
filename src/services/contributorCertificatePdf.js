/**
 * Dependency-Free Print-Ready PDF 1.4 Certificate Generator (#6556)
 *
 * Produces a valid, vector A4 landscape (842 x 595 pt) PDF using standard PDF
 * built-in fonts and crisp QR vector modules via `qrcode-generator`.
 * - Zero external network requests, zero new npm dependencies
 * - Zero unsafe HTML injection (`dangerouslySetInnerHTML` / `document.write`)
 * - High-contrast print-safe typography for both color and monochrome printers
 * - Privacy-safe: renders only approved public certificate fields
 */

import qrcode from 'qrcode-generator';
import {
  CERTIFICATE_STATUS,
  NON_ACCREDITATION_NOTICE,
  PROJECT_NAME,
  getCertificateTierById
} from './contributorCertificateService.js';

const PAGE_WIDTH = 842; // A4 landscape width in pt
const PAGE_HEIGHT = 595; // A4 landscape height in pt

/**
 * Normalizes text to safe WinAnsi / printable ASCII for built-in PDF fonts
 * and escapes PDF literal string control characters.
 * @param {string} value
 * @returns {string}
 */
export function escapePdfText(value) {
  const sanitized = String(value ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[^\x20-\x7E]/g, '');

  return sanitized
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function hexToRgbTuple(hex, fallback = [0.06, 0.09, 0.16]) {
  const clean = String(hex || '').replace('#', '');
  if (!/^[a-fA-F0-9]{6}$/.test(clean)) return fallback;
  return [
    parseInt(clean.slice(0, 2), 16) / 255,
    parseInt(clean.slice(2, 4), 16) / 255,
    parseInt(clean.slice(4, 6), 16) / 255
  ];
}

function fmt(num) {
  return Number(num).toFixed(3).replace(/\.?0+$/, '');
}

function rgbFill(rgb) {
  return `${fmt(rgb[0])} ${fmt(rgb[1])} ${fmt(rgb[2])} rg`;
}

function rgbStroke(rgb) {
  return `${fmt(rgb[0])} ${fmt(rgb[1])} ${fmt(rgb[2])} RG`;
}

function estimateCenteredX(text, fontSize, charWidthFactor = 0.52) {
  const approxWidth = String(text ?? '').length * fontSize * charWidthFactor;
  return Math.max(48, (PAGE_WIDTH - approxWidth) / 2);
}

function wrapText(text, maxChars) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawQrVectorCommands(url, originX, originY, totalSize) {
  try {
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    const count = qr.getModuleCount();
    const cellSize = totalSize / count;
    const cmds = [
      '1 1 1 rg',
      `${fmt(originX - 4)} ${fmt(originY - 4)} ${fmt(totalSize + 8)} ${fmt(totalSize + 8)} re f`,
      '0.059 0.09 0.165 rg'
    ];

    for (let row = 0; row < count; row += 1) {
      for (let col = 0; col < count; col += 1) {
        if (qr.isDark(row, col)) {
          const x = originX + col * cellSize;
          const y = originY + (count - 1 - row) * cellSize;
          cmds.push(`${fmt(x)} ${fmt(y)} ${fmt(cellSize)} ${fmt(cellSize)} re f`);
        }
      }
    }
    return cmds.join('\n');
  } catch {
    return '';
  }
}

/**
 * Generates raw PDF 1.4 bytes for a contributor certificate.
 *
 * @param {Object} certificate Public sanitized certificate object
 * @param {string} [verificationUrl] Public verification URL to encode in QR code
 * @returns {Uint8Array}
 */
export function buildCertificatePdfBytes(certificate, verificationUrl = '') {
  if (!certificate || !certificate.certificateId) {
    throw new Error('Valid certificate data is required to generate PDF.');
  }

  const tier = getCertificateTierById(certificate.tierId);
  const accentRgb = certificate.status === CERTIFICATE_STATUS.REVOKED
    ? [0.725, 0.11, 0.11]
    : certificate.status === CERTIFICATE_STATUS.SUPERSEDED
      ? [0.573, 0.251, 0.055]
      : hexToRgbTuple(tier?.accentHex, [0.012, 0.412, 0.631]);

  const darkText = [0.059, 0.09, 0.165];
  const mutedText = [0.278, 0.333, 0.412];
  const lightBorder = [0.796, 0.835, 0.882];

  const ops = [];

  // Crisp white paper background
  ops.push('1 1 1 rg');
  ops.push(`0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT} re f`);

  // Outer accent frame & inner subtle hairline frame
  ops.push(rgbStroke(accentRgb));
  ops.push('3 w');
  ops.push(`24 24 ${PAGE_WIDTH - 48} ${PAGE_HEIGHT - 48} re S`);

  ops.push(rgbStroke(lightBorder));
  ops.push('1 w');
  ops.push(`34 34 ${PAGE_WIDTH - 68} ${PAGE_HEIGHT - 68} re S`);

  // Top accent ribbon bar
  ops.push(rgbFill(accentRgb));
  ops.push(`34 ${PAGE_HEIGHT - 48} ${PAGE_WIDTH - 68} 14 re f`);

  // Subtle status banner if non-valid
  if (certificate.status === CERTIFICATE_STATUS.REVOKED) {
    ops.push('0.996 0.886 0.886 rg');
    ops.push(`170 ${PAGE_HEIGHT - 96} ${PAGE_WIDTH - 340} 26 re f`);
    ops.push('0.725 0.11 0.11 rg');
    const txt = 'REVOKED - NO LONGER VALID';
    ops.push(`BT /F2 12 Tf ${fmt(estimateCenteredX(txt, 12, 0.56))} ${PAGE_HEIGHT - 87} Td (${escapePdfText(txt)}) Tj ET`);
  } else if (certificate.status === CERTIFICATE_STATUS.SUPERSEDED) {
    ops.push('0.996 0.953 0.78 rg');
    ops.push(`140 ${PAGE_HEIGHT - 96} ${PAGE_WIDTH - 280} 26 re f`);
    ops.push('0.573 0.251 0.055 rg');
    const txt = `SUPERSEDED BY ${certificate.supersededBy || 'REPLACEMENT'}`;
    ops.push(`BT /F2 11 Tf ${fmt(estimateCenteredX(txt, 11, 0.56))} ${PAGE_HEIGHT - 87} Td (${escapePdfText(txt)}) Tj ET`);
  } else if (certificate.status === CERTIFICATE_STATUS.DRAFT) {
    ops.push('0.878 0.949 0.996 rg');
    ops.push(`170 ${PAGE_HEIGHT - 96} ${PAGE_WIDTH - 340} 26 re f`);
    ops.push('0.012 0.412 0.631 rg');
    const txt = 'PREVIEW DRAFT - NOT YET PUBLISHED';
    ops.push(`BT /F2 11 Tf ${fmt(estimateCenteredX(txt, 11, 0.56))} ${PAGE_HEIGHT - 87} Td (${escapePdfText(txt)}) Tj ET`);
  }

  // Project brand heading
  const projectLine = `${(certificate.projectName || PROJECT_NAME).toUpperCase()}  |  OPEN-SOURCE COMMUNITY`;
  ops.push(rgbFill(accentRgb));
  ops.push(`BT /F2 11 Tf ${fmt(estimateCenteredX(projectLine, 11, 0.55))} 482 Td (${escapePdfText(projectLine)}) Tj ET`);

  // Main certificate title
  const title = 'Certificate of Contribution';
  ops.push(rgbFill(darkText));
  ops.push(`BT /F3 34 Tf ${fmt(estimateCenteredX(title, 34, 0.47))} 434 Td (${escapePdfText(title)}) Tj ET`);

  // Rank pill box
  const rankText = `RANK: ${String(certificate.rankLabel || 'Contributor').toUpperCase()}`;
  const pillWidth = Math.max(210, rankText.length * 8.2 + 36);
  const pillX = (PAGE_WIDTH - pillWidth) / 2;
  ops.push(rgbFill(accentRgb));
  ops.push(`${fmt(pillX)} 384 ${fmt(pillWidth)} 28 re f`);
  ops.push('1 1 1 rg');
  ops.push(`BT /F2 12 Tf ${fmt(estimateCenteredX(rankText, 12, 0.56))} 394 Td (${escapePdfText(rankText)}) Tj ET`);

  // Subtitle
  const presentedTo = 'This certificate is presented to';
  ops.push(rgbFill(mutedText));
  ops.push(`BT /F4 13 Tf ${fmt(estimateCenteredX(presentedTo, 13, 0.46))} 348 Td (${escapePdfText(presentedTo)}) Tj ET`);

  // Recipient display name
  const displayName = String(certificate.displayName || `@${certificate.githubUsername}`);
  ops.push(rgbFill(darkText));
  ops.push(`BT /F3 30 Tf ${fmt(estimateCenteredX(displayName, 30, 0.48))} 304 Td (${escapePdfText(displayName)}) Tj ET`);

  // Underline rule beneath recipient name
  ops.push(rgbStroke(lightBorder));
  ops.push('1 w');
  ops.push('210 292 m 632 292 l S');

  // Show GitHub handle clearly when a custom/legal name is displayed
  const handleLine = displayName !== `@${certificate.githubUsername}`
    ? `GitHub: @${certificate.githubUsername}  |  Cycle: ${certificate.cycleId || 'NSOC26'}`
    : `Verified GitHub Contributor  |  Cycle: ${certificate.cycleId || 'NSOC26'}`;
  ops.push(rgbFill(mutedText));
  ops.push(`BT /F1 11 Tf ${fmt(estimateCenteredX(handleLine, 11, 0.5))} 272 Td (${escapePdfText(handleLine)}) Tj ET`);

  // Concise recognition statement (wrapped)
  const statementLines = wrapText(
    certificate.recognitionStatement ||
    `Awarded to ${displayName} for verified open-source contributions to ${PROJECT_NAME}.`,
    78
  ).slice(0, 3);
  ops.push(rgbFill(darkText));
  statementLines.forEach((line, idx) => {
    const y = 236 - idx * 18;
    ops.push(`BT /F1 12.5 Tf ${fmt(estimateCenteredX(line, 12.5, 0.49))} ${y} Td (${escapePdfText(line)}) Tj ET`);
  });

  // Verification metadata separator line
  ops.push(rgbStroke(lightBorder));
  ops.push('0.8 w');
  ops.push('60 162 m 782 162 l S');

  // Left metadata column
  ops.push(rgbFill(mutedText));
  ops.push('BT /F2 9 Tf 64 140 Td (CERTIFICATE ID) Tj ET');
  ops.push('BT /F2 9 Tf 64 106 Td (ISSUE DATE) Tj ET');
  ops.push('BT /F2 9 Tf 252 140 Td (CONTRIBUTION RECORD) Tj ET');
  ops.push('BT /F2 9 Tf 252 106 Td (STATUS) Tj ET');

  ops.push(rgbFill(darkText));
  ops.push(`BT /F5 11 Tf 64 125 Td (${escapePdfText(certificate.certificateId)}) Tj ET`);
  ops.push(`BT /F1 11 Tf 64 91 Td (${escapePdfText(certificate.issueDate || 'Draft')}) Tj ET`);
  const recordSummary = `${certificate.score ?? 0} pts  |  ${certificate.qualifyingMergedPRs ?? 0} merged PR(s)`;
  ops.push(`BT /F1 11 Tf 252 125 Td (${escapePdfText(recordSummary)}) Tj ET`);
  ops.push(`BT /F2 11 Tf 252 91 Td (${escapePdfText(certificate.status || 'VALID')}) Tj ET`);

  // Integrity digest line
  const digestShort = String(certificate.digest || 'sha256:preview').slice(0, 46);
  ops.push(rgbFill(mutedText));
  ops.push(`BT /F5 8 Tf 64 68 Td (${escapePdfText(`Integrity Digest: ${digestShort}...`)}) Tj ET`);

  // Optional QR code + verify URL on right side
  const verifyHref = verificationUrl || `https://civic-help-setu.org/verify-certificate/${certificate.certificateId}`;
  const qrCmds = drawQrVectorCommands(verifyHref, 692, 72, 76);
  if (qrCmds) {
    ops.push(qrCmds);
  }
  ops.push(rgbFill(mutedText));
  ops.push('BT /F2 7.5 Tf 694 60 Td (SCAN TO VERIFY) Tj ET');

  // Non-accreditation disclaimer along bottom
  const disclaimerLines = wrapText(
    certificate.nonAccreditationNotice || NON_ACCREDITATION_NOTICE,
    112
  ).slice(0, 2);
  ops.push(rgbFill(mutedText));
  disclaimerLines.forEach((line, idx) => {
    const y = 48 - idx * 10;
    ops.push(`BT /F1 7.5 Tf 64 ${y} Td (${escapePdfText(line)}) Tj ET`);
  });

  const contentStream = ops.join('\n');
  const streamLength = new TextEncoder().encode(contentStream).length;

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R /F4 7 0 R /F5 8 0 R >> >> /Contents 9 0 R >>\nendobj\n`,
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold >>\nendobj\n',
    '7 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Times-Italic >>\nendobj\n',
    '8 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n',
    `9 0 obj\n<< /Length ${streamLength} >>\nstream\n${contentStream}\nendstream\nendobj\n`
  ];

  const encoder = new TextEncoder();
  const chunks = [];
  let offset = 0;

  const pushStr = (str) => {
    const encoded = encoder.encode(str);
    chunks.push(encoded);
    offset += encoded.length;
  };

  pushStr('%PDF-1.4\n');
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(offset);
    pushStr(obj);
  }

  const xrefOffset = offset;
  pushStr(`xref\n0 ${objects.length + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i < offsets.length; i += 1) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }

  pushStr(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const output = new Uint8Array(offset);
  let pos = 0;
  for (const chunk of chunks) {
    output.set(chunk, pos);
    pos += chunk.length;
  }
  return output;
}

/**
 * Triggers a browser download of the generated PDF certificate.
 *
 * @param {Object} certificate
 * @param {string} [verificationUrl]
 * @returns {string} Filename used for download
 */
export function downloadCertificatePdf(certificate, verificationUrl = '') {
  const bytes = buildCertificatePdfBytes(certificate, verificationUrl);
  const safeId = String(certificate.certificateId || 'CERTIFICATE').replace(/[^A-Za-z0-9_-]/g, '');
  const filename = `CivicHelpSetu-Certificate-${safeId}.pdf`;

  if (typeof window === 'undefined' || typeof Blob === 'undefined' || !window.URL?.createObjectURL) {
    return filename;
  }

  const blob = new Blob([bytes], { type: 'application/pdf' });
  const objectUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);

  return filename;
}
