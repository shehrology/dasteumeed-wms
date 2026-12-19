import React from "react";
import { Shield } from "lucide-react";

export function OrgLogo({
  className = "h-8 w-8",
  alt = "Dast-e-Umeed Welfare",
}: {
  className?: string;
  alt?: string;
}) {
  const [failed, setFailed] = React.useState(false);
  if (failed) {
    return (
      <div className={`bg-primary-600 rounded-lg flex items-center justify-center shrink-0 ${className}`}>
        <Shield className="h-5 w-5 text-white" />
      </div>
    );
  }
  return (
    <img
      src="/logo.png"
      alt={alt}
      data-org-logo="true"
      onError={() => setFailed(true)}
      className={`object-contain shrink-0 ${className}`}
    />
  );
}
