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

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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

function computePeriodRange(donations: DonationPdfRow[], fallbackLabel?: string): string {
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

async function loadCleanLogoDataUrl(): Promise<string | null> {
  try {
    const res = await fetch(ORG_INFO.logoPath);
    if (!res.ok) return null;
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);

    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = objUrl;
      });

      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      ctx.drawImage(img, 0, 0);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imgData.data;

      // Convert off-white / pale cream background pixels to pure white
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        if (r > 232 && g > 226 && b > 210) {
          data[i] = 255;
          data[i + 1] = 255;
          data[i + 2] = 255;
        }
      }
      ctx.putImageData(imgData, 0, 0);
      return canvas.toDataURL('image/png');
    } finally {
      URL.revokeObjectURL(objUrl);
    }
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

  // --- First Page Only: Organization Header ---
  const logoDataUrl = await loadCleanLogoDataUrl();
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'PNG', marginX, 8, 28, 28);
    } catch {
      // Continue gracefully if image cannot be embedded
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(6, 95, 70);
  doc.text(ORG_INFO.name, pageWidth / 2, 17, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(55, 65, 81);
  doc.text(ORG_INFO.address, pageWidth / 2, 23, { align: 'center' });
  doc.text(ORG_INFO.contact, pageWidth / 2, 28.5, { align: 'center' });

  doc.setDrawColor(5, 150, 105);
  doc.setLineWidth(0.6);
  doc.line(marginX, 37, pageWidth - marginX, 37);

  // Heading row: DONATION STATEMENT centered + Period on the RIGHT side
  const periodText = computePeriodRange(donations, options?.periodLabel);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.setTextColor(17, 24, 39);
  doc.text('DONATION STATEMENT', pageWidth / 2, 45, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(55, 65, 81);
  doc.text(`Period: ${periodText}`, pageWidth - marginX, 45, { align: 'right' });

  // --- Exact 7-Column Table Body (NO empty total boxes) ---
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

  autoTable(doc, {
    startY: 50,
    margin: { left: marginX, right: marginX, top: 12, bottom: 20 },
    head: [['#', 'ID', 'Date', 'MONTH', 'Amount', 'Method', 'Reference Number']],
    body,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 3,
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
      lineColor: [156, 163, 175],
      lineWidth: 0.25,
    },
    alternateRowStyles: {
      fillColor: [249, 250, 251],
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { cellWidth: 28 },
      2: { cellWidth: 24 },
      3: { cellWidth: 28 },
      4: { halign: 'right', cellWidth: 25 },
      5: { cellWidth: 27 },
      6: { cellWidth: 'auto' },
    },
  });

  // --- Clean Standalone TOTAL Line (Last Page Only, No Empty Boxes) ---
  const finalY = ((doc as any).lastAutoTable?.finalY ?? 60) as number;
  let totalY = finalY + 9;
  if (totalY > pageHeight - 20) {
    doc.addPage();
    totalY = 20;
  }

  const totalLabel = `TOTAL:  ${formatPkr(totalAmount)}`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(17, 24, 39);
  doc.text(totalLabel, pageWidth - marginX, totalY, { align: 'right' });

  const textWidth = doc.getTextWidth(totalLabel);
  doc.setDrawColor(17, 24, 39);
  doc.setLineWidth(0.35);
  doc.line(pageWidth - marginX - textWidth, totalY + 1.5, pageWidth - marginX, totalY + 1.5);
  doc.line(pageWidth - marginX - textWidth, totalY + 2.6, pageWidth - marginX, totalY + 2.6);

  // --- Footer on final page + Page Numbering on every page ---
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