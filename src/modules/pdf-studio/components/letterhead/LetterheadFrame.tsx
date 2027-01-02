import React from "react";

interface LetterheadFrameProps {
  documentLabel?: string;
  referenceNo?: string;
  date?: string;
  pageNumber?: number;
  totalPages?: number;
  logoSrc?: string;
  isBlank?: boolean;
  hideMetaStrip?: boolean;
  children?: React.ReactNode;
}

export const LetterheadFrame: React.FC<LetterheadFrameProps> = ({
  documentLabel = "Official Document",
  referenceNo,
  date,
  pageNumber = 1,
  totalPages = 1,
  logoSrc = "/assets/logo.png",
  isBlank = false,
  hideMetaStrip = false,
  children,
}) => {
  return (
    <article className="a4-sheet print-only-sheet shadow-lg border border-gray-200 p-8">
      <div className="flex-1 flex flex-col min-h-0">
        <header className="shrink-0">
          <div className="flex items-center gap-4 pb-4 border-b-2 border-[#065F46]">
            <img
              src={logoSrc}
              alt="Dast-e-Umeed Welfare Official Logo"
              className="w-28 h-28 object-contain shrink-0 mix-blend-multiply brightness-[1.03] contrast-[1.06]"
            />
            <div className="flex-1 text-center">
              <div className="flex items-baseline justify-center gap-3 whitespace-nowrap">
                <h1 className="text-2xl font-bold tracking-tight text-[#065F46] leading-tight">
                  Dast-e-Umeed Welfare
                </h1>
                <span className="urdu-text text-xl font-bold text-[#065F46]">
                  دستِ امید ویلفیئر
                </span>
              </div>
              <p className="text-xs text-gray-600 mt-1">
                Village Hund, Swabi, Khyber Pakhtunkhwa, Pakistan
              </p>
              <p className="text-xs text-gray-600">
                WhatsApp: 03401820187 &nbsp;|&nbsp; Email: dasteumeedofficial@gmail.com
              </p>
            </div>
          </div>

          {!isBlank && !hideMetaStrip && (
            <div className="flex items-center justify-between gap-4 pt-3 text-xs">
              <span className="inline-block px-2.5 py-1 rounded bg-[#ECFDF5] text-[#065F46] font-semibold border border-[#065F46]/20">
                {documentLabel}
              </span>
              <div className="flex items-center gap-4 text-gray-600">
                {referenceNo && <span>Ref: {referenceNo}</span>}
                {date && <span>Date: {date}</span>}
              </div>
            </div>
          )}
        </header>
        <main className="pdf-page-main flex-1 flex flex-col min-h-0 py-5">{children}</main>
      </div>

      <footer className="shrink-0 pt-3 border-t-2 border-[#065F46] relative flex items-center justify-center">
        <span className="text-sm font-semibold text-[#065F46]">
          Dast-e-Umeed Welfare
        </span>
        {!isBlank && totalPages > 1 && (
          <span data-page-number="true" className="absolute right-0 text-xs text-gray-600">
            Page {pageNumber} / {totalPages}
          </span>
        )}
      </footer>
    </article>
  );
};

