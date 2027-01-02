export const A4_WIDTH_PX = 794;   // 210mm at 96 DPI
export const A4_HEIGHT_PX = 1123; // 297mm at 96 DPI

/**
 * Shared DOM block extractor used by BOTH PaginatedPreview and documentPdf
 * so live preview page breaks, typography, and downloaded PDFs match 1:1.
 */
export function extractFlowBlocks(mainEl: HTMLElement): HTMLElement[] {
  const rootWrapper = mainEl.firstElementChild as HTMLElement | null;
  if (!rootWrapper) return [];

  const blocks: HTMLElement[] = [];
  const rootClasses = rootWrapper.className;
  const typoClasses = rootClasses
    .replace(/\bspace-y-[^\s]+/g, "")
    .replace(/\bmin-h-\[[^\]]+\]/g, "")
    .trim();

  const wrapItem = (el: HTMLElement, extraClass = ""): HTMLElement => {
    const box = document.createElement("div");
    box.className = `${typoClasses} ${extraClass}`.trim();
    box.style.marginBottom = "12px";
    box.style.flexShrink = "0";
    box.appendChild(el.cloneNode(true));
    return box;
  };

  for (const child of Array.from(rootWrapper.children) as HTMLElement[]) {
    if (child.classList.contains("signature-block")) {
      const sigWrap = document.createElement("div");
      sigWrap.className = typoClasses;
      sigWrap.dataset.isSignature = "true";
      sigWrap.style.flexShrink = "0";
      sigWrap.appendChild(child.cloneNode(true));
      blocks.push(sigWrap);
      continue;
    }

    if (child.classList.contains("rich-doc-content")) {
      const richClasses = child.className.replace(/min-h-\[[^\]]+\]/g, "").trim();
      const richChildren = Array.from(child.children) as HTMLElement[];
      if (richChildren.length === 0) {
        blocks.push(wrapItem(child, richClasses));
      } else {
        for (const rc of richChildren) {
          blocks.push(wrapItem(rc, richClasses));
        }
      }
      continue;
    }

    const nestedRich = child.querySelector(":scope > .rich-doc-content") as HTMLElement | null;
    if (nestedRich) {
      const heading = child.querySelector(":scope > h3, :scope > h2") as HTMLElement | null;
      const richClasses = nestedRich.className.replace(/min-h-\[[^\]]+\]/g, "").trim();
      const richChildren = Array.from(nestedRich.children) as HTMLElement[];

      if (heading && richChildren.length > 0) {
        const firstGroup = document.createElement("div");
        firstGroup.className = typoClasses;
        firstGroup.style.marginBottom = "12px";
        firstGroup.style.flexShrink = "0";
        firstGroup.appendChild(heading.cloneNode(true));
        const firstRichWrap = document.createElement("div");
        firstRichWrap.className = richClasses;
        firstRichWrap.appendChild(richChildren[0].cloneNode(true));
        firstGroup.appendChild(firstRichWrap);
        blocks.push(firstGroup);

        for (let i = 1; i < richChildren.length; i++) {
          blocks.push(wrapItem(richChildren[i], richClasses));
        }
      } else {
        blocks.push(wrapItem(child));
      }
      continue;
    }

    blocks.push(wrapItem(child));
  }

  return blocks;
}