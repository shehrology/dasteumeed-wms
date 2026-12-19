export function OrgLogo({
  className = "h-8 w-8",
  alt = "Dast-e-Umeed Welfare",
}: {
  className?: string;
  alt?: string;
}) {
  return (
    <img
      src="/logo.png"
      alt={alt}
      data-org-logo="true"
      className={`object-contain shrink-0 ${className}`}
    />
  );
}
