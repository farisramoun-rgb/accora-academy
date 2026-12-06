import { cn } from "@/lib/utils";

interface SectionTitleProps {
  children: React.ReactNode;
  description?: string;
  className?: string;
}

export function SectionTitle({ children, description, className }: SectionTitleProps) {
  return (
    <div className={cn("space-y-1", className)}>
      <h2 className="text-2xl font-bold tracking-tight">{children}</h2>
      {description && (
        <p className="text-muted-foreground">{description}</p>
      )}
    </div>
  );
}
