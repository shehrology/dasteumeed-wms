import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import { saveBlobFile } from "./downloadHelper";
import type { TemplateId } from "../types/document";

import { A4_WIDTH_PX, A4_HEIGHT_PX, extractFlowBlocks } from "./pagination";
const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;

async function waitForAssets(root: HTMLElement): Promise<void> {
  const work = (async () => {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    const images = Array.from(root.querySelectorAll("img"));
    await Promise.all(
      images.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((resolve) => {
              img.onload = () => resolve();
              img.onerror = () => resolve();
            })
      )
    );
  })();
  await Promise.race([work, new Promise<void>((resolve) => window.setTimeout(resolve, 3000))]);
}

function buildA4PageShell(
  headerEl: HTMLElement,
  footerEl: HTMLElement,
  pageBlocks: HTMLElement[],
  pageNumber: number,
  totalPages: number,
  showPageNumber: boolean
): HTMLElement {
  const page = document.createElement("article");
  page.className = "a4-sheet";
  page.style.width = `${A4_WIDTH_PX}px`;
  page.style.height = `${A4_HEIGHT_PX}px`;
  page.style.minHeight = `${A4_HEIGHT_PX}px`;
  page.style.maxHeight = `${A4_HEIGHT_PX}px`;
  page.style.padding = "32px";
  page.style.background = "#ffffff";
  page.style.boxSizing = "border-box";
  page.style.display = "flex";
  page.style.flexDirection = "column";
  page.style.justifyContent = "space-between";
  page.style.overflow = "hidden";

  const topGroup = document.createElement("div");
  topGroup.appendChild(headerEl.cloneNode(true));

  const main = document.createElement("main");
  main.style.paddingTop = "18px";
  main.style.paddingBottom = "12px";
  for (const b of pageBlocks) {
    main.appendChild(b.cloneNode(true));
  }
  topGroup.appendChild(main);

  const footerClone = footerEl.cloneNode(true) as HTMLElement;
  footerClone.style.position = "relative";

  // Remove any pre-existing page-number span before inserting accurate Page X / Y
  footerClone.querySelectorAll("[data-page-number]").forEach((n) => n.remove());

  if (showPageNumber) {
    const pageBadge = document.createElement("span");
    pageBadge.dataset.pageNumber = "true";
    pageBadge.textContent = `Page ${pageNumber} / ${totalPages}`;
    pageBadge.style.position = "absolute";
    pageBadge.style.right = "0";
    pageBadge.style.bottom = "2px";
    pageBadge.style.fontSize = "11px";
    pageBadge.style.fontWeight = "500";
    pageBadge.style.color = "#4B5563";
    footerClone.appendChild(pageBadge);
  }

  page.appendChild(topGroup);
  page.appendChild(footerClone);
  return page;
}

