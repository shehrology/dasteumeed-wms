import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface DonationPdfRow {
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
  logoPath: '/logo.png',
};

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function formatDonationMonth(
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

function formatPkr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `Rs ${safe.toLocaleString('en-PK')}`;
}

async function loadLogoDataUrl(): Promise<string | null> {
  try {
    const res = await fetch(ORG_INFO.logoPath);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function downloadDonationStatementPdf(
  donations: DonationPdfRow[],
  options?: { filename?: string; periodLabel?: string }
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 12;

  // First Page Only: Organization Header
  const logoDataUrl = await loadLogoDataUrl();
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'PNG', marginX, 10, 22, 22);
    } catch {
      // Continue gracefully if image cannot be embedded
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(6, 95, 70);
  doc.text(ORG_INFO.name, pageWidth / 2, 16, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(55, 65, 81);
  doc.text(ORG_INFO.address, pageWidth / 2, 22, { align: 'center' });
  doc.text(ORG_INFO.contact, pageWidth / 2, 27, { align: 'center' });

  doc.setDrawColor(5, 150, 105);
  doc.setLineWidth(0.5);
  doc.line(marginX, 34, pageWidth - marginX, 34);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.setTextColor(17, 24, 39);
  doc.text('DONATION STATEMENT', pageWidth / 2, 41, { align: 'center' });

  let startY = 46;
  if (options?.periodLabel) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(75, 85, 99);
    doc.text(`Period: ${options.periodLabel}`, pageWidth / 2, 46, { align: 'center' });
    startY = 50;
  }

  // Exact 7-Column Table Body
  let totalAmount = 0;
  const body = donations.map((d, i) => {
    const amt = Number(d.amount ?? 0);
    if (Number.isFinite(amt)) totalAmount += amt;
    return [
      String(i + 1),
      String(d.donation_number || d.id || '-'),
      formatShortDate(d.received_date),
      formatDonationMonth(d.received_date, d.month, d.year),
      formatPkr(amt),
      formatMethod(d.payment_method),
      String(d.reference_number || '-'),
    ];
  });

  // Total row ONLY after the final donation record (last page only)
  body.push(['', '', '', 'TOTAL', formatPkr(totalAmount), '', '']);

  autoTable(doc, {
    startY,
    margin: { left: marginX, right: marginX, top: 12, bottom: 18 },
    head: [['#', 'ID', 'Date', 'MONTH', 'Amount', 'Method', 'Reference Number']],
    body,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.5,
      textColor: [17, 24, 39],
      lineColor: [209, 213, 219],
      lineWidth: 0.2,
      valign: 'middle',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [243, 244, 246],
      textColor: [17, 24, 39],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { cellWidth: 28 },
      2: { cellWidth: 24 },
      3: { cellWidth: 28 },
      4: { halign: 'right', cellWidth: 24 },
      5: { cellWidth: 28 },
      6: { cellWidth: 'auto' },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.index === body.length - 1) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [243, 244, 246];
      }
    },
  });

  // Footer on final page + Page Numbering on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(107, 114, 128);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 8, { align: 'right' });

    if (p === totalPages) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.5);
      doc.setTextColor(75, 85, 99);
      doc.text(
        'This is a system-generated statement; signature not required.',
        pageWidth / 2,
        pageHeight - 8,
        { align: 'center' }
      );
    }
  }

  const rawName = options?.filename || `donation-statement-${new Date().toISOString().slice(0, 10)}.pdf`;
  const finalName = rawName.toLowerCase().endsWith('.pdf') ? rawName : `${rawName}.pdf`;
  doc.save(finalName);
}