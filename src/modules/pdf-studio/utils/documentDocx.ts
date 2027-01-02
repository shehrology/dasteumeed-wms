import { saveBlobFile } from "./downloadHelper";
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  ImageRun,
  LineRuleType,
  Packer,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
  convertInchesToTwip,
  convertMillimetersToTwip,
} from "docx";
import type { DocumentInput } from "../types/document";
import type { SignatureProfile } from "../types/signature";
import { findActiveSignatureByName, findSignatoryByIdOrName } from "./signatureStorage";
import { hasUrdu, formatMeetingTime, formatOfficialDate } from "./formatter";

const FONT_EN = "Arial";
const FONT_UR = "Jameel Noori Nastaleeq";
const COLOR_BLACK = "000000";
const COLOR_GREEN = "065F46";
const COLOR_MUTED = "4B5563";

// 1.15 line spacing = 276 (240 * 1.15), 0 pt before, 6 pt (120 twips) after
const STD_SPACING = {
  before: 0,
  after: 120,
  line: 276,
  lineRule: LineRuleType.AUTO,
};

const COMPACT_SPACING = {
  before: 0,
  after: 60,
  line: 252,
  lineRule: LineRuleType.AUTO,
};

const noBorder = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const greenBorder = { style: BorderStyle.SINGLE, size: 12, color: COLOR_GREEN };
const thinGreyBorder = { style: BorderStyle.SINGLE, size: 4, color: "9CA3AF" };
const subtleDivider = { style: BorderStyle.SINGLE, size: 4, color: "D1D5DB" };
const blackBorder = { style: BorderStyle.SINGLE, size: 6, color: COLOR_BLACK };

async function getCleanLogoBytes(): Promise<Uint8Array> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = "/assets/logo.png";

  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Logo file load nahi ho saki."));
  });

  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth || 512;
  canvas.height = img.naturalHeight || 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable.");

  ctx.drawImage(img, 0, 0);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i] > 235 && data[i + 1] > 230 && data[i + 2] > 220) {
      data[i + 3] = 0;
    }
  }
  ctx.putImageData(imageData, 0, 0);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG export failed."))), "image/png");
  });
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Exact existing approved Letterhead Header (unmodified).
 */
