import { privacySafeDocumentRedactionAssistantService as assistant } from '../../../services/privacySafeDocumentRedactionAssistantService';

const types = { txt: 'text/plain', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };

function dimensions(bytes, type) {
  const view = new DataView(bytes.buffer);
  if (type === 'image/png') {
    if (view.getUint32(0) !== 0x89504e47 || view.getUint32(4) !== 0x0d0a1a0a ||
        view.getUint32(8) !== 13 || view.getUint32(12) !== 0x49484452) throw Error('Invalid PNG');
    return [view.getUint32(16), view.getUint32(20)];
  }
  if (view.getUint16(0) !== 0xffd8) throw Error('Invalid JPEG');
  let pos = 2;
  while (pos + 8 < bytes.length && bytes[pos] === 255) {
    const marker = bytes[pos + 1];
    const size = view.getUint16(pos + 2);
    if (size < 2 || marker === 0xda) break;
    if ([0xc0, 0xc1, 0xc2].includes(marker))
      return [view.getUint16(pos + 7), view.getUint16(pos + 5)];
    pos += size + 2;
  }
  throw Error('Unsupported image');
}

export async function readAttachment(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  const type = types[ext];
  if (!file.name.includes('.') || !Object.hasOwn(types, ext) || (file.type && file.type !== type) ||
      !file.size || file.size > (ext === 'txt' ? 65536 : 5242880)) throw Error('Unsupported file');
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length !== file.size) throw Error('Incomplete file');
  if (ext === 'txt') {
    const input = new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/\r\n?/g, '\n');
    if (!input.trim() || /[\p{Cc}\p{Cf}]/u.test(input.replace(/[\n\t]/g, ''))) throw Error('Invalid text');
    const result = assistant.redactText(input, { maskMode: 'PLACEHOLDER' });
    return { kind: 'text', text: result.redactedText, count: result.totalRedacted };
  }
  const [w, h] = dimensions(bytes, type);
  if (!w || !h || w > 8192 || h > 8192 || w * h > 12000000) throw Error('Image too large');
  const bitmap = await createImageBitmap(new Blob([bytes], { type }));
  if (bitmap.width * bitmap.height !== w * h) {
    bitmap.close();
    throw Error('Unexpected dimensions');
  }
  return { kind: 'image', bitmap };
}

export function removeSelection(text, start, end) {
  if (![start, end].every(Number.isInteger) || start < 0 || end > text.length || start >= end)
    throw Error('Select text first');
  return text.slice(0, start) + '[REMOVED]' + text.slice(end);
}

export function validBox(box, width, height) {
  const [x, y, w, h] = box;
  return box.length === 4 && box.every(Number.isSafeInteger) && x >= 0 && y >= 0 &&
    w > 0 && h > 0 && x + w <= width && y + h <= height;
}

export function draw(canvas, bitmap, boxes) {
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0);
  ctx.fillStyle = '#000';
  for (const box of boxes) {
    if (!validBox(box, bitmap.width, bitmap.height)) throw Error('Invalid rectangle');
    ctx.fillRect(...box);
  }
}

// No original file bytes, filenames or metadata are copied to the output.
export async function makePreview(item, boxes) {
  if (item.kind === 'text') {
    if (!item.count || !item.text.trim() || assistant.containsSensitivePII(item.text))
      throw Error('Review text');
    return new Blob([item.text], { type: 'text/plain;charset=utf-8' });
  }
  if (!boxes.length) throw Error('Add a rectangle');
  const canvas = document.createElement('canvas');
  draw(canvas, item.bitmap, boxes);
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    canvas.width = 0;
    if (blob?.type === 'image/png' && blob.size) resolve(blob);
    else reject(Error('Encoding failed'));
  }, 'image/png'));
}
