import { cn } from "@/lib/utils";

/** Initials-circle avatar for a post's authorName — same simple pattern already used for real
 * testimonials (components/landing/testimonials-section.tsx), since blog authors are a plain
 * name string, not a full user account with a profile image. */
export function AuthorAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary",
        className
      )}
    >
      {name.charAt(0).toUpperCase()}
    </div>
  );
}
