function isIosDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

/**
 * Reliable file save across Desktop Chrome/Edge, Android Chrome, and iOS Safari.
 * On iOS, prefers Web Share API (Save to Files / Share) when supported, and falls back
 * to a delayed-revocation Blob download / viewer so Safari never drops the file.
 */
export async function saveBlobFile(blob: Blob, fileName: string): Promise<void> {
  if (isIosDevice() && typeof navigator.share === "function") {
    try {
      const file = new File([blob], fileName, { type: blob.type || "application/octet-stream" });
      if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: fileName });
        return;
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      // Fall through to Blob URL download
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();

  // Delay revocation so iOS Safari and slower mobile browsers finish handing off the Blob
  window.setTimeout(() => URL.revokeObjectURL(url), 15000);
}
