import ExcelJS from 'exceljs';
import type { FinancialReportDataset } from './financialReportEngine';

const PKR_FORMAT = '"Rs "#,##0;-"Rs "#,##0;"Rs "0';
const DATE_FORMAT = 'yyyy-mm-dd';

function applyThinBorders(cell: ExcelJS.Cell, color = 'FFA6B8C8') {
  cell.border = {
    top: { style: 'thin', color: { argb: color } },
    left: { style: 'thin', color: { argb: color } },
    bottom: { style: 'thin', color: { argb: color } },
    right: { style: 'thin', color: { argb: color } },
  };
}

function styleHeaderRow(row: ExcelJS.Row, colCount: number) {
  row.height = 24;
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2F5597' } };
    cell.alignment = { vertical: 'middle', horizontal: c === 1 ? 'left' : 'center', wrapText: true };
    applyThinBorders(cell, 'FF1F3864');
  }
}

export async function exportFinancialAuditExcel(dataset: FinancialReportDataset): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Dast-e-Umeed Welfare';
  wb.created = new Date();

  const s = dataset.summary as FinancialReportDataset['summary'] & {
    totalAidDistributions?: number;
    breakdownHeading?: string;
  };
  const aidCount = s.totalAidDistributions ?? dataset.filteredAidCount;
  const generatedStr = new Date().toLocaleDateString('en-PK');

  // =========================================================================
  // SHEET 1: Financial Summary
  // =========================================================================
  const wsSummary = wb.addWorksheet('Financial Summary', {
    views: [{ showGridLines: true, state: 'frozen', ySplit: 6 }],
  });

  wsSummary.columns = [
    { key: 'desc', width: 54 },
    { key: 'amt', width: 54 },
  ];

  // Row 1: Merged A1:B1 Organization Name (Centered, Bold, Larger, Green)
  wsSummary.mergeCells('A1:B1');
  wsSummary.getRow(1).height = 30;
  const orgCell = wsSummary.getCell('A1');
  orgCell.value = 'Dast-e-Umeed Welfare';
  orgCell.font = { name: 'Calibri', size: 18, bold: true, color: { argb: 'FF059669' } };
  orgCell.alignment = { vertical: 'middle', horizontal: 'center' };

  // Row 2: Address (A2) & Official Financial Audit Report (B2)
  wsSummary.getRow(2).height = 20;
  const addrCell = wsSummary.getCell('A2');
  addrCell.value = 'Village Hund, Swabi, Khyber Pakhtunkhwa, Pakistan';
  addrCell.font = { name: 'Calibri', size: 10, color: { argb: 'FF4B5563' } };
  addrCell.alignment = { vertical: 'middle', horizontal: 'left' };

  const reportTitleCell = wsSummary.getCell('B2');
  reportTitleCell.value = 'Official Financial Audit Report';
  reportTitleCell.font = { name: 'Calibri', size: 12, bold: true, color: { argb: 'FF059669' } };
  reportTitleCell.alignment = { vertical: 'middle', horizontal: 'right' };

  // Row 3: Contact (A3) & Combined Reporting Period | Generated (B3)
  wsSummary.getRow(3).height = 20;
  const contactCell = wsSummary.getCell('A3');
  contactCell.value = 'WhatsApp: 03401820187 | Email: dasteumeedofficial@gmail.com';
  contactCell.font = { name: 'Calibri', size: 10, color: { argb: 'FF4B5563' } };
  contactCell.alignment = { vertical: 'middle', horizontal: 'left' };

  const metaCell = wsSummary.getCell('B3');
  metaCell.value = `Reporting Period: ${s.periodLabel} | Generated: ${generatedStr}`;
  metaCell.font = { name: 'Calibri', size: 10, color: { argb: 'FF374151' } };
  metaCell.alignment = { vertical: 'middle', horizontal: 'right', wrapText: true };

  wsSummary.getRow(4).height = 10;

  // Title Row above Table
  wsSummary.getRow(5).height = 22;
  wsSummary.getCell('A5').value = 'Financial Summary';
  wsSummary.getCell('A5').font = { name: 'Calibri', size: 12, bold: true, color: { argb: 'FF1F3864' } };

  // Financial Summary Table (TableStyleLight16 - Ice Blue)
  const summaryRows: Array<[string, number | string]> = [
    ['Opening Balance', s.openingBalance],
    ['Total Donations (Income)', s.totalDonations],
    ['Total Welfare Aid Distributed', s.totalAid],
    ['Closing Balance', s.closingBalance],
    ['Current Available Organization Balance', s.currentAvailableBalance],
    ['Total Transactions / Aid Distributions', `${s.totalApprovedTransactions} / ${aidCount}`],
  ];

  wsSummary.addTable({
    name: 'FinancialSummaryTable',
    ref: 'A6',
    headerRow: true,
    totalsRow: false,
    style: {
      theme: 'TableStyleLight16',
      showRowStripes: true,
    },
    columns: [
      { name: 'Description', filterButton: false },
      { name: 'Amount', filterButton: false },
    ],
    rows: summaryRows,
  });

  styleHeaderRow(wsSummary.getRow(6), 2);
  for (let i = 0; i < summaryRows.length; i++) {
    const r = wsSummary.getRow(7 + i);
    r.height = 22;
    const descCell = r.getCell(1);
    const amtCell = r.getCell(2);
    descCell.font = { name: 'Calibri', size: 11, bold: i === 3 || i === 4 || i === 5 };
    descCell.alignment = { vertical: 'middle', horizontal: 'left' };
    amtCell.font = { name: 'Calibri', size: 11, bold: true };
    amtCell.alignment = { vertical: 'middle', horizontal: 'right' };
    if (i < 5) {
      amtCell.numFmt = PKR_FORMAT;
    }
    applyThinBorders(descCell);
    applyThinBorders(amtCell);
  }

  // =========================================================================
  // SHEET 2: Financial Breakdown
  // =========================================================================
  const wsBreakdown = wb.addWorksheet('Financial Breakdown', {
    views: [{ showGridLines: true, state: 'frozen', ySplit: 1 }],
  });

  wsBreakdown.columns = [
    { key: 'period', width: 26 },
    { key: 'income', width: 22 },
    { key: 'expense', width: 28 },
    { key: 'net', width: 22 },
  ];

  const breakdownRows =
    dataset.monthlyBreakdown.length > 0
      ? dataset.monthlyBreakdown.map((m) => [m.label, m.income, m.expense, m.netMovement])
      : [['No approved financial activity in selected period', 0, 0, 0]];

  wsBreakdown.addTable({
    name: 'FinancialBreakdownTable',
    ref: 'A1',
    headerRow: true,
    totalsRow: false,
    style: {
      theme: 'TableStyleLight16',
      showRowStripes: true,
    },
    columns: [
      { name: 'Month and Year', filterButton: true },
      { name: 'Total Income', filterButton: true },
      { name: 'Total Welfare Aid / Expenses', filterButton: true },
      { name: 'Net Movement', filterButton: true },
    ],
    rows: breakdownRows,
  });

  styleHeaderRow(wsBreakdown.getRow(1), 4);

  const totalIncome = dataset.monthlyBreakdown.reduce((acc, m) => acc + m.income, 0);
  const totalExpense = dataset.monthlyBreakdown.reduce((acc, m) => acc + m.expense, 0);
  const totalNet = totalIncome - totalExpense;

  for (let i = 0; i < breakdownRows.length; i++) {
    const r = wsBreakdown.getRow(2 + i);
    r.height = 20;
    for (let c = 1; c <= 4; c++) {
      const cell = r.getCell(c);
      cell.font = { name: 'Calibri', size: 10.5 };
      cell.alignment = { vertical: 'middle', horizontal: c === 1 ? 'left' : 'right' };
      if (c > 1) cell.numFmt = PKR_FORMAT;
      applyThinBorders(cell);
    }
  }

  // Bold TOTAL Row
  const bdTotalRowIdx = 2 + breakdownRows.length;
  const bdTotalRow = wsBreakdown.getRow(bdTotalRowIdx);
  bdTotalRow.height = 23;
  bdTotalRow.values = ['TOTAL', totalIncome, totalExpense, totalNet];
  for (let c = 1; c <= 4; c++) {
    const cell = bdTotalRow.getCell(c);
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF1F3864' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } };
    cell.alignment = { vertical: 'middle', horizontal: c === 1 ? 'left' : 'right' };
    if (c > 1) cell.numFmt = PKR_FORMAT;
    applyThinBorders(cell, 'FF2F5597');
  }

  // =========================================================================
  // SHEET 3: Complete Transaction Ledger
  // =========================================================================
  const wsLedger = wb.addWorksheet('Complete Transaction Ledger', {
    views: [{ showGridLines: true, state: 'frozen', ySplit: 1 }],
  });

  wsLedger.columns = [
    { key: 'date', width: 15 },
    { key: 'txId', width: 18 },
    { key: 'type', width: 15 },
    { key: 'desc', width: 44 },
    { key: 'income', width: 18 },
    { key: 'expense', width: 18 },
    { key: 'balance', width: 20 },
  ];

  const showXlsEntries = dataset.showLedgerEntries !== false;
  const ledgerIncomeForXls = dataset.ledger.reduce((acc, r) => acc + r.income, 0);
  const ledgerExpenseForXls = dataset.ledger.reduce((acc, r) => acc + r.expense, 0);
  const finalBalanceForXls =
    dataset.ledger.length > 0 ? dataset.ledger[dataset.ledger.length - 1].runningBalance : s.openingBalance;

  const ledgerRows =
    dataset.ledger.length > 0
      ? showXlsEntries
        ? dataset.ledger.map((r) => [
            r.date,
            r.txNumber,
            r.type,
            r.description,
            r.income,
            r.expense,
            r.runningBalance,
          ])
        : [
            [
              s.periodLabel,
              'SUMMARY',
              'Totals Only',
              'Individual entries hidden for Year / All filter; monthly totals shown above',
              ledgerIncomeForXls,
              ledgerExpenseForXls,
              finalBalanceForXls,
            ],
          ]
      : [['-', '-', '-', 'No approved transactions in selected reporting period', 0, 0, s.openingBalance]];

  wsLedger.addTable({
    name: 'TransactionLedgerTable',
    ref: 'A1',
    headerRow: true,
    totalsRow: false,
    style: {
      theme: 'TableStyleLight16',
      showRowStripes: true,
    },
    columns: [
      { name: 'Date', filterButton: true },
      { name: 'TX ID', filterButton: true },
      { name: 'Type', filterButton: true },
      { name: 'Description / Beneficiary', filterButton: true },
      { name: 'Income', filterButton: true },
      { name: 'Expense', filterButton: true },
      { name: 'Running Balance', filterButton: true },
    ],
    rows: ledgerRows,
  });

  styleHeaderRow(wsLedger.getRow(1), 7);

  for (let i = 0; i < ledgerRows.length; i++) {
    const r = wsLedger.getRow(2 + i);
    r.height = 20;
    for (let c = 1; c <= 7; c++) {
      const cell = r.getCell(c);
      cell.font = { name: 'Calibri', size: 10 };
      cell.alignment = {
        vertical: 'middle',
        horizontal: c >= 5 ? 'right' : c === 4 ? 'left' : 'center',
        wrapText: c === 4,
      };
      if (c === 1) cell.numFmt = DATE_FORMAT;
      if (c >= 5) cell.numFmt = PKR_FORMAT;
      applyThinBorders(cell);
    }
  }

  // Final Bold TOTAL Row (Final Running Balance = Closing Balance, NOT sum of running balances)
  const ledgerIncomeSum = dataset.ledger.reduce((acc, r) => acc + r.income, 0);
  const ledgerExpenseSum = dataset.ledger.reduce((acc, r) => acc + r.expense, 0);
  const finalRunningBalance =
    dataset.ledger.length > 0 ? dataset.ledger[dataset.ledger.length - 1].runningBalance : s.openingBalance;

  const lgTotalRowIdx = 2 + ledgerRows.length;
  const lgTotalRow = wsLedger.getRow(lgTotalRowIdx);
  lgTotalRow.height = 23;
  lgTotalRow.values = ['TOTAL', '', '', '', ledgerIncomeSum, ledgerExpenseSum, finalRunningBalance];
  for (let c = 1; c <= 7; c++) {
    const cell = lgTotalRow.getCell(c);
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF1F3864' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } };
    cell.alignment = { vertical: 'middle', horizontal: c >= 5 ? 'right' : 'left' };
    if (c >= 5) cell.numFmt = PKR_FORMAT;
    applyThinBorders(cell, 'FF2F5597');
  }

  // Download .xlsx
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safePeriod = s.periodLabel.replace(/[^a-zA-Z0-9_-]+/g, '_');
  a.href = url;
  a.download = `Dast-e-Umeed_Financial_Audit_${safePeriod}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}