function buildExistingHeader(logoBytes: Uint8Array): Header {
  const headerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: noBorder,
      left: noBorder,
      right: noBorder,
      insideHorizontal: noBorder,
      insideVertical: noBorder,
      bottom: greenBorder,
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 22, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            margins: { bottom: 120 },
            borders: { top: noBorder, left: noBorder, right: noBorder, bottom: greenBorder },
            children: [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                children: [
                  new ImageRun({
                    data: logoBytes,
                    transformation: { width: 100, height: 100 },
                    type: "png",
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 78, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            margins: { bottom: 120 },
            borders: { top: noBorder, left: noBorder, right: noBorder, bottom: greenBorder },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 60 },
                children: [
                  new TextRun({ text: "Dast-e-Umeed Welfare   ", bold: true, size: 32, color: COLOR_GREEN, font: "Calibri" }),
                  new TextRun({ text: "دستِ امید ویلفیئر", bold: true, size: 30, color: COLOR_GREEN, font: FONT_UR, rightToLeft: true }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 40 },
                children: [new TextRun({ text: "Village Hund, Swabi, Khyber Pakhtunkhwa, Pakistan", size: 18, color: COLOR_MUTED, font: "Calibri" })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: "WhatsApp: 03401820187   |   Email: dasteumeedofficial@gmail.com", size: 18, color: COLOR_MUTED, font: "Calibri" })],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  return new Header({
    children: [
      headerTable,
      new Paragraph({ spacing: { before: 100, after: 0 }, text: "" }),
    ],
  });
}

/**
 * Exact existing approved Letterhead Footer.
 * For multi-page documents (Minutes & Official Notes), places dynamic "Page X / Y"
 * in the bottom-right corner without altering the centered organization name or top green rule.
 */
function buildExistingFooter(includePageNumbers: boolean): Footer {
  if (!includePageNumbers) {
    return new Footer({
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          border: { top: greenBorder },
          spacing: { before: 100 },
          children: [
            new TextRun({ text: "Dast-e-Umeed Welfare", bold: true, size: 22, color: COLOR_GREEN, font: "Calibri" }),
          ],
        }),
      ],
    });
  }

  return new Footer({
    children: [
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: greenBorder,
          bottom: noBorder,
          left: noBorder,
          right: noBorder,
          insideHorizontal: noBorder,
          insideVertical: noBorder,
        },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 20, type: WidthType.PERCENTAGE },
                borders: { top: greenBorder, bottom: noBorder, left: noBorder, right: noBorder },
                margins: { top: 80 },
                children: [new Paragraph({ text: "" })],
              }),
              new TableCell({
                width: { size: 60, type: WidthType.PERCENTAGE },
                borders: { top: greenBorder, bottom: noBorder, left: noBorder, right: noBorder },
                margins: { top: 80 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [
                      new TextRun({ text: "Dast-e-Umeed Welfare", bold: true, size: 22, color: COLOR_GREEN, font: "Calibri" }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 20, type: WidthType.PERCENTAGE },
                borders: { top: greenBorder, bottom: noBorder, left: noBorder, right: noBorder },
                margins: { top: 80 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [
                      new TextRun({ text: "Page ", size: 18, color: COLOR_MUTED, font: FONT_EN }),
                      new TextRun({ children: [PageNumber.CURRENT], size: 18, color: COLOR_MUTED, font: FONT_EN }),
                      new TextRun({ text: " / ", size: 18, color: COLOR_MUTED, font: FONT_EN }),
                      new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 18, color: COLOR_MUTED, font: FONT_EN }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

interface InlineStyle {
  bold?: boolean;
  italics?: boolean;
  underline?: boolean;
  strike?: boolean;
  color?: string;
  font?: string;
  sizeHalfPt?: number;
}

function parseHexColor(raw?: string): string | undefined {
  if (!raw) return undefined;
  const hex = raw.trim().match(/^#([0-9a-fA-F]{6})$/);
  if (hex) return hex[1].toUpperCase();
  const rgb = raw.trim().match(/^rgb\(\s*(\d+),\s*(\d+),\s*(\d+)\s*\)$/i);
  if (rgb) {
    return [rgb[1], rgb[2], rgb[3]]
      .map((n) => Math.max(0, Math.min(255, parseInt(n, 10))).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
  }
  return undefined;
}

function parseFontSizeHalfPt(raw?: string): number | undefined {
  if (!raw) return undefined;
  const pt = raw.trim().match(/^([\d.]+)pt$/i);
  if (pt) return Math.round(parseFloat(pt[1]) * 2);
  const px = raw.trim().match(/^([\d.]+)px$/i);
  if (px) return Math.round(parseFloat(px[1]) * 0.75 * 2);
  return undefined;
}

function parseAlignment(el: HTMLElement, isUr: boolean) {
  const ta = (el.style?.textAlign || "").toLowerCase();
  if (ta === "center") return AlignmentType.CENTER;
  if (ta === "right") return AlignmentType.RIGHT;
  if (ta === "left") return AlignmentType.LEFT;
  if (ta === "justify") return AlignmentType.JUSTIFIED;
  return isUr ? AlignmentType.RIGHT : AlignmentType.JUSTIFIED;
}

function extractRunsFromNode(
  node: Node,
  style: InlineStyle,
  fontSizeHalfPt: number
): TextRun[] {
  if (node.nodeType === Node.TEXT_NODE) {
    const raw = node.textContent || "";
    if (!raw) return [];
    const text = raw.replace(/\u00A0/g, " ");
    const isUr = hasUrdu(text);
    return [
      new TextRun({
        text,
        bold: style.bold,
        italics: style.italics,
        underline: style.underline ? {} : undefined,
        strike: style.strike,
        size: style.sizeHalfPt || fontSizeHalfPt,
        font: isUr ? FONT_UR : (style.font || FONT_EN),
        color: style.color || COLOR_BLACK,
        rightToLeft: isUr || undefined,
      }),
    ];
  }

  if (node.nodeType !== Node.ELEMENT_NODE) return [];
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();

  if (tag === "br") {
    return [new TextRun({ break: 1 })];
  }

  const nextStyle: InlineStyle = {
    bold: style.bold || tag === "strong" || tag === "b",
    italics: style.italics || tag === "em" || tag === "i",
    underline: style.underline || tag === "u",
    strike: style.strike || tag === "s" || tag === "del" || tag === "strike",
    color: parseHexColor(el.style?.color) || style.color,
    font: el.style?.fontFamily ? el.style.fontFamily.replace(/["']/g, "").split(",")[0].trim() : style.font,
    sizeHalfPt: parseFontSizeHalfPt(el.style?.fontSize) || style.sizeHalfPt,
  };

  const runs: TextRun[] = [];
  el.childNodes.forEach((child) => {
    runs.push(...extractRunsFromNode(child, nextStyle, fontSizeHalfPt));
  });
  return runs;
}

/**
 * Converts Rich Text HTML into genuine editable Word paragraphs, lists, and tables.
 */
function htmlToDocxBlocks(
  html: string,
  fontSizeHalfPt = 22,
  compact = false
): (Paragraph | Table)[] {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(html || "<p></p>", "text/html");
  const blocks: (Paragraph | Table)[] = [];
  const spacing = compact ? COMPACT_SPACING : STD_SPACING;

  const processElement = (el: HTMLElement) => {
    const tag = el.tagName.toLowerCase();

    if (tag === "ul" || tag === "ol") {
      const items = Array.from(el.children).filter((c) => c.tagName.toLowerCase() === "li") as HTMLElement[];
      items.forEach((li, idx) => {
        const text = li.textContent || "";
        const isUr = hasUrdu(text);
        const prefix = tag === "ol" ? `${idx + 1}. ` : "• ";
        const runs = [
          new TextRun({
            text: prefix,
            bold: tag === "ol",
            size: fontSizeHalfPt,
            font: FONT_EN,
            color: COLOR_BLACK,
          }),
          ...extractRunsFromNode(li, {}, fontSizeHalfPt),
        ];
        blocks.push(
          new Paragraph({
            alignment: parseAlignment(el, isUr),
        bidirectional: el.getAttribute("dir") === "rtl" || (el.getAttribute("dir") !== "ltr" && isUr) || undefined,
            indent: { left: convertInchesToTwip(0.3), hanging: convertInchesToTwip(0.2) },
            spacing,
            children: runs,
          })
        );
      });
      return;
    }

    if (tag === "table") {
      const trs = Array.from(el.querySelectorAll("tr"));
      if (trs.length === 0) return;
      const rows = trs.map(
        (tr) =>
          new TableRow({
            cantSplit: true,
            children: Array.from(tr.children).map((cell) => {
              const cellText = cell.textContent || "";
              const isUr = hasUrdu(cellText);
              const isHeader = cell.tagName.toLowerCase() === "th";
              return new TableCell({
                margins: { top: 60, bottom: 60, left: 90, right: 90 },
                borders: { top: thinGreyBorder, bottom: thinGreyBorder, left: thinGreyBorder, right: thinGreyBorder },
                children: [
                  new Paragraph({
                    alignment: isUr ? AlignmentType.RIGHT : AlignmentType.LEFT,
                    bidirectional: isUr || undefined,
                    spacing: COMPACT_SPACING,
                    children: extractRunsFromNode(cell, { bold: isHeader }, fontSizeHalfPt),
                  }),
                ],
              });
            }),
          })
      );
      blocks.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows,
        }),
        new Paragraph({ text: "", spacing: { before: 0, after: 80 } })
      );
      return;
    }

    if (tag === "h1" || tag === "h2" || tag === "h3") {
      const text = el.textContent || "";
      const isUr = hasUrdu(text);
      const headingSize = tag === "h1" ? 26 : 24;
      blocks.push(
        new Paragraph({
          alignment: isUr ? AlignmentType.RIGHT : AlignmentType.LEFT,
          bidirectional: isUr || undefined,
          keepNext: true,
          spacing: { before: 140, after: 80, line: 276, lineRule: LineRuleType.AUTO },
          children: extractRunsFromNode(el, { bold: true }, headingSize),
        })
      );
      return;
    }

    const runs = extractRunsFromNode(el, {}, fontSizeHalfPt);
    const plain = (el.textContent || "").trim();
    if (runs.length === 0 && !plain) return;
    const isUr = hasUrdu(plain);
    blocks.push(
      new Paragraph({
        alignment: parseAlignment(el, isUr),
        bidirectional: el.getAttribute("dir") === "rtl" || (el.getAttribute("dir") !== "ltr" && isUr) || undefined,
        spacing,
        children: runs,
      })
    );
  };

  Array.from(parsed.body.children).forEach((child) => processElement(child as HTMLElement));

  if (blocks.length === 0) {
    blocks.push(new Paragraph({ text: "", spacing }));
  }
  return blocks;
}

function buildSectionHeading(text: string): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.LEFT,
    keepNext: true,
    border: { bottom: subtleDivider },
    spacing: { before: 160, after: 100, line: 276, lineRule: LineRuleType.AUTO },
    children: [
      new TextRun({
        text,
        bold: true,
        size: 26, // 13 pt Bold
        font: FONT_EN,
        color: COLOR_GREEN,
      }),
    ],
  });
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(",")[1] || "";
  let bin = ''; try { bin = atob(base64); } catch { return new Uint8Array(0); }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function buildSignatureImageParagraph(
  profile: SignatureProfile | undefined,
  align: (typeof AlignmentType)[keyof typeof AlignmentType],
  maxH = 60
): Paragraph {
  if (!profile?.imageDataUrl) {
    return new Paragraph({ text: "", spacing: { before: 380, after: 40 }, keepNext: true });
  }
  const natW = profile.imageWidth || 180;
  const natH = profile.imageHeight || 60;
  const scale = Math.min(175 / natW, maxH / natH, 1);
  return new Paragraph({
    alignment: align,
    spacing: { before: 120, after: 40 },
    keepNext: true,
    children: [
      new ImageRun({
        data: dataUrlToBytes(profile.imageDataUrl),
        transformation: {
          width: Math.max(40, Math.round(natW * scale)),
          height: Math.max(20, Math.round(natH * scale)),
        },
        type: "png",
      }),
    ],
  });
}
function buildMinutesBody(docInput: DocumentInput, profiles: SignatureProfile[], includeSigs: boolean): (Paragraph | Table)[] {
  const blocks: (Paragraph | Table)[] = [];
  const participantsList = [
    ...(docInput.selectedParticipants || []),
    ...(docInput.customParticipants
      ? docInput.customParticipants.split(",").map((s) => s.trim()).filter(Boolean)
      : []),
  ];
  const cleanAgenda = (docInput.agendaItems || []).map((a) => a.trim()).filter(Boolean);
  const formattedTime = formatMeetingTime(docInput.meetingTime);
  const showPresident = docInput.includePresidentSignature !== false;
  const showSecretary = docInput.includeSecretarySignature !== false;

  // Ref & Date (10 pt, Right Aligned)
  blocks.push(
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { before: 0, after: 40, line: 276, lineRule: LineRuleType.AUTO },
      children: [
        new TextRun({ text: "Ref. No.: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
        new TextRun({ text: docInput.referenceNo || "—", size: 20, font: FONT_EN, color: COLOR_BLACK }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { before: 0, after: 140, line: 276, lineRule: LineRuleType.AUTO },
      children: [
        new TextRun({ text: "Date: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
        new TextRun({ text: formatOfficialDate(docInput.date), size: 20, font: FONT_EN, color: COLOR_BLACK }),
      ],
    })
  );

  // Main Document Title (16 pt Bold, Center Aligned, Dark Green)
  const titleText = docInput.title || "Minutes of Meeting";
  const titleIsUr = hasUrdu(titleText);
  blocks.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      bidirectional: titleIsUr || undefined,
      spacing: { before: 0, after: 180, line: 276, lineRule: LineRuleType.AUTO },
      children: [
        new TextRun({
          text: titleText,
          bold: true,
          size: 32, // 16 pt
          font: titleIsUr ? FONT_UR : FONT_EN,
          color: COLOR_GREEN,
          rightToLeft: titleIsUr || undefined,
        }),
      ],
    })
  );

  // Meeting Information Table (Editable Word Table)
  blocks.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              margins: { top: 70, bottom: 70, left: 100, right: 100 },
              borders: { top: thinGreyBorder, bottom: thinGreyBorder, left: thinGreyBorder, right: thinGreyBorder },
              children: [
                new Paragraph({
                  spacing: COMPACT_SPACING,
                  children: [
                    new TextRun({ text: "Meeting Date: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
                    new TextRun({ text: formatOfficialDate(docInput.date), size: 20, font: FONT_EN, color: COLOR_BLACK }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              margins: { top: 70, bottom: 70, left: 100, right: 100 },
              borders: { top: thinGreyBorder, bottom: thinGreyBorder, left: thinGreyBorder, right: thinGreyBorder },
              children: [
                new Paragraph({
                  spacing: COMPACT_SPACING,
                  children: [
                    new TextRun({ text: "Meeting Time: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
                    new TextRun({ text: formattedTime, size: 20, font: FONT_EN, color: COLOR_BLACK }),
                  ],
                }),
              ],
            }),
          ],
        }),
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              margins: { top: 70, bottom: 70, left: 100, right: 100 },
              borders: { top: thinGreyBorder, bottom: thinGreyBorder, left: thinGreyBorder, right: thinGreyBorder },
              children: [
                new Paragraph({
                  spacing: COMPACT_SPACING,
                  children: [
                    new TextRun({ text: "Reference No.: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
                    new TextRun({ text: docInput.referenceNo || "—", size: 20, font: FONT_EN, color: COLOR_BLACK }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              margins: { top: 70, bottom: 70, left: 100, right: 100 },
              borders: { top: thinGreyBorder, bottom: thinGreyBorder, left: thinGreyBorder, right: thinGreyBorder },
              children: [
                new Paragraph({
                  spacing: COMPACT_SPACING,
                  children: [
                    new TextRun({ text: "Venue / Platform: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
                    new TextRun({ text: docInput.meetingLocation || "—", size: 20, font: FONT_EN, color: COLOR_BLACK }),
                  ],
                }),
              ],
            }),
          ],
        }),
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              columnSpan: 2,
              margins: { top: 70, bottom: 70, left: 100, right: 100 },
              borders: { top: thinGreyBorder, bottom: thinGreyBorder, left: thinGreyBorder, right: thinGreyBorder },
              children: [
                new Paragraph({
                  spacing: COMPACT_SPACING,
                  children: [
                    new TextRun({ text: "Participants: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
                    new TextRun({
                      text: participantsList.length > 0 ? participantsList.join(", ") : "—",
                      size: 20,
                      font: FONT_EN,
                      color: COLOR_BLACK,
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  // Meeting Agenda
  if (cleanAgenda.length > 0) {
    blocks.push(buildSectionHeading("Meeting Agenda"));
    cleanAgenda.forEach((item, idx) => {
      const isUr = hasUrdu(item);
      blocks.push(
        new Paragraph({
          alignment: isUr ? AlignmentType.RIGHT : AlignmentType.JUSTIFIED,
          bidirectional: isUr || undefined,
          indent: { left: convertInchesToTwip(0.3), hanging: convertInchesToTwip(0.2) },
          spacing: STD_SPACING,
          children: [
            new TextRun({ text: `${idx + 1}. `, bold: true, size: 22, font: FONT_EN, color: COLOR_BLACK }),
            new TextRun({
              text: item,
              size: 22,
              font: isUr ? FONT_UR : FONT_EN,
              color: COLOR_BLACK,
              rightToLeft: isUr || undefined,
            }),
          ],
        })
      );
    });
  }

  // Discussion & Decisions
  blocks.push(buildSectionHeading("Discussion & Decisions"));
  blocks.push(...htmlToDocxBlocks(docInput.contentHtml, 22, false));

  // Key Decisions / Action Items / Next Meeting
  if (docInput.decisions || docInput.actionItems || docInput.nextMeeting) {
    blocks.push(buildSectionHeading("Summary & Action Items"));
    if (docInput.decisions) {
      blocks.push(
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          spacing: STD_SPACING,
          children: [
            new TextRun({ text: "Key Decisions: ", bold: true, size: 22, font: FONT_EN, color: COLOR_BLACK }),
            new TextRun({ text: docInput.decisions, size: 22, font: FONT_EN, color: COLOR_BLACK }),
          ],
        })
      );
    }
    if (docInput.actionItems) {
      blocks.push(
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          spacing: STD_SPACING,
          children: [
            new TextRun({ text: "Action Items & Responsibilities: ", bold: true, size: 22, font: FONT_EN, color: COLOR_BLACK }),
            new TextRun({ text: docInput.actionItems, size: 22, font: FONT_EN, color: COLOR_BLACK }),
          ],
        })
      );
    }
    if (docInput.nextMeeting) {
      blocks.push(
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          spacing: STD_SPACING,
          children: [
            new TextRun({ text: "Next Meeting: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
            new TextRun({ text: docInput.nextMeeting, size: 20, font: FONT_EN, color: COLOR_BLACK }),
          ],
        })
      );
    }
  }

  // Signatures at End of Document (Atomic Row, Right-Aligned Name & Designation)
  if (showPresident || showSecretary) {
    const cells: TableCell[] = [];
    if (showPresident) {
      cells.push(
        new TableCell({
          width: { size: showSecretary ? 46 : 100, type: WidthType.PERCENTAGE },
          borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
          children: [
            buildSignatureImageParagraph(includeSigs && docInput.usePresidentDigitalSignature !== false ? findActiveSignatureByName(profiles, docInput.presidentName || "Komail Ali Khan") : undefined, AlignmentType.RIGHT, 60),
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              border: { top: blackBorder },
              spacing: { before: 60, after: 40 },
              keepNext: true,
              children: [
                new TextRun({ text: docInput.presidentName || "Komail Ali Khan", bold: true, size: 22, font: FONT_EN, color: COLOR_BLACK }),
              ],
            }),
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              spacing: { before: 0, after: 0 },
              children: [new TextRun({ text: "President", size: 20, font: FONT_EN, color: COLOR_MUTED })],
            }),
          ],
        })
      );
    }
    if (showPresident && showSecretary) {
      cells.push(
        new TableCell({
          width: { size: 8, type: WidthType.PERCENTAGE },
          borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
          children: [new Paragraph({ text: "" })],
        })
      );
    }
    if (showSecretary) {
      cells.push(
        new TableCell({
          width: { size: showPresident ? 46 : 100, type: WidthType.PERCENTAGE },
          borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
          children: [
            buildSignatureImageParagraph(includeSigs && docInput.useSecretaryDigitalSignature !== false ? findActiveSignatureByName(profiles, docInput.secretaryName || "Danyal Siraj") : undefined, AlignmentType.RIGHT, 60),
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              border: { top: blackBorder },
              spacing: { before: 60, after: 40 },
              keepNext: true,
              children: [
                new TextRun({ text: docInput.secretaryName || "Danyal Siraj", bold: true, size: 22, font: FONT_EN, color: COLOR_BLACK }),
              ],
            }),
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              spacing: { before: 0, after: 0 },
              children: [new TextRun({ text: "Information Secretary", size: 20, font: FONT_EN, color: COLOR_MUTED })],
            }),
          ],
        })
      );
    }

    blocks.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder, insideHorizontal: noBorder, insideVertical: noBorder },
        rows: [new TableRow({ cantSplit: true, children: cells })],
      })
    );
  }

  return blocks;
}

function buildOfficialNotesBody(docInput: DocumentInput, profiles: SignatureProfile[], includeSigs: boolean): (Paragraph | Table)[] {
  const blocks: (Paragraph | Table)[] = [];
  const showPrepared = docInput.includePreparedBy !== false;
  const showApproved = docInput.includeApprovedBy !== false;

  // Reference Number & Date (10 pt, Right Aligned)
  blocks.push(
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { before: 0, after: 40, line: 276, lineRule: LineRuleType.AUTO },
      children: [
        new TextRun({ text: "Ref. No.: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
        new TextRun({ text: docInput.referenceNo || "—", size: 20, font: FONT_EN, color: COLOR_BLACK }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { before: 0, after: 160, line: 276, lineRule: LineRuleType.AUTO },
      children: [
        new TextRun({ text: "Date: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
        new TextRun({ text: formatOfficialDate(docInput.date), size: 20, font: FONT_EN, color: COLOR_BLACK }),
      ],
    })
  );

  // Subject / Title (16 pt Bold, Center Aligned, Dark Green)
  const subjectText = docInput.subject || docInput.title || "Official Note";
  const subjIsUr = hasUrdu(subjectText);
  blocks.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      bidirectional: subjIsUr || undefined,
      border: { bottom: subtleDivider },
      spacing: { before: 0, after: 180, line: 276, lineRule: LineRuleType.AUTO },
      children: [
        new TextRun({
          text: subjectText,
          bold: true,
          size: 32, // 16 pt Bold
          font: subjIsUr ? FONT_UR : FONT_EN,
          color: COLOR_GREEN,
          rightToLeft: subjIsUr || undefined,
        }),
      ],
    })
  );

  // Main Official Content (11 pt Arial, Justified, 1.15 spacing)
  blocks.push(...htmlToDocxBlocks(docInput.contentHtml, 22, false));

  // Signatures at End of Document (Prepared By & Approved By, Right Aligned Names & Designations)
  if (showPrepared || showApproved) {
    const cells: TableCell[] = [];
    if (showPrepared) {
      cells.push(
        new TableCell({
          width: { size: showApproved ? 46 : 100, type: WidthType.PERCENTAGE },
          borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
          children: [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              border: { bottom: subtleDivider },
              spacing: { before: 240, after: 80 },
              keepNext: true,
              children: [new TextRun({ text: "PREPARED BY", bold: true, size: 20, font: FONT_EN, color: COLOR_GREEN })],
            }),
            buildSignatureImageParagraph(includeSigs && docInput.usePreparedByDigitalSignature !== false ? findActiveSignatureByName(profiles, "Danyal Siraj") : undefined, AlignmentType.RIGHT, 60),
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              border: { top: blackBorder },
              spacing: { before: 40, after: 40 },
              keepNext: true,
              children: [new TextRun({ text: "Danyal Siraj", bold: true, size: 22, font: FONT_EN, color: COLOR_BLACK })],
            }),
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              spacing: { before: 0, after: 0 },
              children: [new TextRun({ text: "Information Secretary", size: 20, font: FONT_EN, color: COLOR_MUTED })],
            }),
          ],
        })
      );
    }
    if (showPrepared && showApproved) {
      cells.push(
        new TableCell({
          width: { size: 8, type: WidthType.PERCENTAGE },
          borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
          children: [new Paragraph({ text: "" })],
        })
      );
    }
    if (showApproved) {
      cells.push(
        new TableCell({
          width: { size: showPrepared ? 46 : 100, type: WidthType.PERCENTAGE },
          borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
          children: [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              border: { bottom: subtleDivider },
              spacing: { before: 240, after: 80 },
              keepNext: true,
              children: [new TextRun({ text: "APPROVED BY", bold: true, size: 20, font: FONT_EN, color: COLOR_GREEN })],
            }),
            buildSignatureImageParagraph(includeSigs && docInput.useApprovedByDigitalSignature !== false ? findActiveSignatureByName(profiles, "Komail Ali Khan") : undefined, AlignmentType.RIGHT, 60),
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              border: { top: blackBorder },
              spacing: { before: 40, after: 40 },
              keepNext: true,
              children: [new TextRun({ text: "Komail Ali Khan", bold: true, size: 22, font: FONT_EN, color: COLOR_BLACK })],
            }),
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              spacing: { before: 0, after: 0 },
              children: [new TextRun({ text: "President", size: 20, font: FONT_EN, color: COLOR_MUTED })],
            }),
          ],
        })
      );
    }

    blocks.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder, insideHorizontal: noBorder, insideVertical: noBorder },
        rows: [new TableRow({ cantSplit: true, children: cells })],
      })
    );
  }

  return blocks;
}

