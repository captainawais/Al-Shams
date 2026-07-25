import { getInitials } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

interface BrandLogoProps {
  /** The business's own logo URL — pass a thumbnail where one's available. */
  logoUrl: string | null | undefined;
  /** Business name, used for the alt text and the initials fallback. */
  name: string;
  className?: string;
}

/**
 * The one place the business logo actually renders. Always `object-fit:
 * contain` (never stretched/cropped) and centered; falls back to the
 * business's initials on a neutral tile if no logo has been uploaded yet, so
 * no screen ever shows a broken image.
 */
export function BrandLogo({ logoUrl, name, className }: BrandLogoProps) {
  if (!logoUrl) {
    return (
      <div
        className={cn(
          "flex items-center justify-center rounded-md bg-primary/10 font-semibold text-primary",
          className
        )}
      >
        {getInitials(name || "?") || "?"}
      </div>
    );
  }

  return (
    <div className={cn("flex items-center justify-center overflow-hidden rounded-md bg-transparent", className)}>
      <img src={logoUrl} alt={name} className="h-full w-full object-contain" />
    </div>
  );
}
