// Safe client-side file export/import helpers (no HTML parsing or network upload).

export function downloadTextFile(content, filename, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function readChecklistJsonFile(file, maxBytes = 24576) {
  if (!file) throw new Error('No file selected.');
  if (!file.name.toLowerCase().endsWith('.json')) {
    throw new Error('Select a .json checklist file.');
  }
  if (file.type && file.type !== 'application/json') {
    throw new Error('Unsupported file type. Select a JSON checklist file.');
  }
  if (file.size === 0 || file.size > maxBytes) {
    throw new Error('Checklist file must be non-empty and under 24 KB.');
  }
  try {
    return JSON.parse(await file.text());
  } catch {
    throw new Error('File contents are not valid JSON.');
  }
}