function buildRationSlipBody(docInput: DocumentInput, profiles: SignatureProfile[], includeSigs: boolean): (Paragraph | Table)[] {
  const blocks: (Paragraph | Table)[] = [];
  const richBlocks = htmlToDocxBlocks(docInput.contentHtml, 20, true);
  const selectedCount = docInput.selectedDeliveryPersons?.length || 0;
  const sigSpaceAfter = selectedCount >= 4 ? 140 : 240;

  // Main Title (16 pt Bold, Center Aligned)
  blocks.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      border: { bottom: blackBorder },
      spacing: { before: 0, after: 100, line: 252, lineRule: LineRuleType.AUTO },
      children: [
        new TextRun({ text: "RATION RECEIVING SLIP", bold: true, size: 32, font: FONT_EN, color: COLOR_BLACK }),
      ],
    })
  );

  // Receiving Date & Slip Reference No. (10 pt)
  blocks.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              margins: { top: 55, bottom: 55, left: 90, right: 90 },
              borders: { top: thinGreyBorder, bottom: thinGreyBorder, left: thinGreyBorder, right: thinGreyBorder },
              children: [
                new Paragraph({
                  spacing: COMPACT_SPACING,
                  children: [
                    new TextRun({ text: "Receiving Date: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
                    new TextRun({ text: docInput.date || "____/____/2027", size: 20, font: FONT_EN, color: COLOR_BLACK }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              margins: { top: 55, bottom: 55, left: 90, right: 90 },
              borders: { top: thinGreyBorder, bottom: thinGreyBorder, left: thinGreyBorder, right: thinGreyBorder },
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  spacing: COMPACT_SPACING,
                  children: [
                    new TextRun({ text: "Slip Reference No.: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
                    new TextRun({ text: docInput.referenceNo || "___________", size: 20, font: FONT_EN, color: COLOR_BLACK }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    }),
    new Paragraph({ text: "", spacing: { before: 0, after: 80 } })
  );

  // Two-Column Beneficiary Information Table (Compact MS Word Style)
  blocks.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        ...[
          ["1. Beneficiary Name", "راشن وصول کرنے والے کا نام", docInput.recipientName || ""],
          ["2. Mobile Number", "موبائل نمبر", docInput.recipientPhone || ""],
          ["3. Complete Address", "مکمل پتہ", docInput.recipientAddress || ""],
        ].map(
          ([en, ur, val]) =>
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: 40, type: WidthType.PERCENTAGE },
                  verticalAlign: VerticalAlign.CENTER,
                  margins: { top: 55, bottom: 55, left: 90, right: 90 },
                  borders: { top: thinGreyBorder, bottom: thinGreyBorder, left: thinGreyBorder, right: thinGreyBorder },
                  children: [
                    new Paragraph({
                      spacing: COMPACT_SPACING,
                      children: [
                        new TextRun({ text: `${en} / `, bold: true, size: 19, font: FONT_EN, color: COLOR_BLACK }),
                        new TextRun({ text: ur, bold: true, size: 18, font: FONT_UR, color: COLOR_BLACK, rightToLeft: true }),
                      ],
                    }),
                  ],
                }),
                new TableCell({
                  width: { size: 60, type: WidthType.PERCENTAGE },
                  verticalAlign: VerticalAlign.CENTER,
                  margins: { top: 55, bottom: 55, left: 90, right: 90 },
                  borders: { top: thinGreyBorder, bottom: thinGreyBorder, left: thinGreyBorder, right: thinGreyBorder },
                  children: [
                    new Paragraph({
                      alignment: hasUrdu(val) ? AlignmentType.RIGHT : AlignmentType.LEFT,
                      bidirectional: hasUrdu(val) || undefined,
                      spacing: COMPACT_SPACING,
                      children: [
                        new TextRun({
                          text: val,
                          size: 20,
                          font: hasUrdu(val) ? FONT_UR : FONT_EN,
                          color: COLOR_BLACK,
                          rightToLeft: hasUrdu(val) || undefined,
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            })
        ),
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 40, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.TOP,
              margins: { top: 55, bottom: 55, left: 90, right: 90 },
              borders: { top: thinGreyBorder, bottom: thinGreyBorder, left: thinGreyBorder, right: thinGreyBorder },
              children: [
                new Paragraph({
                  spacing: COMPACT_SPACING,
                  children: [
                    new TextRun({ text: "4. Ration Details / ", bold: true, size: 19, font: FONT_EN, color: COLOR_BLACK }),
                    new TextRun({ text: "راشن کی تفصیلات", bold: true, size: 18, font: FONT_UR, color: COLOR_BLACK, rightToLeft: true }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 60, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.TOP,
              margins: { top: 55, bottom: 55, left: 90, right: 90 },
              borders: { top: thinGreyBorder, bottom: thinGreyBorder, left: thinGreyBorder, right: thinGreyBorder },
              children: richBlocks,
            }),
          ],
        }),
      ],
    })
  );

  // Urdu Beneficiary Declaration
  blocks.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      bidirectional: true,
      border: { top: subtleDivider, bottom: subtleDivider },
      spacing: { before: 100, after: 120, line: 276, lineRule: LineRuleType.AUTO },
      children: [
        new TextRun({
          text: "میں تصدیق کرتا/کرتی ہوں کہ مجھے دستِ امید ویلفیئر کی جانب سے مذکورہ بالا راشن مکمل طور پر اور باعزت طریقے سے موصول ہو گیا ہے۔",
          bold: true,
          size: 20,
          color: COLOR_BLACK,
          font: FONT_UR,
          rightToLeft: true,
        }),
      ],
    })
  );

  // Compact 2-Column Side-by-Side Signatures
  blocks.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder, insideHorizontal: noBorder, insideVertical: noBorder },
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            // LEFT COLUMN: Recipient Signature / Thumb Impression
            new TableCell({
              width: { size: 48, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.TOP,
              borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
              children: [
                new Paragraph({
                  alignment: AlignmentType.LEFT,
                  spacing: { before: 0, after: 20 },
                  children: [
                    new TextRun({ text: "Recipient Signature / Thumb Impression", bold: true, size: 19, font: FONT_EN, color: COLOR_BLACK }),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  bidirectional: true,
                  border: { bottom: subtleDivider },
                  spacing: { before: 0, after: 80 },
                  children: [
                    new TextRun({ text: "وصول کنندہ کے دستخط / انگوٹھے کا نشان", bold: true, size: 18, font: FONT_UR, color: COLOR_BLACK, rightToLeft: true }),
                  ],
                }),
                new Paragraph({ text: "", spacing: { before: 0, after: 640 } }),
                new Paragraph({
                  border: { bottom: blackBorder },
                  children: [new TextRun({ text: "", size: 18 })],
                }),
              ],
            }),
            // SPACER
            new TableCell({
              width: { size: 4, type: WidthType.PERCENTAGE },
              borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
              children: [new Paragraph({ text: "" })],
            }),
            // RIGHT COLUMN: Authorized Representative / Delivery Person
            new TableCell({
              width: { size: 48, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.TOP,
              borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
              children: [
                new Paragraph({
                  alignment: AlignmentType.LEFT,
                  spacing: { before: 0, after: 20 },
                  children: [
                    new TextRun({ text: "Authorized Representative / Delivery Person", bold: true, size: 19, font: FONT_EN, color: COLOR_BLACK }),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  bidirectional: true,
                  border: { bottom: subtleDivider },
                  spacing: { before: 0, after: 60 },
                  children: [
                    new TextRun({ text: "نمائندہ / راشن پہنچانے والے کے دستخط", bold: true, size: 18, font: FONT_UR, color: COLOR_BLACK, rightToLeft: true }),
                  ],
                }),
                ...((docInput.selectedDeliveryPersons && docInput.selectedDeliveryPersons.length > 0)
                  ? docInput.selectedDeliveryPersons.flatMap((person, idx, arr) => [
                      ...(includeSigs && findActiveSignatureByName(profiles, person.name)?.imageDataUrl ? [buildSignatureImageParagraph(findActiveSignatureByName(profiles, person.name), AlignmentType.RIGHT, 30)] : []),
                      new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        spacing: { before: idx === 0 ? 40 : 60, after: sigSpaceAfter },
                        children: [
                          new TextRun({ text: person.name, bold: true, size: 18, font: FONT_EN, color: COLOR_BLACK }),
                          new TextRun({ text: ` | S/O ${person.fatherName} | ${person.mobile}`, size: 18, font: FONT_EN, color: COLOR_BLACK }),
                        ],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        border: idx < arr.length - 1 ? { bottom: subtleDivider } : undefined,
                        spacing: { before: 0, after: idx < arr.length - 1 ? 60 : 20 },
                        children: [
                          new TextRun({ text: "Signature: ___________________________", size: 18, font: FONT_EN, color: COLOR_BLACK }),
                        ],
                      }),
                    ])
                  : [
                      new Paragraph({ text: "", spacing: { before: 0, after: 640 } }),
                      new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        children: [
                          new TextRun({ text: "Signature: ___________________________", size: 18, font: FONT_EN, color: COLOR_BLACK }),
                        ],
                      }),
                    ]),
              ],
            }),
          ],
        }),
      ],
    })
  );

  return blocks;
}

