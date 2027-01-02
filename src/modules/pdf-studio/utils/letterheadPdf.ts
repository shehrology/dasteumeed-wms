import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import { saveBlobFile } from "./downloadHelper";
import type { PaperSize } from "./letterheadDocx";

export async function downloadBlankLetterheadPdf(size: PaperSize): Promise<void> {
  const isLegal = size === "Legal";
  const widthPx = isLegal ? 816 : 794;
  const heightPx = isLegal ? 1344 : 1123;
  const widthMm = isLegal ? 215.9 : 210;
  const heightMm = isLegal ? 355.6 : 297;

  const wrapper = document.createElement("div");
  wrapper.style.position = "fixed";
  wrapper.style.left = "-99999px";
  wrapper.style.top = "0";
  wrapper.style.width = `${widthPx}px`;
  wrapper.style.height = `${heightPx}px`;
  wrapper.style.background = "#ffffff";
  wrapper.style.padding = "40px 44px";
  wrapper.style.boxSizing = "border-box";
  wrapper.style.display = "flex";
  wrapper.style.flexDirection = "column";
  wrapper.style.justifyContent = "space-between";
  wrapper.style.fontFamily = '"Inter", system-ui, -apple-system, sans-serif';
  wrapper.style.color = "#111827";

  wrapper.innerHTML = `
    <header style="display:flex; align-items:center; gap:18px; padding-bottom:16px; border-bottom:2.5px solid #065F46;">
      <img
        id="lh-pdf-logo"
        src="/assets/logo.png"
        alt="Dast-e-Umeed Welfare Logo"
        style="width:112px; height:112px; object-fit:contain; flex-shrink:0; mix-blend-mode:multiply; filter:brightness(1.03) contrast(1.06);"
      />
      <div style="flex:1; text-align:center;">
        <div style="display:flex; align-items:baseline; justify-content:center; gap:12px; white-space:nowrap;">
          <h1 style="margin:0; font-size:26px; font-weight:700; color:#065F46; letter-spacing:-0.02em; line-height:1.2;">
            Dast-e-Umeed Welfare
          </h1>
          <span style="font-family:'Noto Nastaliq Urdu','Jameel Noori Nastaleeq',serif; direction:rtl; font-size:22px; font-weight:700; color:#065F46; line-height:2;">
            دستِ امید ویلفیئر
          </span>
        </div>
        <p style="margin:4px 0 0; font-size:12px; color:#4B5563;">
          Village Hund, Swabi, Khyber Pakhtunkhwa, Pakistan
        </p>
        <p style="margin:2px 0 0; font-size:12px; color:#4B5563;">
          WhatsApp: 03401820187 &nbsp;|&nbsp; Email: dasteumeedofficial@gmail.com
        </p>
      </div>
    </header>

    <main style="flex:1;"></main>

    <footer style="padding-top:12px; border-top:2.5px solid #065F46; text-align:center;">
      <span style="font-size:14px; font-weight:600; color:#065F46;">
        Dast-e-Umeed Welfare
      </span>
    </footer>
  `;

  document.body.appendChild(wrapper);

  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const logoImg = wrapper.querySelector("#lh-pdf-logo") as HTMLImageElement | null;
    if (logoImg && !logoImg.complete) {
      await new Promise<void>((resolve) => {
        logoImg.onload = () => resolve();
        logoImg.onerror = () => resolve();
      });
    }

    const dataUrl = await toPng(wrapper, {
      width: widthPx,
      height: heightPx,
      pixelRatio: 2,
      backgroundColor: "#ffffff",
      cacheBust: false,
    });

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: isLegal ? "legal" : "a4",
    });

    pdf.addImage(dataUrl, "PNG", 0, 0, widthMm, heightMm);
    await saveBlobFile(pdf.output("blob"), `Dast-e-Umeed-Letterhead-${size}.pdf`);
  } finally {
    wrapper.remove();
  }
}

