export interface AidStatementPdfData {
  aidNumber: string;
  status: string;
  date: string;
  category: string;
  description: string;
  amount: string;
  paymentMethod: string;
  referenceNumber: string;
  beneficiaryHtml: string;
  deliveryHtml: string;
  receiptUrl?: string | null;
  photoUrl?: string | null;
  additionalProofUrl?: string | null;
  submittedLine: string;
  reviewedLine?: string;
}

const ORG_INFO = {
  name: 'Dast-e-Umeed Welfare',
  email: 'dasteumeedofficial@gmail.com',
  whatsapp: '03401820187',
  area: 'Village Hund, Swabi, Khyber Pakhtunkhwa, Pakistan',
  logoPath: '/logo.png',
};

function esc(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function openAidStatementPdf(data: AidStatementPdfData): void {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const logoUrl = `${origin}${ORG_INFO.logoPath}`;

  const imagesList = [
    { title: 'Original Receipt', url: data.receiptUrl },
    { title: 'Distribution Photo', url: data.photoUrl },
    { title: 'Additional Proof', url: data.additionalProofUrl },
  ].filter((img) => Boolean(img.url));

  const proofImagesHtml = imagesList.length > 0
    ? imagesList
        .map(
          (img) => `<div class="proof-item">
            <div class="proof-title">${esc(img.title)}</div>
            <img src="${esc(img.url!)}" alt="${esc(img.title)}" class="proof-img" />
          </div>`
        )
        .join('')
    : '';

  const historyLine = data.reviewedLine
    ? `${esc(data.submittedLine)} &nbsp;|&nbsp; ${esc(data.reviewedLine)}`
    : esc(data.submittedLine);

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${esc(data.aidNumber)} - Welfare Aid Statement</title>
  <style>
    @page { size: A4; margin: 7mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #111827;
      margin: 0;
      padding: 0;
      background: #ffffff;
      font-size: 11.5px;
      line-height: 1.4;
    }
    .no-print {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding: 10px 16px;
      background: #f3f4f6;
      border-bottom: 1px solid #e5e7eb;
    }
    .no-print button {
      background: #059669;
      color: #fff;
      border: 0;
      border-radius: 6px;
      padding: 8px 16px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .page { max-width: 100%; margin: 0 auto; padding: 10px 12px; }
    .org-header {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 112px;
      padding-bottom: 12px;
      border-bottom: 2px solid #059669;
      margin-bottom: 14px;
    }
    .org-logo {
      position: absolute;
      left: 0;
      top: 50%;
      transform: translateY(-54%);
      width: 108px;
      height: 108px;
      object-fit: contain;
      mix-blend-mode: multiply;
      filter: brightness(1.06) contrast(1.05);
      background: transparent;
    }
    .org-meta {
      text-align: center;
      padding: 0 112px;
    }
    .org-name {
      font-size: 28px;
      font-weight: 800;
      color: #065f46;
      margin: 0 0 4px 0;
      letter-spacing: 0.01em;
    }
    .org-area {
      font-size: 14px;
      font-weight: 500;
      color: #1f2937;
      margin: 0 0 3px 0;
    }
    .org-contact {
      font-size: 13px;
      color: #374151;
      margin: 0;
      white-space: nowrap;
    }
    .title-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 10px;
    }
    .title-bar h1 { font-size: 14.5px; font-weight: 700; margin: 0; color: #111827; }
    .badge {
      display: inline-block;
      padding: 3px 10px;
      border-radius: 9999px;
      font-size: 10.5px;
      font-weight: 600;
      background: #d1fae5;
      color: #065f46;
      text-transform: capitalize;
    }
    .unified-card {
      border: 1px solid #d1d5db;
      border-radius: 8px;
      background: #f9fafb;
      overflow: hidden;
      margin-bottom: 14px;
    }
    .grid-3 {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px 14px;
      padding: 12px 14px;
      border-bottom: 1px solid #e5e7eb;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
    }
    .col-pane { padding: 12px 14px; }
    .col-pane + .col-pane { border-left: 1px solid #e5e7eb; }
    .field-label { font-size: 9.5px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.03em; margin-bottom: 2px; }
    .field-value { font-size: 12px; font-weight: 600; color: #111827; word-break: break-word; }
    .field-amount { color: #dc2626; font-size: 13.5px; font-weight: 700; }
    .desc-box { padding: 11px 14px; border-bottom: 1px solid #e5e7eb; }
    .desc-text { font-size: 12px; line-height: 1.55; color: #111827; white-space: pre-line; word-break: break-word; }
    .pane-title { font-size: 11px; font-weight: 700; color: #1f2937; margin: 0 0 5px 0; }
    .proofs {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
      margin-bottom: 12px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .proof-item {
      text-align: center;
    }
    .proof-title {
      font-size: 11px;
      font-weight: 700;
      color: #1f2937;
      margin-bottom: 6px;
    }
    .proof-img {
      width: 100%;
      max-height: 430px;
      object-fit: contain;
      display: block;
      margin: 0 auto;
    }
    .history-box {
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      background: #f9fafb;
      padding: 9px 14px;
      margin-bottom: 14px;
      page-break-inside: avoid;
    }
    .history-title { font-size: 10.5px; font-weight: 700; color: #1f2937; margin: 0 0 3px 0; }
    .history-line { font-size: 10.5px; color: #374151; margin: 0; }
    .footer-note {
      text-align: center;
      font-size: 10.5px;
      color: #6b7280;
      border-top: 1px solid #e5e7eb;
      padding-top: 8px;
      margin-top: 8px;
    }
    @media print {
      .no-print { display: none !important; }
      .page { padding: 0; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="no-print">
    <button type="button" onclick="window.print()">Download / Print PDF</button>
  </div>
  <div class="page">
    <div class="org-header">
      <img src="${esc(logoUrl)}" alt="Dast-e-Umeed Welfare Logo" class="org-logo" />
      <div class="org-meta">
        <h2 class="org-name">${esc(ORG_INFO.name)}</h2>
        <p class="org-area">${esc(ORG_INFO.area)}</p>
        <p class="org-contact">Email: ${esc(ORG_INFO.email)} &nbsp;&bull;&nbsp; WhatsApp: ${esc(ORG_INFO.whatsapp)}</p>
      </div>
    </div>

    <div class="title-bar">
      <h1>Welfare Aid Statement: ${esc(data.aidNumber)}</h1>
      <span class="badge">${esc(data.status)}</span>
    </div>

    <div class="unified-card">
      <div class="grid-3">
        <div>
          <div class="field-label">Welfare Aid ID</div>
          <div class="field-value">${esc(data.aidNumber)}</div>
        </div>
        <div>
          <div class="field-label">Date</div>
          <div class="field-value">${esc(data.date)}</div>
        </div>
        <div>
          <div class="field-label">Category</div>
          <div class="field-value">${esc(data.category)}</div>
        </div>

        <div>
          <div class="field-label">Amount</div>
          <div class="field-value field-amount">${esc(data.amount)}</div>
        </div>
        <div>
          <div class="field-label">Payment Method</div>
          <div class="field-value">${esc(data.paymentMethod)}</div>
        </div>
        <div>
          <div class="field-label">Reference Number</div>
          <div class="field-value">${esc(data.referenceNumber || '-')}</div>
        </div>
      </div>
      <div class="desc-box">
        <div class="field-label">Description</div>
        <div class="desc-text">${esc(data.description || '-')}</div>
      </div>
      <div class="grid-2">
        <div class="col-pane">
          <div class="pane-title">Beneficiary Details</div>
          <div>${data.beneficiaryHtml}</div>
        </div>
        <div class="col-pane">
          <div class="pane-title">Delivery Person Details</div>
          <div>${data.deliveryHtml}</div>
        </div>
      </div>
    </div>

    ${proofImagesHtml ? `<div class="proofs">${proofImagesHtml}</div>` : ''}

    <div class="history-box">
      <div class="history-title">Submission Information &amp; Approval History</div>
      <p class="history-line">${historyLine}</p>
    </div>

    <div class="footer-note">
      This is a system-generated welfare aid record; signature not required.
    </div>
  </div>
</body>
</html>`;

  const printWindow = window.open('', '_blank', 'width=960,height=740');
  if (!printWindow) {
    alert('Please allow pop-ups to download the PDF report.');
    return;
  }
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}