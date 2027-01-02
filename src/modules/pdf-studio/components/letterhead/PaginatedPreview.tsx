import React, { useEffect, useRef, useState } from "react";
import type { DocumentInput, TemplateId } from "../../types/document";
import type { SignatureProfile } from "../../types/signature";
import { LetterheadFrame } from "./LetterheadFrame";
import { DocumentBodyView } from "../templates/DocumentBodyView";
import { A4_WIDTH_PX, A4_HEIGHT_PX, extractFlowBlocks } from "../../utils/pagination";
import { downloadDocumentPdf } from "../../utils/documentPdf";
import { recordPdfStudioAuditLog } from "../../utils/signatureStorage";

interface PaginatedPreviewProps {
  doc: DocumentInput;
  documentLabel: string;
  activeTemplate: TemplateId;
  exportSourceRef: React.RefObject<HTMLDivElement>;
  signatureProfiles: SignatureProfile[];
}

export const PaginatedPreview: React.FC<PaginatedPreviewProps> = ({
  doc,
  documentLabel,
  activeTemplate,
  exportSourceRef,
  signatureProfiles,
}) => {
  const [pageHtmls, setPageHtmls] = useState<string[]>([]);
  const [scale, setScale] = useState(0.8);
  const [isDownloadingBlank, setIsDownloadingBlank] = useState(false);
  const measureHostRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  const isMultiPage = activeTemplate !== "ration_slip";

  // Dynamically scale A4 sheet to fit mobile, tablet, laptop, and desktop widths with zero overflow
  useEffect(() => {
    const updateScale = () => {
      const containerW = viewportRef.current?.clientWidth || window.innerWidth - 24;
      const available = Math.max(280, containerW - 16);
      const nextScale = Math.min(0.85, available / A4_WIDTH_PX);
      setScale(Number(nextScale.toFixed(3)));
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    if (viewportRef.current) ro.observe(viewportRef.current);
    window.addEventListener("resize", updateScale);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateScale);
    };
  }, []);

  useEffect(() => {
    if (!isMultiPage) {
      setPageHtmls([]);
      return;
    }

    const timer = window.setTimeout(() => {
      const sourceEl = exportSourceRef.current;
      const measureHost = measureHostRef.current;
      if (!sourceEl || !measureHost) return;

      const sheet = sourceEl.querySelector(".a4-sheet") as HTMLElement | null;
      if (!sheet) return;

      const headerEl = sheet.querySelector("header") as HTMLElement | null;
      const mainEl = sheet.querySelector("main") as HTMLElement | null;
      const footerEl = sheet.querySelector("footer") as HTMLElement | null;
      if (!headerEl || !mainEl || !footerEl) return;

      const headerHeight = headerEl.getBoundingClientRect().height || 140;
      const footerHeight = footerEl.getBoundingClientRect().height || 44;
      const maxBodyHeight = A4_HEIGHT_PX - 64 - headerHeight - footerHeight - 64;

      const blocks = extractFlowBlocks(mainEl);
      const pages: string[][] = [];
      let currentPage: string[] = [];
      let currentHeight = 0;

      for (const block of blocks) {
        measureHost.innerHTML = "";
        measureHost.appendChild(block.cloneNode(true));
        const blockHeight = measureHost.getBoundingClientRect().height + 12;

        if (currentPage.length > 0 && currentHeight + blockHeight > maxBodyHeight) {
          pages.push(currentPage);
          currentPage = [block.outerHTML];
          currentHeight = blockHeight;
        } else {
          currentPage.push(block.outerHTML);
          currentHeight += blockHeight;
        }
      }

      if (currentPage.length > 0 || pages.length === 0) {
        pages.push(currentPage);
      }

      measureHost.innerHTML = "";
      setPageHtmls(pages.map((p) => p.join("")));
    }, 120);

    return () => window.clearTimeout(timer);
  }, [doc, activeTemplate, isMultiPage, exportSourceRef, signatureProfiles]);

  const scaledW = Math.round(A4_WIDTH_PX * scale);
  const scaledH = Math.round(A4_HEIGHT_PX * scale);

    const handleDownloadBlankRationPdf = async () => {
    const sourceEl = exportSourceRef.current;
    if (!sourceEl || isDownloadingBlank) return;

    setIsDownloadingBlank(true);
    const sheet = (sourceEl.querySelector(".a4-sheet") as HTMLElement | null) || sourceEl;

    const host = document.createElement("div");
    host.style.position = "fixed";
    host.style.left = "-99999px";
    host.style.top = "0";
    host.style.width = `${A4_WIDTH_PX}px`;
    host.style.background = "#ffffff";
    host.style.zIndex = "-1";

    const clone = sheet.cloneNode(true) as HTMLElement;
    clone.style.transform = "none";
    clone.style.width = `${A4_WIDTH_PX}px`;
    clone.style.boxShadow = "none";
    clone.style.border = "none";
    clone.style.margin = "0";

        const dateVal = clone.querySelector('[data-ration-date="true"] [data-ration-val="true"]');
    if (dateVal) dateVal.textContent = "";
    const refVal = clone.querySelector('[data-ration-ref="true"] [data-ration-val="true"]');
    if (refVal) refVal.textContent = "";

    clone.querySelectorAll("tbody tr").forEach((tr, rowIdx) => {
      const cells = tr.querySelectorAll("td");
      if (cells.length >= 2) {
        const valCell = cells[1] as HTMLElement;
        if (rowIdx < 4) {
          valCell.innerHTML = '<div class="min-h-[24px]">&nbsp;</div>';
        } else {
          valCell.innerHTML = '<div class="min-h-[104px]">&nbsp;</div>';
        }
      }
    });

    clone.querySelectorAll(".signature-block img").forEach((img) => img.remove());
    const deliveryList = clone.querySelector('[data-ration-delivery-list="true"]');
    if (deliveryList) {
      deliveryList.innerHTML = [1, 2, 3]
        .map(
          (n) => `
          <div class="py-3 text-[13px] text-black leading-snug text-right space-y-2.5">
            <div class="flex items-end gap-2">
              <span class="font-bold shrink-0">${n}.</span>
              <span class="text-[12.5px] font-semibold text-black shrink-0">Name / Mobile:</span>
              <div class="flex-1 border-b border-black pb-0.5 min-h-[20px]"></div>
            </div>
            <div class="flex items-end gap-2 pl-5 pt-2">
              <span class="text-[12.5px] font-semibold text-black shrink-0">Signature:</span>
              <div class="flex-1 border-b border-black pb-0.5 min-h-[48px]"></div>
            </div>
          </div>`
        )
        .join("");
    }
    host.appendChild(clone);
    document.body.appendChild(host);

    try {
      const safeRef = (doc.referenceNo || "blank").replace(/[^a-zA-Z0-9-_]/g, "-");
      await downloadDocumentPdf(clone, `Dast-e-Umeed-ration_slip-blank-${safeRef}.pdf`, "ration_slip");
      void recordPdfStudioAuditLog({ action: 'export_blank_ration_pdf', entityType: 'export', entityId: 'ration_slip', status: 'success', details: { format: 'pdf', ref: safeRef } });
      void recordPdfStudioAuditLog({ action: 'export_blank_ration_pdf', entityType: 'export', entityId: 'ration_slip', status: 'success', details: { format: 'pdf', ref: safeRef } });
    } catch (err) {
      console.error("Blank Ration PDF download failed.", err);
      alert("Blank PDF download failed. Please try again. / خالی پی ڈی ایف ڈاؤن لوڈ میں مسئلہ آیا۔");
    } finally {
      host.remove();
      setIsDownloadingBlank(false);
    }
  };

  // Ration Receiving Slip: Strict 1-Page A4 Preview
  if (!isMultiPage) {
    return (
      <div ref={viewportRef} className="flex flex-col items-center gap-2 w-full">
        <div className="flex items-center gap-2 flex-wrap justify-center">
          <div className="text-[11px] font-semibold text-gray-600 bg-white border border-gray-200 px-3 py-1 rounded-full shadow-sm">
            A4 Preview — 1 Page
          </div>
          <button type="button" onClick={handleDownloadBlankRationPdf} disabled={isDownloadingBlank} className="text-[11px] font-semibold text-white bg-[#065F46] hover:bg-[#047857] disabled:opacity-60 px-3 py-1 rounded-full shadow-sm cursor-pointer">
            {isDownloadingBlank ? "Downloading..." : "Download Blank PDF"}
          </button>
        </div>
        <div style={{ width: `${scaledW}px`, minHeight: `${scaledH}px`, overflow: "hidden" }}>
          <div
            ref={exportSourceRef}
            style={{
              width: `${A4_WIDTH_PX}px`,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
            }}
            className="print:transform-none"
          >
            <LetterheadFrame
              documentLabel={documentLabel}
              referenceNo={doc.referenceNo}
              date={doc.date}
              pageNumber={1}
              totalPages={1}
              logoSrc="/assets/logo.png"
              hideMetaStrip
            >
              <DocumentBodyView doc={doc} blocks={[]} pageIndex={0} totalPages={1} signatureProfiles={signatureProfiles} />
            </LetterheadFrame>
          </div>
        </div>
      </div>
    );
  }

  const effectivePageHtmls = isMultiPage ? pageHtmls : [];
  const totalPages = Math.max(1, effectivePageHtmls.length);

  return (
    <div ref={viewportRef} className="flex flex-col items-center gap-3 w-full">
      {/* Live Page Count Indicator */}
      <div className="text-[11px] font-semibold text-[#065F46] bg-white border border-emerald-200 px-3 py-1 rounded-full shadow-sm">
        A4 Live Preview — {totalPages} {totalPages === 1 ? "Page" : "Pages"}
      </div>

      {/* Off-screen unpaginated source for PDF export & height measurement */}
      <div
        style={{
          position: "fixed",
          left: "-99999px",
          top: 0,
          width: `${A4_WIDTH_PX}px`,
          pointerEvents: "none",
          visibility: "hidden",
        }}
        aria-hidden="true"
      >
        <div ref={exportSourceRef}>
          <LetterheadFrame
            documentLabel={documentLabel}
            referenceNo={doc.referenceNo}
            date={doc.date}
            pageNumber={1}
            totalPages={1}
            logoSrc="/assets/logo.png"
            hideMetaStrip
          >
            <DocumentBodyView doc={doc} blocks={[]} pageIndex={0} totalPages={1} signatureProfiles={signatureProfiles} />
          </LetterheadFrame>
        </div>
        <div
          ref={measureHostRef}
          className="pdf-page-main"
          style={{
            width: `${A4_WIDTH_PX - 64}px`,
            boxSizing: "border-box",
            fontFamily: 'Arial, "Inter", system-ui, -apple-system, sans-serif',
            fontSize: "16px",
            lineHeight: "1.5",
          }}
        />
      </div>

      {/* Visible Paginated A4 Sheets (Exact scaled boxes — zero whitespace overflow) */}
      <div className="flex flex-col items-center gap-4">
        {effectivePageHtmls.length > 0 ? (
          effectivePageHtmls.map((html, idx) => (
            <div key={idx} style={{ width: `${scaledW}px`, height: `${scaledH}px`, overflow: "hidden" }}>
              <div
                style={{
                  width: `${A4_WIDTH_PX}px`,
                  transform: `scale(${scale})`,
                  transformOrigin: "top left",
                }}
                className="print:transform-none"
              >
                <LetterheadFrame
                  documentLabel={documentLabel}
                  referenceNo={doc.referenceNo}
                  date={doc.date}
                  pageNumber={idx + 1}
                  totalPages={totalPages}
                  logoSrc="/assets/logo.png"
                  hideMetaStrip
                >
                  <div className="pdf-page-content flex-1 flex flex-col min-h-0" dangerouslySetInnerHTML={{ __html: html }} />
                </LetterheadFrame>
              </div>
            </div>
          ))
        ) : (
          <div style={{ width: `${scaledW}px`, height: `${scaledH}px`, overflow: "hidden" }}>
            <div
              style={{
                width: `${A4_WIDTH_PX}px`,
                transform: `scale(${scale})`,
                transformOrigin: "top left",
              }}
              className="print:transform-none"
            >
              <LetterheadFrame
                documentLabel={documentLabel}
                referenceNo={doc.referenceNo}
                date={doc.date}
                pageNumber={1}
                totalPages={1}
                logoSrc="/assets/logo.png"
                hideMetaStrip
              >
                <DocumentBodyView doc={doc} blocks={[]} pageIndex={0} totalPages={1} signatureProfiles={signatureProfiles} />
              </LetterheadFrame>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};