function buildResignationLetterBody(
  docInput: DocumentInput,
  profiles: SignatureProfile[],
  includeSigs: boolean
): (Paragraph | Table)[] {
  const blocks: (Paragraph | Table)[] = [];
  const presidentProfile = findSignatoryByIdOrName(
    profiles,
    docInput.presidentSignatoryId,
    docInput.presidentName || "Komail Ali Khan"
  );
  const memberProfile = findSignatoryByIdOrName(
    profiles,
    docInput.memberSignatoryId,
    docInput.memberName
  );

  blocks.push(
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { before: 0, after: 40, line: 276, lineRule: LineRuleType.AUTO },
      children: [
        new TextRun({ text: "Ref. No.: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
        new TextRun({ text: docInput.referenceNo || "—", size: 20, font: FONT_EN, color: COLOR_BLACK }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { before: 0, after: 140, line: 276, lineRule: LineRuleType.AUTO },
      children: [
        new TextRun({ text: "Date: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
        new TextRun({ text: formatOfficialDate(docInput.date), size: 20, font: FONT_EN, color: COLOR_BLACK }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      border: { bottom: subtleDivider },
      spacing: { before: 0, after: 160, line: 276, lineRule: LineRuleType.AUTO },
      children: [
        new TextRun({
          text: docInput.subject || "Resignation from Organizational Position / Membership",
          bold: true,
          size: 28,
          font: FONT_EN,
          color: COLOR_GREEN,
        }),
      ],
    }),
    new Paragraph({
      spacing: STD_SPACING,
      children: [
        new TextRun({ text: "Member Name: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
        new TextRun({ text: docInput.memberName || "—", size: 20, font: FONT_EN, color: COLOR_BLACK }),
        new TextRun({ text: "    |    Father's Name: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
        new TextRun({ text: docInput.fatherName || "—", size: 20, font: FONT_EN, color: COLOR_BLACK }),
      ],
    }),
    new Paragraph({
      spacing: STD_SPACING,
      children: [
        new TextRun({ text: "Designation: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
        new TextRun({ text: docInput.memberDesignation || "—", size: 20, font: FONT_EN, color: COLOR_BLACK }),
        new TextRun({ text: "    |    Effective Date: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
        new TextRun({ text: formatOfficialDate(docInput.effectiveDate), size: 20, font: FONT_EN, color: COLOR_BLACK }),
      ],
    }),
    ...htmlToDocxBlocks(docInput.contentHtml, 22, false)
  );

  if (docInput.resignationReason) {
    blocks.push(
      new Paragraph({
        spacing: STD_SPACING,
        children: [
          new TextRun({ text: "Reason for Resignation: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
          new TextRun({ text: docInput.resignationReason, size: 20, font: FONT_EN, color: COLOR_BLACK }),
        ],
      })
    );
  }

  const showMember = docInput.includeMemberSignature !== false;
  const showPresident = docInput.includePresidentApprovalSignature !== false;
  if (showMember || showPresident) {
    const cells: TableCell[] = [];
    if (showMember) {
      cells.push(
        new TableCell({
          width: { size: showPresident ? 46 : 100, type: WidthType.PERCENTAGE },
          borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
          children: [
            buildSignatureImageParagraph(
              includeSigs && docInput.useMemberDigitalSignature !== false ? memberProfile : undefined,
              AlignmentType.LEFT,
              60
            ),
            new Paragraph({
              border: { top: blackBorder },
              spacing: { before: 40, after: 20 },
              children: [
                new TextRun({
                  text: docInput.memberName || memberProfile?.fullName || "Member",
                  bold: true,
                  size: 22,
                  font: FONT_EN,
                  color: COLOR_BLACK,
                }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({
                  text: docInput.memberDesignation || memberProfile?.designation || "Resigning Member",
                  size: 20,
                  font: FONT_EN,
                  color: COLOR_MUTED,
                }),
              ],
            }),
          ],
        })
      );
    }
    if (showPresident) {
      cells.push(
        new TableCell({
          width: { size: showMember ? 46 : 100, type: WidthType.PERCENTAGE },
          borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
          children: [
            buildSignatureImageParagraph(
              includeSigs && docInput.usePresidentApprovalDigitalSignature !== false ? presidentProfile : undefined,
              AlignmentType.RIGHT,
              60
            ),
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              border: { top: blackBorder },
              spacing: { before: 40, after: 20 },
              children: [
                new TextRun({
                  text: presidentProfile?.fullName || docInput.presidentName || "Komail Ali Khan",
                  bold: true,
                  size: 22,
                  font: FONT_EN,
                  color: COLOR_BLACK,
                }),
              ],
            }),
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [
                new TextRun({
                  text: presidentProfile?.designation || "President",
                  size: 20,
                  font: FONT_EN,
                  color: COLOR_MUTED,
                }),
              ],
            }),
          ],
        })
      );
    }
    blocks.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder, insideHorizontal: noBorder, insideVertical: noBorder },
        rows: [new TableRow({ cantSplit: true, children: cells })],
      })
    );
  }
  return blocks;
}

function buildWelcomeLetterBody(
  docInput: DocumentInput,
  profiles: SignatureProfile[],
  includeSigs: boolean
): (Paragraph | Table)[] {
  const blocks: (Paragraph | Table)[] = [];
  const presidentProfile = findSignatoryByIdOrName(
    profiles,
    docInput.presidentSignatoryId,
    docInput.presidentName || "Komail Ali Khan"
  );

  blocks.push(
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { before: 0, after: 40, line: 276, lineRule: LineRuleType.AUTO },
      children: [
        new TextRun({ text: "Ref. No.: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
        new TextRun({ text: docInput.referenceNo || "—", size: 20, font: FONT_EN, color: COLOR_BLACK }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { before: 0, after: 140, line: 276, lineRule: LineRuleType.AUTO },
      children: [
        new TextRun({ text: "Date: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
        new TextRun({ text: formatOfficialDate(docInput.date), size: 20, font: FONT_EN, color: COLOR_BLACK }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      border: { bottom: subtleDivider },
      spacing: { before: 0, after: 160, line: 276, lineRule: LineRuleType.AUTO },
      children: [
        new TextRun({
          text: docInput.subject || "Welcome to Dast-e-Umeed Welfare",
          bold: true,
          size: 28,
          font: FONT_EN,
          color: COLOR_GREEN,
        }),
      ],
    }),
    new Paragraph({
      spacing: STD_SPACING,
      children: [
        new TextRun({ text: "Member Name: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
        new TextRun({ text: docInput.memberName || "—", size: 20, font: FONT_EN, color: COLOR_BLACK }),
        new TextRun({ text: "    |    Membership ID: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
        new TextRun({ text: docInput.membershipId || "—", size: 20, font: FONT_EN, color: COLOR_BLACK }),
      ],
    }),
    new Paragraph({
      spacing: STD_SPACING,
      children: [
        new TextRun({ text: "Designation: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
        new TextRun({ text: docInput.memberDesignation || "—", size: 20, font: FONT_EN, color: COLOR_BLACK }),
        new TextRun({ text: "    |    Joining Date: ", bold: true, size: 20, font: FONT_EN, color: COLOR_BLACK }),
        new TextRun({ text: formatOfficialDate(docInput.joiningDate), size: 20, font: FONT_EN, color: COLOR_BLACK }),
      ],
    }),
    ...htmlToDocxBlocks(docInput.contentHtml, 22, false)
  );

  if (docInput.includePresidentApprovalSignature !== false) {
    blocks.push(
      buildSignatureImageParagraph(
        includeSigs && docInput.usePresidentApprovalDigitalSignature !== false ? presidentProfile : undefined,
        AlignmentType.LEFT,
        60
      ),
      new Paragraph({
        border: { top: blackBorder },
        spacing: { before: 40, after: 20 },
        children: [
          new TextRun({
            text: presidentProfile?.fullName || docInput.presidentName || "Komail Ali Khan",
            bold: true,
            size: 22,
            font: FONT_EN,
            color: COLOR_BLACK,
          }),
        ],
      }),
      new Paragraph({
        children: [
          new TextRun({
            text: presidentProfile?.designation || "President",
            size: 20,
            font: FONT_EN,
            color: COLOR_MUTED,
          }),
        ],
      })
    );
  }
  return blocks;
}

function buildExtraMetadataTable(docInput: DocumentInput): Table | null {
  const pairs: Array<[string, string]> = [];
  if (docInput.templateId === "membership_application") {
    pairs.push(
      ["Applicant", docInput.memberName || "—"],
      ["Father's Name", docInput.fatherName || "—"],
      ["Category", docInput.membershipCategory || "General Member"],
      ["Status", docInput.applicationStatus || "Pending"],
      ["Mobile", docInput.memberPhone || "—"],
      ["Address", docInput.completeAddress || "—"]
    );
  } else if (docInput.templateId === "appointment_letter") {
    pairs.push(
      ["Appointee", docInput.memberName || "—"],
      ["Designation", docInput.memberDesignation || "—"],
      ["Committee", docInput.departmentCommittee || "—"],
      ["Effective Date", formatOfficialDate(docInput.effectiveDate)]
    );
  } else if (docInput.templateId === "membership_confirmation") {
    pairs.push(
      ["Member", docInput.memberName || "—"],
      ["Membership ID", docInput.membershipId || "—"],
      ["Category", docInput.membershipCategory || "General Member"],
      ["Approval Date", formatOfficialDate(docInput.approvalDate)]
    );
  } else if (docInput.templateId === "donation_receipt") {
    pairs.push(
      ["Donor", docInput.donorName || "—"],
      ["Amount", docInput.donationAmount || "—"],
      ["Amount in Words", docInput.amountInWords || "—"],
      ["Payment Method", docInput.paymentMethod || "Bank Transfer"],
      ["Transaction Ref.", docInput.transactionRef || "—"],
      ["Purpose", docInput.donationPurpose || "Ration & Welfare Support"]
    );
  } else if (docInput.templateId === "warning_notice") {
    pairs.push(
      ["Recipient", docInput.memberName || "—"],
      ["Designation", docInput.recipientDesignation || docInput.memberDesignation || "—"],
      ["Notice Type", docInput.noticeType || "General Notice"],
      ["Response Deadline", docInput.responseDeadline ? formatOfficialDate(docInput.responseDeadline) : "As advised"]
    );
  } else if (docInput.templateId === "experience_certificate" || docInput.templateId === "volunteer_certificate") {
    pairs.push(
      ["Recipient", docInput.memberName || "—"],
      ["Father's Name", docInput.fatherName || "—"],
      ["Role / Designation", docInput.volunteerRole || docInput.memberDesignation || "—"],
      ["Service Period", docInput.servicePeriod || "—"]
    );
  }
  if (pairs.length === 0) return null;
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: pairs.map(
      ([k, v]) =>
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: k, bold: true, size: 20, font: FONT_EN })] })] }),
            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: v, size: 20, font: FONT_EN })] })] }),
          ],
        })
    ),
  });
}