async function generateStrictSinglePageRationPdf(
  sheet: HTMLElement,
  fileName: string
): Promise<void> {
  const host = document.createElement("div");
  host.style.position = "fixed";
  host.style.left = "-99999px";
  host.style.top = "0";
  host.style.width = `${A4_WIDTH_PX}px`;
  host.style.background = "#ffffff";
  host.style.zIndex = "-1";

  const clone = sheet.cloneNode(true) as HTMLElement;
  clone.style.width = `${A4_WIDTH_PX}px`;
  clone.style.minHeight = `${A4_HEIGHT_PX}px`;
  clone.style.height = "auto";
  clone.style.transform = "none";
  clone.style.boxShadow = "none";
  clone.style.border = "none";
  clone.style.margin = "0";

  // Never show page numbers on Ration Receiving Slip
  clone.querySelectorAll("[data-page-number]").forEach((n) => n.remove());

  host.appendChild(clone);
  document.body.appendChild(host);

  try {
    await waitForAssets(clone);

    // If content overflows 1 A4 page (e.g. many delivery persons), compact spacing first
    if (clone.scrollHeight > A4_HEIGHT_PX) {
      clone.style.padding = "22px 28px";
      const main = clone.querySelector("main") as HTMLElement | null;
      if (main) {
        main.style.paddingTop = "10px";
        main.style.paddingBottom = "8px";
      }
      clone.querySelectorAll("td").forEach((td) => {
        (td as HTMLElement).style.paddingTop = "5px";
        (td as HTMLElement).style.paddingBottom = "5px";
      });
    }

    const finalHeight = Math.max(A4_HEIGHT_PX, clone.scrollHeight);
    const dataUrl = await toPng(clone, {
      width: A4_WIDTH_PX,
      height: finalHeight,
      pixelRatio: 2,
      backgroundColor: "#ffffff",
      cacheBust: false,
    });

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    // Strict 1 A4 page: fit cleanly if still slightly taller than A4
    if (finalHeight <= A4_HEIGHT_PX + 2) {
      pdf.addImage(dataUrl, "PNG", 0, 0, A4_WIDTH_MM, A4_HEIGHT_MM);
    } else {
      const scale = A4_HEIGHT_MM / ((finalHeight * A4_WIDTH_MM) / A4_WIDTH_PX);
      const drawWidth = A4_WIDTH_MM * scale;
      const drawX = (A4_WIDTH_MM - drawWidth) / 2;
      pdf.addImage(dataUrl, "PNG", drawX, 0, drawWidth, A4_HEIGHT_MM);
    }

    const finalName = fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`;
    await saveBlobFile(pdf.output("blob"), finalName);
  } finally {
    host.remove();
  }
}

async function generateMultiPageA4Pdf(
  sheet: HTMLElement,
  fileName: string
): Promise<void> {
  const headerEl = sheet.querySelector("header") as HTMLElement | null;
  const mainEl = sheet.querySelector("main") as HTMLElement | null;
  const footerEl = sheet.querySelector("footer") as HTMLElement | null;

  if (!headerEl || !mainEl || !footerEl) {
    throw new Error("Letterhead header, main, or footer not found.");
  }

  const host = document.createElement("div");
  host.style.position = "fixed";
  host.style.left = "-99999px";
  host.style.top = "0";
  host.style.width = `${A4_WIDTH_PX}px`;
  host.style.background = "#ffffff";
  host.style.zIndex = "-1";
  document.body.appendChild(host);

  try {
    // 1. Measure header & footer heights at exact A4 inner width (794 - 64 = 730px)
    const measureBox = document.createElement("div");
    measureBox.style.width = `${A4_WIDTH_PX - 64}px`;
    measureBox.style.boxSizing = "border-box";
    measureBox.style.fontFamily = '"Inter", system-ui, -apple-system, sans-serif';
    host.appendChild(measureBox);

    const hClone = headerEl.cloneNode(true) as HTMLElement;
    const fClone = footerEl.cloneNode(true) as HTMLElement;
    measureBox.appendChild(hClone);
    measureBox.appendChild(fClone);
    await waitForAssets(measureBox);

    const headerHeight = hClone.getBoundingClientRect().height;
    const footerHeight = fClone.getBoundingClientRect().height;
    const maxBodyHeight = A4_HEIGHT_PX - 64 - headerHeight - footerHeight - 36;

    // 2. Extract and measure each flow block
    const blocks = extractFlowBlocks(mainEl);
    measureBox.innerHTML = "";

    const pages: HTMLElement[][] = [];
    let currentPage: HTMLElement[] = [];
    let currentHeight = 0;

    for (const block of blocks) {
      const testNode = block.cloneNode(true) as HTMLElement;
      measureBox.innerHTML = "";
      measureBox.appendChild(testNode);
      const blockHeight = testNode.getBoundingClientRect().height + 12;

      if (currentPage.length > 0 && currentHeight + blockHeight > maxBodyHeight) {
        pages.push(currentPage);
        currentPage = [block];
        currentHeight = blockHeight;
      } else {
        currentPage.push(block);
        currentHeight += blockHeight;
      }
    }

    if (currentPage.length > 0 || pages.length === 0) {
      pages.push(currentPage);
    }

    // 3. Render each A4 page with repeated Header, Footer, and Page X / Y
    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const totalPages = pages.length;
    host.innerHTML = "";

    for (let i = 0; i < totalPages; i++) {
      const pageEl = buildA4PageShell(
        headerEl,
        footerEl,
        pages[i],
        i + 1,
        totalPages,
        true
      );
      host.innerHTML = "";
      host.appendChild(pageEl);
      await waitForAssets(pageEl);

      const dataUrl = await toPng(pageEl, {
        width: A4_WIDTH_PX,
        height: A4_HEIGHT_PX,
        pixelRatio: 2.5,
        backgroundColor: "#ffffff",
        cacheBust: false,
      });

      if (i > 0) pdf.addPage("a4", "portrait");
      pdf.addImage(dataUrl, "PNG", 0, 0, A4_WIDTH_MM, A4_HEIGHT_MM);
    }

    const finalName = fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`;
    await saveBlobFile(pdf.output("blob"), finalName);
  } finally {
    host.remove();
  }
}

export async function downloadDocumentPdf(
  sourceContainer: HTMLElement,
  fileName: string,
  templateId: TemplateId
): Promise<void> {
  const sheet =
    (sourceContainer.querySelector(".a4-sheet") as HTMLElement | null) ||
    sourceContainer;

  if (templateId === "ration_slip") {
    await generateStrictSinglePageRationPdf(sheet, fileName);
  } else {
    await generateMultiPageA4Pdf(sheet, fileName);
  }
}




