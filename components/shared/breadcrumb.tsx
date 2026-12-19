"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface BreadcrumbItem {
  label: string;
  href: string;
}

interface BreadcrumbProps {
  items: BreadcrumbItem[];
}

/**
 * Breadcrumbs with BreadcrumbList JSON-LD schema (per marketingskills schema skill).
 * Renders a visible breadcrumb trail plus invisible structured data for search engines.
 */
export function Breadcrumb({ items }: BreadcrumbProps) {
  const lastIndex = items.length - 1;
  const schemaJson = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      item: item.href,
    })),
  });

  return (
    <>
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-widest text-muted-foreground"
      >
        {items.map((item, index) => {
          const isLast = index === lastIndex;
          const linkClass = cn(
            "transition-colors",
            isLast ? "text-foreground" : "text-muted-foreground",
          );
          return (
            <Link
              key={item.href}
              href={item.href}
              className={linkClass}
              aria-current={isLast ? "page" : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* BreadcrumbList JSON-LD schema for search engines */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: schemaJson }} />
    </>
  );
}
