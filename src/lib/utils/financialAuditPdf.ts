import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { FinancialReportDataset } from './financialReportEngine';
import { formatCurrency } from './helpers';

const FOOTER_TEXT = 'This is a system-generated statement; signature not required';

async function loadLogoDataUrl(): Promise<{ dataUrl: string; width: number; height: number } | null> {
  try {
    const res = await fetch('/logo.png', { cache: 'no-store' });
    if (!res.ok) return null;
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    const dims = await new Promise<{ width: number; height: number }>((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth || 1, height: img.naturalHeight || 1 });
      img.onerror = () => resolve({ width: 1, height: 1 });
      img.src = dataUrl;
    });
    return { dataUrl, ...dims };
  } catch {
    return null;
  }
}

export async function generateFinancialAuditPdf(dataset: FinancialReportDataset): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 34;
  const contentWidth = pageWidth - margin * 2;
  const borderColor: [number, number, number] = [156, 163, 175];

  const logo = await loadLogoDataUrl();
  let y = margin;

  // --- PAGE 1 OFFICIAL HEADER (NO BORDER/FILL AROUND LOGO) ---
  if (logo) {
    const maxBox = 68;
    const ratio = logo.width / logo.height;
    const drawW = ratio >= 1 ? maxBox : maxBox * ratio;
    const drawH = ratio >= 1 ? maxBox / ratio : maxBox;
    doc.addImage(logo.dataUrl, 'PNG', margin, y, drawW, drawH, undefined, 'FAST');
  }

  const textX = margin + 80;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15.5);
  doc.setTextColor(17, 24, 39);
  doc.text('Dast-e-Umeed Welfare', textX, y + 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(75, 85, 99);
  doc.text('Village Hund, Swabi, Khyber Pakhtunkhwa, Pakistan', textX, y + 31);
  doc.text('WhatsApp: 03401820187  |  Email: dasteumeedofficial@gmail.com', textX, y + 45);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(5, 150, 105);
  doc.text('Official Financial Audit Report', pageWidth - margin, y + 16, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(55, 65, 81);
  doc.text(`Reporting Period: ${dataset.summary.periodLabel}`, pageWidth - margin, y + 31, { align: 'right' });
  doc.text(`Generated: ${new Date().toLocaleDateString('en-PK')}`, pageWidth - margin, y + 45, { align: 'right' });

  y += 78;
  doc.setDrawColor(209, 213, 219);
  doc.setLineWidth(1);
  doc.line(margin, y, pageWidth - margin, y);
  y += 16;

  // --- FINANCIAL SUMMARY (PAGE 1 ONLY) ---
  const s = dataset.summary;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(17, 24, 39);
  doc.text('Financial Summary', margin, y);
  y += 6;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 48 },
    head: [['Description', 'Amount']],
    body: [
      ['Opening Balance', formatCurrency(s.openingBalance)],
      ['Total Donations (Income)', formatCurrency(s.totalDonations)],
      ['Total Welfare Aid Distributed', formatCurrency(s.totalAid)],
      ['Closing Balance', formatCurrency(s.closingBalance)],
      ['Current Available Organization Balance', formatCurrency(s.currentAvailableBalance)],
    ],
    theme: 'grid',
    tableLineColor: borderColor,
    tableLineWidth: 0.6,
    styles: { fontSize: 9.5, cellPadding: 6, lineColor: borderColor, lineWidth: 0.6, overflow: 'linebreak' },
    headStyles: { fillColor: [5, 150, 105], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: contentWidth * 0.68 },
      1: { cellWidth: contentWidth * 0.32, halign: 'right', fontStyle: 'bold' },
    },
  });

  y = (doc as any).lastAutoTable.finalY + 14;

  // --- TRANSACTION & AID DISTRIBUTION SUMMARY ---
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 39);
  doc.text('Transaction & Aid Distribution Summary', margin, y);
  y += 6;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 48 },
    head: [['Metric', 'Count']],
    body: [
      ['Total Transactions', String(s.totalApprovedTransactions)],
      ['Total Aid Distributions', String(s.totalAidDistributions ?? dataset.filteredAidCount)],
    ],
    theme: 'grid',
    tableLineColor: borderColor,
    tableLineWidth: 0.6,
    styles: { fontSize: 9.5, cellPadding: 5.5, lineColor: borderColor, lineWidth: 0.6 },
    headStyles: { fillColor: [17, 24, 39], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: contentWidth * 0.68 },
      1: { cellWidth: contentWidth * 0.32, halign: 'right', fontStyle: 'bold' },
    },
  });

  y = (doc as any).lastAutoTable.finalY + 16;

  // --- DYNAMIC FINANCIAL BREAKDOWN ---
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(17, 24, 39);
  doc.text(s.breakdownHeading || 'Financial Breakdown', margin, y);
  y += 6;

  const totalIncome = dataset.monthlyBreakdown.reduce((acc, m) => acc + m.income, 0);
  const totalExpense = dataset.monthlyBreakdown.reduce((acc, m) => acc + m.expense, 0);
  const totalNet = totalIncome - totalExpense;

  const monthlyBody =
    dataset.monthlyBreakdown.length > 0
      ? [
          ...dataset.monthlyBreakdown.map((m) => [
            m.label,
            formatCurrency(m.income),
            formatCurrency(m.expense),
            formatCurrency(m.netMovement),
          ]),
          [
            { content: 'TOTAL', styles: { fontStyle: 'bold', fillColor: [243, 244, 246] } },
            { content: formatCurrency(totalIncome), styles: { fontStyle: 'bold', fillColor: [243, 244, 246] } },
            { content: formatCurrency(totalExpense), styles: { fontStyle: 'bold', fillColor: [243, 244, 246] } },
            { content: formatCurrency(totalNet), styles: { fontStyle: 'bold', fillColor: [243, 244, 246] } },
          ],
        ]
      : [['No approved financial activity in selected period', '-', '-', '-']];

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 48 },
    head: [['Period', 'Total Income', 'Total Welfare Aid / Expenses', 'Net Movement']],
    body: monthlyBody as any,
    theme: 'grid',
    tableLineColor: borderColor,
    tableLineWidth: 0.6,
    styles: { fontSize: 9, cellPadding: 5.5, lineColor: borderColor, lineWidth: 0.6, overflow: 'linebreak' },
    headStyles: { fillColor: [17, 24, 39], textColor: 255, fontStyle: 'bold' },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
  });

  y = (doc as any).lastAutoTable.finalY + 16;

  // --- COMPLETE TRANSACTION LEDGER (SINGLE FINAL TOTAL ROW) ---
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(17, 24, 39);
  doc.text('Complete Transaction Ledger', margin, y);
  y += 6;

  const ledgerIncomeSum = dataset.ledger.reduce((acc, r) => acc + r.income, 0);
  const ledgerExpenseSum = dataset.ledger.reduce((acc, r) => acc + r.expense, 0);
  const finalRunningBalance =
    dataset.ledger.length > 0 ? dataset.ledger[dataset.ledger.length - 1].runningBalance : s.openingBalance;

  const ledgerBody =
    dataset.ledger.length > 0
      ? [
          ...dataset.ledger.map((r) => [
            r.date,
            r.txNumber,
            r.type,
            r.description,
            r.income > 0 ? formatCurrency(r.income) : '-',
            r.expense > 0 ? formatCurrency(r.expense) : '-',
            formatCurrency(r.runningBalance),
          ]),
          [
            { content: 'TOTAL', colSpan: 4, styles: { fontStyle: 'bold', fillColor: [243, 244, 246] } },
            { content: formatCurrency(ledgerIncomeSum), styles: { fontStyle: 'bold', fillColor: [243, 244, 246] } },
            { content: formatCurrency(ledgerExpenseSum), styles: { fontStyle: 'bold', fillColor: [243, 244, 246] } },
            { content: formatCurrency(finalRunningBalance), styles: { fontStyle: 'bold', fillColor: [243, 244, 246] } },
          ],
        ]
      : [['-', '-', '-', 'No approved transactions in selected reporting period', '-', '-', formatCurrency(s.openingBalance)]];

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 48 },
    head: [['Date', 'TX ID', 'Type', 'Description / Beneficiary', 'Income', 'Expense', 'Running Balance']],
    body: ledgerBody as any,
    theme: 'grid',
    tableLineColor: borderColor,
    tableLineWidth: 0.6,
    rowPageBreak: 'avoid',
    styles: { fontSize: 8, cellPadding: 4.5, lineColor: borderColor, lineWidth: 0.6, overflow: 'linebreak' },
    headStyles: { fillColor: [5, 150, 105], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 62 },
      1: { cellWidth: 66 },
      2: { cellWidth: 58 },
      3: { cellWidth: contentWidth - (62 + 66 + 58 + 66 + 66 + 74) },
      4: { cellWidth: 66, halign: 'right' },
      5: { cellWidth: 66, halign: 'right' },
      6: { cellWidth: 74, halign: 'right' },
    },
  });

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(209, 213, 219);
    doc.setLineWidth(0.75);
    doc.line(margin, pageHeight - 34, pageWidth - margin, pageHeight - 34);

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(107, 114, 128);
    doc.text(FOOTER_TEXT, margin, pageHeight - 20);

    doc.setFont('helvetica', 'normal');
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 20, { align: 'right' });
  }

  const safePeriod = dataset.summary.periodLabel.replace(/[^a-zA-Z0-9_-]+/g, '_');
  doc.save(`Dast-e-Umeed_Financial_Audit_${safePeriod}.pdf`);
}