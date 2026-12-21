import ExcelJS from 'exceljs';

export interface DonationExcelRow {
  donation_number?: string | null;
  id?: string | null;
  received_date?: string | null;
  month?: number | string | null;
  year?: number | string | null;
  amount?: number | string | null;
  payment_method?: string | null;
  reference_number?: string | null;
}

const ORG_INFO = {
  name: 'Dast-e-Umeed Welfare',
  address: 'Village Hund, Swabi, Khyber Pakhtunkhwa, Pakistan',
  contact: 'WhatsApp: 03401820187  |  Email: dasteumeedofficial@gmail.com',
};

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDonationMonth(
  receivedDate?: string | null,
  monthField?: number | string | null,
  yearField?: number | string | null
): string {
  const dt = receivedDate ? new Date(receivedDate) : null;
  const validDt = dt && !Number.isNaN(dt.getTime()) ? dt : null;
  const mNum = Number(monthField ?? (validDt ? validDt.getMonth() + 1 : NaN));
  const yNum = Number(yearField ?? (validDt ? validDt.getFullYear() : NaN));
  if (!Number.isNaN(mNum) && mNum >= 1 && mNum <= 12) {
    const mName = MONTH_NAMES[mNum - 1];
    return !Number.isNaN(yNum) && yNum > 0 ? `${mName} ${yNum}` : mName;
  }
  return '-';
}