function buildExtraTemplateBody(
  docInput: DocumentInput,
  profiles: SignatureProfile[],
  includeSigs: boolean
): (Paragraph | Table)[] {
  const presidentProfile = findSignatoryByIdOrName(
    profiles,
    docInput.presidentSignatoryId,
    docInput.presidentName || "Komail Ali Khan"
  );
  const sigPara =
    includeSigs && docInput.usePresidentApprovalDigitalSignature !== false
      ? buildSignatureImageParagraph(presidentProfile, AlignmentType.LEFT, 60)
      : new Paragraph({ text: "" });

  const rows: (Paragraph | Table)[] = [
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: STD_SPACING,
      children: [
        new TextRun({ text: "Ref. No.: ", bold: true, size: 20, font: FONT_EN }),
        new TextRun({ text: docInput.referenceNo || "—", size: 20, font: FONT_EN }),
        new TextRun({ text: "   |   Date: ", bold: true, size: 20, font: FONT_EN }),
        new TextRun({ text: formatOfficialDate(docInput.date), size: 20, font: FONT_EN }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      border: { bottom: subtleDivider },
      spacing: { before: 0, after: 140, line: 276, lineRule: LineRuleType.AUTO },
      children: [
        new TextRun({ text: docInput.title, bold: true, size: 28, font: FONT_EN, color: COLOR_GREEN }),
      ],
    }),
    ...(() => { const t = buildExtraMetadataTable(docInput); return t ? [t] : []; })(),
    ...htmlToDocxBlocks(docInput.contentHtml, 22, false),
  ];

  if (docInput.templateId === "meeting_attendance" && docInput.attendanceRows?.length) {
    const tblRows = [
      new TableRow({
        tableHeader: true,
        children: ["#", "Member Name", "Designation", "Status", "Signature"].map(
          (h) =>
            new TableCell({
              children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, size: 20, font: FONT_EN })] })],
            })
        ),
      }),
      ...docInput.attendanceRows.map(
        (r, i) =>
          new TableRow({
            children: [String(i + 1), r.name || "—", r.designation || "—", r.status, r.signatureNote || "_____"].map(
              (val) =>
                new TableCell({
                  children: [new Paragraph({ children: [new TextRun({ text: val, size: 20, font: FONT_EN })] })],
                })
            ),
          })
      ),
    ];
    return [...rows, new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: tblRows }), sigPara];
  }

  return [
    ...rows,
    sigPara,
    new Paragraph({
      border: { top: blackBorder },
      children: [
        new TextRun({
          text: presidentProfile?.fullName || docInput.presidentName || "Komail Ali Khan",
          bold: true,
          size: 22,
          font: FONT_EN,
        }),
      ],
    }),
  ];
}

