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
  const margin = 36;
  const contentWidth = pageWidth - margin * 2;

  const logo = await loadLogoDataUrl();
  let y = margin;

  if (logo) {
    const maxBox = 54;
    const ratio = logo.width / logo.height;
    const drawW = ratio >= 1 ? maxBox : maxBox * ratio;
    const drawH = ratio >= 1 ? maxBox / ratio : maxBox;
    doc.addImage(logo.dataUrl, 'PNG', margin, y, drawW, drawH);
  }

  const textX = margin + 66;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(17, 24, 39);
  doc.text('Dast-e-Umeed Welfare', textX, y + 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(75, 85, 99);
  doc.text('Village Hund, Swabi, Khyber Pakhtunkhwa, Pakistan', textX, y + 28);
  doc.text('WhatsApp: 03401820187  |  Email: dasteumeedofficial@gmail.com', textX, y + 41);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(5, 150, 105);
  doc.text('Official Financial Audit Report', pageWidth - margin, y + 14, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(55, 65, 81);
  doc.text(`Reporting Period: ${dataset.summary.periodLabel}`, pageWidth - margin, y + 29, { align: 'right' });
  doc.text(`Generated: ${new Date().toLocaleDateString('en-PK')}`, pageWidth - margin, y + 42, { align: 'right' });

  y += 66;
  doc.setDrawColor(209, 213, 219);
  doc.setLineWidth(1);
  doc.line(margin, y, pageWidth - margin, y);
  y += 16;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(17, 24, 39);
  doc.text('Financial Summary', margin, y);
  y += 6;

  const s = dataset.summary;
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
      ['Total Approved Transactions', String(s.totalApprovedTransactions)],
    ],
    theme: 'grid',
    styles: { fontSize: 9.5, cellPadding: 6, overflow: 'linebreak' },
    headStyles: { fillColor: [5, 150, 105], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: contentWidth * 0.68 },
      1: { cellWidth: contentWidth * 0.32, halign: 'right', fontStyle: 'bold' },
    },
  });

  y = (doc as any).lastAutoTable.finalY + 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(17, 24, 39);
  doc.text('Monthly Financial Breakdown', margin, y);
  y += 6;

  const monthlyBody =
    dataset.monthlyBreakdown.length > 0
      ? dataset.monthlyBreakdown.map((m) => [
          m.label,
          formatCurrency(m.income),
          formatCurrency(m.expense),
          formatCurrency(m.netMovement),
        ])
      : [['No approved financial activity in selected period', '-', '-', '-']];

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 48 },
    head: [['Month and Year', 'Total Income', 'Total Welfare Aid / Expenses', 'Net Movement']],
    body: monthlyBody,
    theme: 'striped',
    styles: { fontSize: 9, cellPadding: 5.5, overflow: 'linebreak' },
    headStyles: { fillColor: [17, 24, 39], textColor: 255 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
  });

  y = (doc as any).lastAutoTable.finalY + 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(17, 24, 39);
  doc.text('Complete Transaction Ledger', margin, y);
  y += 6;

  const ledgerBody =
    dataset.ledger.length > 0
      ? dataset.ledger.map((r) => [
          r.date,
          r.txNumber,
          r.type,
          r.description,
          r.income > 0 ? formatCurrency(r.income) : '-',
          r.expense > 0 ? formatCurrency(r.expense) : '-',
          formatCurrency(r.runningBalance),
        ])
      : [['-', '-', '-', 'No approved transactions in selected reporting period', '-', '-', formatCurrency(s.openingBalance)]];

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 48 },
    head: [['Date', 'TX ID', 'Type', 'Description / Beneficiary', 'Income', 'Expense', 'Running Balance']],
    body: ledgerBody,
    theme: 'grid',
    rowPageBreak: 'avoid',
    styles: { fontSize: 8, cellPadding: 4.5, overflow: 'linebreak' },
    headStyles: { fillColor: [5, 150, 105], textColor: 255 },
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
    doc.setDrawColor(229, 231, 235);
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