const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function getCsvDateSuffix(date = new Date()) {
  return new Date(date.getTime() + 7 * 3600000).toISOString().slice(0, 10);
}

export function sanitizeCsvCell(value) {
  if (value === null || value === undefined) return '""';
  const text = String(value);
  const safeText = typeof value !== 'number' && FORMULA_PREFIX.test(text) ? `'${text}` : text;
  return `"${safeText.replaceAll('"', '""')}"`;
}

export function buildCsvContent(rows = []) {
  const lines = rows.map((row) => (Array.isArray(row) ? row.map(sanitizeCsvCell).join(',') : ''));
  return `\uFEFF${lines.join('\n')}`;
}

export function exportCsv(filename, rows = []) {
  const safeName = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  const csv = buildCsvContent(rows);
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
