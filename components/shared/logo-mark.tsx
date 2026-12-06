import { cn } from "@/lib/utils";

interface LogoMarkProps {
  className?: string;
  size?: number;
  width?: number;
  height?: number;
  /** Fills the full box (cropping/stretching as needed) instead of shrinking to fit inside it
   * with margins — for tight spaces (e.g. the collapsed sidebar) where the goal is to fill
   * the available room rather than preserve the source image's exact proportions. */
  stretch?: boolean;
}

// Icon-only "AA" mark, for places with no room for the full Logo wordmark — e.g. the collapsed
// sidebar. Same CSS-mask + bg-primary technique as Logo (components/shared/logo.tsx), so it
// automatically matches each theme's own primary color instead of a fixed black — violet on
// Light/Dark/Midnight, blue on Ocean, green on Forest, orange on Sunset.
export function LogoMark({ className, size = 32, width, height, stretch = false }: LogoMarkProps) {
  return (
    <span
      role="img"
      aria-label="Accora Academy"
      className={cn("inline-block shrink-0 bg-primary", className)}
      style={{
        width: width ?? size,
        height: height ?? size,
        WebkitMaskImage: "url(/logo-mark.png)",
        maskImage: "url(/logo-mark.png)",
        WebkitMaskSize: stretch ? "100% 100%" : "contain",
        maskSize: stretch ? "100% 100%" : "contain",
        WebkitMaskPosition: "center",
        maskPosition: "center",
        WebkitMaskRepeat: "no-repeat",
        maskRepeat: "no-repeat",
      }}
    />
  );
}