function formatShortDate(dateStr?: string | null): string {
  if (!dateStr) return '-';
  const dt = new Date(dateStr);
  if (Number.isNaN(dt.getTime())) return String(dateStr);
  return dt.toLocaleDateString('en-GB', {
    timeZone: 'Asia/Karachi',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatMethod(method?: string | null): string {
  if (!method) return '-';
  return String(method)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function computePeriodRange(donations: DonationExcelRow[], fallbackLabel?: string): string {
  const times = donations
    .map((d) => (d.received_date ? new Date(d.received_date).getTime() : NaN))
    .filter((t) => Number.isFinite(t));

  if (times.length === 0) return fallbackLabel || 'All Time';

  const minDt = new Date(Math.min(...times));
  const maxDt = new Date(Math.max(...times));
  const fmt = (dt: Date) => `${SHORT_MONTHS[dt.getMonth()]} ${dt.getFullYear()}`;
  const start = fmt(minDt);
  const end = fmt(maxDt);
  return start === end ? start : `${start} - ${end}`;
}

export async function downloadDonationStatementExcel(
  donations: DonationExcelRow[],
  options?: { filename?: string; periodLabel?: string }
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = ORG_INFO.name;
  workbook.created = new Date();

  const ws = workbook.addWorksheet('Donation Statement', {
    views: [{ showGridLines: true }],
  });

  // --- Row 1-3: Organization Information (Top Center) ---
  ws.mergeCells('A1:G1');
  const nameCell = ws.getCell('A1');
  nameCell.value = ORG_INFO.name;
  nameCell.font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FF065F46' } };
  nameCell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(1).height = 26;

  ws.mergeCells('A2:G2');
  const addrCell = ws.getCell('A2');
  addrCell.value = ORG_INFO.address;
  addrCell.font = { name: 'Calibri', size: 10.5, color: { argb: 'FF374151' } };
  addrCell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(2).height = 18;

  ws.mergeCells('A3:G3');
  const contactCell = ws.getCell('A3');
  contactCell.value = ORG_INFO.contact;
  contactCell.font = { name: 'Calibri', size: 10, color: { argb: 'FF4B5563' } };
  contactCell.alignment = { horizontal: 'center', vertical: 'middle' };
  contactCell.border = {
    bottom: { style: 'medium', color: { argb: 'FF059669' } },
  };
  ws.getRow(3).height = 18;

  // Spacer Row 4
  ws.getRow(4).height = 8;

  // --- Row 5: DONATION STATEMENT (left/center) + PERIOD (right side) ---
  const periodText = computePeriodRange(donations, options?.periodLabel);
  ws.mergeCells('A5:E5');
  const titleCell = ws.getCell('A5');
  titleCell.value = 'DONATION STATEMENT';
  titleCell.font = { name: 'Calibri', size: 12.5, bold: true, color: { argb: 'FF111827' } };
  titleCell.alignment = { horizontal: 'left', vertical: 'middle' };

  ws.mergeCells('F5:G5');
  const periodCell = ws.getCell('F5');
  periodCell.value = `PERIOD: ${periodText}`;
  periodCell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF374151' } };
  periodCell.alignment = { horizontal: 'right', vertical: 'middle' };
  ws.getRow(5).height = 22;

  // Spacer Row 6
  ws.getRow(6).height = 6;

  // --- Genuine Excel Table (Starts at Row 7, exact 7 columns, TableStyleLight9 + AutoFilter) ---
  const tableHeaderRow = 7;
  const tableRows = donations.map((d, i) => [
    i + 1,
    String(d.donation_number || d.id || '-'),
    formatShortDate(d.received_date),
    formatDonationMonth(d.received_date, d.month, d.year),
    Number.isFinite(Number(d.amount ?? 0)) ? Number(d.amount ?? 0) : 0,
    formatMethod(d.payment_method),
    String(d.reference_number || '-'),
  ]);

  const effectiveRows = tableRows.length > 0 ? tableRows : [[0, '-', '-', '-', 0, '-', '-']];

  ws.addTable({
    name: 'DonationStatementTable',
    ref: `A${tableHeaderRow}`,
    headerRow: true,
    totalsRow: false,
    style: {
      theme: 'TableStyleLight9',
      showRowStripes: true,
    },
    columns: [
      { name: '#', filterButton: true },
      { name: 'ID', filterButton: true },
      { name: 'Date', filterButton: true },
      { name: 'MONTH', filterButton: true },
      { name: 'Amount', filterButton: true },
      { name: 'Method', filterButton: true },
      { name: 'Reference Number', filterButton: true },
    ],
    rows: effectiveRows,
  });

  // Format table header & data rows
  const firstDataRow = tableHeaderRow + 1;
  const lastDataRow = tableHeaderRow + effectiveRows.length;

  ws.getRow(tableHeaderRow).height = 22;
  for (let c = 1; c <= 7; c++) {
    const hCell = ws.getCell(tableHeaderRow, c);
    hCell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF1F2937' } };
    hCell.alignment = {
      horizontal: c === 1 ? 'center' : c === 5 ? 'right' : 'left',
      vertical: 'middle',
    };
  }

  for (let r = firstDataRow; r <= lastDataRow; r++) {
    ws.getRow(r).height = 19;
    ws.getCell(r, 1).alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getCell(r, 2).alignment = { horizontal: 'left', vertical: 'middle' };
    ws.getCell(r, 3).alignment = { horizontal: 'left', vertical: 'middle' };
    ws.getCell(r, 4).alignment = { horizontal: 'left', vertical: 'middle' };
    const amtCell = ws.getCell(r, 5);
    amtCell.numFmt = '"Rs "#,##0';
    amtCell.alignment = { horizontal: 'right', vertical: 'middle' };
    ws.getCell(r, 6).alignment = { horizontal: 'left', vertical: 'middle' };
    ws.getCell(r, 7).alignment = { horizontal: 'left', vertical: 'middle' };
  }

  // --- Separate TOTAL Row Directly BELOW the Excel Table (Excluded from Table Object) ---
  const totalRowIdx = lastDataRow + 1;
  const computedTotal = donations.reduce((sum, d) => {
    const n = Number(d.amount ?? 0);
    return Number.isFinite(n) ? sum + n : sum;
  }, 0);

  const totalLabelCell = ws.getCell(totalRowIdx, 4);
  totalLabelCell.value = 'TOTAL';
  totalLabelCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF111827' } };
  totalLabelCell.alignment = { horizontal: 'right', vertical: 'middle' };
  totalLabelCell.border = {
    top: { style: 'thin', color: { argb: 'FF111827' } },
    bottom: { style: 'double', color: { argb: 'FF111827' } },
  };

  const totalValCell = ws.getCell(totalRowIdx, 5);
  totalValCell.value = {
    formula: tableRows.length > 0 ? `SUM(E${firstDataRow}:E${lastDataRow})` : '0',
    result: computedTotal,
  };
  totalValCell.numFmt = '"Rs "#,##0';
  totalValCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF111827' } };
  totalValCell.alignment = { horizontal: 'right', vertical: 'middle' };
  totalValCell.border = {
    top: { style: 'thin', color: { argb: 'FF111827' } },
    bottom: { style: 'double', color: { argb: 'FF111827' } },
  };
  ws.getRow(totalRowIdx).height = 22;

  // --- Auto-fit Column Widths ---
  ws.columns = [
    { width: 7 },   // #
    { width: 18 },  // ID
    { width: 15 },  // Date
    { width: 18 },  // MONTH
    { width: 16 },  // Amount
    { width: 18 },  // Method
    { width: 26 },  // Reference Number
  ];

  // Download as genuine .xlsx
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const rawName = options?.filename || `donation-statement-${new Date().toISOString().slice(0, 10)}.xlsx`;
  const finalName = rawName.toLowerCase().endsWith('.xlsx') ? rawName : `${rawName}.xlsx`;

  const link = document.createElement('a');
  link.href = url;
  link.download = finalName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}