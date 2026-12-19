function sanitizeFilename(name: string, ext = '.pdf'): string {
  const base = String(name || 'file').replace(/[\\/:*?"<>|]+/g, '_').trim();
  return base.toLowerCase().endsWith(ext) ? base : `${base}${ext}`;
}

export async function downloadPdfDirect(url: string, filename = 'document.pdf'): Promise<void> {
  const cleanName = sanitizeFilename(filename, '.pdf');
  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const pdfBlob = blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
    const objectUrl = URL.createObjectURL(pdfBlob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = cleanName;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 2500);
  } catch {
    const link = document.createElement('a');
    link.href = url;
    link.download = cleanName;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
}