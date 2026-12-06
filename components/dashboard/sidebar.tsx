"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/shared/logo";
import { LogoMark } from "@/components/shared/logo-mark";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { SidebarWidgets } from "@/components/dashboard/sidebar-widgets";
import { useAuth } from "@/hooks/use-auth";
import { usePreferences } from "@/hooks/use-preferences";
import {
  LayoutDashboard,
  BookOpen,
  Bot,
  FileText,
  BarChart3,
  User,
  Settings,
  Bell,
  LogOut,
  ShieldCheck,
  LifeBuoy,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

const navItems = [
  { title: "Home", href: "/home", icon: LayoutDashboard },
  { title: "Study", href: "/study", icon: BookOpen },
  { title: "AI Tutor", href: "/ai", icon: Bot },
  { title: "Exams", href: "/exams", icon: FileText },
  { title: "Progress", href: "/progress", icon: BarChart3 },
];

const bottomItems = [
  { title: "Account", href: "/account", icon: User },
  { title: "Settings", href: "/settings", icon: Settings },
  { title: "Notifications", href: "/notifications", icon: Bell },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { sidebarCollapsed, setSidebarCollapsed, forceSidebarCollapsed, mounted } = usePreferences();
  // Renders expanded until the persisted preference loads (avoids a collapse "flash" on first
  // paint, same hydration-safety approach as the theme toggle). forceSidebarCollapsed is a
  // transient override (e.g. the topic page while fullscreen) layered on top, never persisted.
  const collapsed = (mounted && sidebarCollapsed) || forceSidebarCollapsed;

  return (
    <aside
      className={cn(
        "relative hidden lg:flex lg:flex-col lg:border-r bg-card overflow-visible transition-[width] duration-150",
        collapsed ? "lg:w-[72px]" : "lg:w-64"
      )}
    >
      {/* A small tab sitting fully outside the sidebar's edge (not overlapping it), vertically
          centered. Icon color uses --primary (not --card/--muted-foreground, which are
          deliberately near-neutral in every theme) so it's clearly recolored across all 6
          themes — violet on Light/Dark/Midnight, blue on Ocean, green on Forest, orange on
          Sunset — rather than living next to the logo, which looked cramped. */}
      {!forceSidebarCollapsed && (
        <button
          type="button"
          onClick={() => setSidebarCollapsed(!collapsed)}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="absolute top-1/2 left-full z-50 flex h-9 w-5 -translate-y-1/2 items-center justify-center rounded-r-md bg-card text-primary shadow-sm ring-1 ring-border transition-colors hover:bg-muted"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      )}

      {/* h-16 matches the Topbar's height exactly (components/dashboard/topbar.tsx) so the two
          border-b lines align across the full page width instead of stepping. */}
      <div className={cn("flex h-16 items-center border-b", collapsed ? "px-1" : "px-6")}>
        <Link href="/home" aria-label="Go to home" className="flex w-full items-center justify-center">
          {collapsed ? <LogoMark width={48} height={48} stretch /> : <Logo size="sm" />}
        </Link>
      </div>

      <div className="flex flex-1 flex-col overflow-x-hidden overflow-y-auto">
        <nav className="space-y-1 px-3 py-4">
          {navItems.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.title : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  collapsed && "justify-center px-0",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <item.icon className="h-5 w-5 shrink-0" />
                {!collapsed && item.title}
              </Link>
            );
          })}

          {(user?.role === "ADMIN" || user?.role === "EDITOR") && (
            <Link
              href="/admin/topics"
              title={collapsed ? (user?.role === "EDITOR" ? "Content" : "Admin") : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                collapsed && "justify-center px-0",
                pathname.startsWith("/admin")
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <ShieldCheck className="h-5 w-5 shrink-0" />
              {!collapsed && (user?.role === "EDITOR" ? "Content" : "Admin")}
            </Link>
          )}

          {user?.role === "SUPPORT" && (
            <Link
              href="/support/users"
              title={collapsed ? "Support" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                collapsed && "justify-center px-0",
                pathname.startsWith("/support")
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <LifeBuoy className="h-5 w-5 shrink-0" />
              {!collapsed && "Support"}
            </Link>
          )}
        </nav>

        <div className="border-t">
          <SidebarWidgets collapsed={collapsed} />
        </div>

        <div className="border-t px-3 py-4 space-y-1">
          {bottomItems.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.title : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  collapsed && "justify-center px-0",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <item.icon className="h-5 w-5 shrink-0" />
                {!collapsed && item.title}
              </Link>
            );
          })}

          <div className={cn("flex items-center py-2", collapsed ? "flex-col gap-2 px-0" : "justify-between px-3")}>
            <div className={cn("flex items-center gap-2", collapsed && "flex-col")}>
              <UserAvatar name={user?.name} image={user?.image} size="sm" />
              {!collapsed && (
                <span className="text-sm font-medium truncate max-w-[120px]">{user?.name || "User"}</span>
              )}
            </div>
            <div className={cn("flex items-center gap-1", collapsed && "flex-col")}>
              <ThemeToggle />
              <Button variant="ghost" size="icon-sm" onClick={() => logout()} title="Log out">
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
