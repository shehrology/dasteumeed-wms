import React from "react";

interface SignatureImageProps {
  src?: string | null;
  alt: string;
  maxHeightPx?: number;
  maxWidthPx?: number;
  scale?: number;
  align?: "left" | "center" | "right";
}

export const SignatureImage: React.FC<SignatureImageProps> = ({
  src,
  alt,
  maxHeightPx = 64,
  maxWidthPx = 200,
  scale = 1,
  align = "center",
}) => {
  if (!src) return null;

  const safeScale = Number.isFinite(scale) && scale > 0 ? Math.min(2.2, Math.max(0.5, scale)) : 1;
  const targetHeight = Math.round(maxHeightPx * safeScale);
  const targetMaxWidth = Math.round(maxWidthPx * safeScale);

  const justify =
    align === "left" ? "justify-start" : align === "right" ? "justify-end" : "justify-center";

  return (
    <div
      className={`flex ${justify} items-end w-full pointer-events-none select-none`}
      style={{ minHeight: `${Math.max(maxHeightPx, targetHeight)}px` }}
    >
      <img
        src={src}
        alt={alt}
        style={{
          height: `${targetHeight}px`,
          maxWidth: `min(100%, ${targetMaxWidth}px)`,
          width: "auto",
          objectFit: "contain",
        }}
        className="block"
      />
    </div>
  );
};
