import * as XLSX from 'xlsx';

export function downloadExcelFile(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
  sheetName = 'Report'
): void {
  const safeName = filename.replace(/\.csv$/i, '.xlsx');
  const finalName = safeName.toLowerCase().endsWith('.xlsx') ? safeName : `${safeName}.xlsx`;

  const aoa: Array<Array<string | number | boolean | null | undefined>> = [
    headers,
    ...rows.map((row) => row.map((cell) => (cell === null || cell === undefined ? '' : cell))),
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // Auto-fit column widths so nothing is truncated in Excel
  ws['!cols'] = headers.map((h, colIdx) => {
    const maxLen = Math.max(
      String(h ?? '').length,
      ...rows.map((r) => String(r[colIdx] ?? '').length)
    );
    return { wch: Math.min(Math.max(maxLen + 3, 12), 48) };
  });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, finalName);
}