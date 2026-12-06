import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
}

// The source file is a 1024x1024 square with the wordmark sitting in a thin band across the
// vertical middle (huge empty padding above/below) — a 3:1 box + cover-sized mask crops
// straight to that band. Recolored via CSS mask (bg-primary shows through the shape) rather
// than rendered as an <img>, so it automatically matches each theme's own primary color
// instead of a fixed black — violet on Light/Dark, blue on Ocean, green on Forest, etc.
const WIDTHS = { sm: 168, md: 210, lg: 252 };

export function Logo({ className, size = "md" }: LogoProps) {
  const width = WIDTHS[size];
  const height = Math.round(width / 3);

  return (
    <span
      role="img"
      aria-label="Accora Academy"
      className={cn("inline-block shrink-0 bg-primary", className)}
      style={{
        width,
        height,
        WebkitMaskImage: "url(/logo.png)",
        maskImage: "url(/logo.png)",
        WebkitMaskSize: "cover",
        maskSize: "cover",
        WebkitMaskPosition: "center",
        maskPosition: "center",
        WebkitMaskRepeat: "no-repeat",
        maskRepeat: "no-repeat",
      }}
    />
  );
}
