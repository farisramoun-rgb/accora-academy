"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { FileText, HelpCircle, ClipboardList, Bot, Users, GraduationCap, BarChart3, DollarSign, ShieldCheck, Flag, Quote, Newspaper, SlidersHorizontal } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

const contentItems = [
  { title: "Topics", href: "/admin/topics", icon: FileText },
  { title: "Question Bank", href: "/admin/questions", icon: HelpCircle },
  { title: "Exam Templates", href: "/admin/exam-templates", icon: ClipboardList },
  { title: "Blog", href: "/admin/blog", icon: Newspaper },
  { title: "AI Oversight", href: "/admin/ai-oversight", icon: Bot },
];

const platformItems = [
  { title: "Testimonials", href: "/admin/testimonials", icon: Quote },
  { title: "Users", href: "/admin/users", icon: Users },
  { title: "Curriculum", href: "/admin/curriculum", icon: GraduationCap },
  { title: "Analytics", href: "/admin/analytics", icon: BarChart3 },
  { title: "AI Controls", href: "/admin/ai-controls", icon: SlidersHorizontal },
  { title: "Monetization", href: "/admin/monetization", icon: DollarSign },
  { title: "Compliance", href: "/admin/compliance", icon: ShieldCheck },
  { title: "Moderation", href: "/admin/moderation", icon: Flag },
];

function NavGroup({
  label,
  items,
  pathname,
}: {
  label: string | null;
  items: typeof contentItems;
  pathname: string;
}) {
  return (
    <div className="space-y-1">
      {label && (
        <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
      )}
      {items.map((item) => {
        const isActive = pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <item.icon className="h-4 w-4 shrink-0" />
            {item.title}
          </Link>
        );
      })}
    </div>
  );
}

export function AdminSidebar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  return (
    <nav className="w-56 shrink-0 space-y-5">
      <NavGroup label={isAdmin ? "Content" : null} items={contentItems} pathname={pathname} />
      {isAdmin && <NavGroup label="Platform" items={platformItems} pathname={pathname} />}
    </nav>
  );
}

// Below the lg breakpoint the sidebar is hidden (matches the main dashboard's own
// sidebar, which is desktop-only), so this single-line scrollable strip stands in as the
// only way to move between admin pages on mobile — dropping it would strand mobile admins.
export function AdminMobileNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const items = user?.role === "ADMIN" ? [...contentItems, ...platformItems] : contentItems;

  return (
    <nav className="mb-4 flex gap-1 overflow-x-auto border-b">
      {items.map((item) => {
        const isActive = pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors",
              isActive
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <item.icon className="h-4 w-4" />
            {item.title}
          </Link>
        );
      })}
    </nav>
  );
}