export async function downloadDocumentDocx(docInput: DocumentInput, profiles: SignatureProfile[] = [], includeSigs = true): Promise<void> {
  const logoBytes = await getCleanLogoBytes();
  const isRation = docInput.templateId === "ration_slip";

  const bodyBlocks =
    docInput.templateId === "ration_slip"
      ? buildRationSlipBody(docInput, profiles, includeSigs)
      : docInput.templateId === "meeting_minutes"
      ? buildMinutesBody(docInput, profiles, includeSigs)
      : docInput.templateId === "resignation_letter"
      ? buildResignationLetterBody(docInput, profiles, includeSigs)
      : docInput.templateId === "welcome_letter"
      ? buildWelcomeLetterBody(docInput, profiles, includeSigs)
      : docInput.templateId === "official_notes" ? buildOfficialNotesBody(docInput, profiles, includeSigs) : buildExtraTemplateBody(docInput, profiles, includeSigs);

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: FONT_EN,
            size: 22, // 11 pt
            color: COLOR_BLACK,
          },
          paragraph: {
            alignment: AlignmentType.JUSTIFIED,
            spacing: STD_SPACING,
          },
        },
        heading1: {
          run: { font: FONT_EN, size: 26, bold: true, color: COLOR_GREEN },
          paragraph: { alignment: AlignmentType.LEFT, spacing: { before: 160, after: 120, line: 276, lineRule: LineRuleType.AUTO } },
        },
        heading2: {
          run: { font: FONT_EN, size: 24, bold: true, color: COLOR_BLACK },
          paragraph: { alignment: AlignmentType.LEFT, spacing: { before: 120, after: 120, line: 276, lineRule: LineRuleType.AUTO } },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertMillimetersToTwip(210),
              height: convertMillimetersToTwip(297),
            },
            margin: {
              top: convertInchesToTwip(1),
              bottom: convertInchesToTwip(1),
              left: convertInchesToTwip(1),
              right: convertInchesToTwip(1),
              header: convertInchesToTwip(0.35),
              footer: convertInchesToTwip(0.35),
            },
          },
        },
        headers: {
          default: buildExistingHeader(logoBytes),
        },
        footers: {
          default: buildExistingFooter(!isRation),
        },
        children: bodyBlocks,
      },
    ],
  });

  const safeRef = (docInput.referenceNo || docInput.date || "document").replace(/[^a-zA-Z0-9-_]/g, "-");
  const blob = await Packer.toBlob(doc);
  await saveBlobFile(blob, `Dast-e-Umeed-${docInput.templateId}-${safeRef}.docx`);
}

















