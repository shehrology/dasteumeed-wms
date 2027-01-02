import type { ParsedBlock } from "../types/document";

const URDU_REGEX = /[\u0600-\u06FF]/;

export function formatOfficialDate(dateStr?: string): string {
  if (!dateStr) return "—";
  const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return dateStr;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  if (monthIdx < 0 || monthIdx > 11) return dateStr;
  return `${months[monthIdx]} ${day}, ${year}`;
}

export function hasUrdu(text: string): boolean {
  return URDU_REGEX.test(text);
}

export function formatMeetingTime(timeValue?: string): string {
  if (!timeValue) return "—";
  const trimmed = timeValue.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return trimmed;
  let hours = parseInt(match[1], 10);
  const minutes = match[2];
  const period = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  const hh = String(hours).padStart(2, "0");
  return `${hh}:${minutes} ${period} PKT`;
}

export function parseRawText(raw: string): ParsedBlock[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const isUrdu = hasUrdu(line);
      if (/^[-*•]\s+/.test(line)) {
        return { kind: "bullet", text: line.replace(/^[-*•]\s+/, ""), isUrdu };
      }
      if (/^(#{1,3}\s+|agenda:|decisions:|action items:|discussion:|notes:|instructions:)/i.test(line)) {
        return { kind: "heading", text: line.replace(/^#{1,3}\s+/, ""), isUrdu };
      }
      return { kind: "paragraph", text: line, isUrdu };
    });
}

export function paginateBlocks<T>(items: T[], firstPageSize: number, nextPageSize: number): T[][] {
  if (items.length === 0) return [[]];
  const pages: T[][] = [];
  pages.push(items.slice(0, firstPageSize));
  let idx = firstPageSize;
  while (idx < items.length) {
    pages.push(items.slice(idx, idx + nextPageSize));
    idx += nextPageSize;
  }
  return pages;
}

