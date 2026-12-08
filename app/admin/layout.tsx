import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/shared/logo";
import { ShieldCheck } from "lucide-react";
import { AdminSidebar, AdminMobileNav } from "@/components/admin/admin-sidebar";
import { auth } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  // Enforced here rather than in middleware: page middleware no longer runs on any route
  // except /api/** (it was consuming the entire Workers free-tier CPU budget).
  if (!session?.user) redirect("/login?callbackUrl=/admin");
  if (session.user.role !== "ADMIN" && session.user.role !== "EDITOR") redirect("/home");
  // Editors legitimately land on this same layout (see requireContentEditorSession /
  // AdminSidebar's content-only item set) — the badge was hardcoded to "Admin" regardless of
  // which role actually got them here.
  const roleLabel = session?.user?.role === "EDITOR" ? "Editor" : "Admin";

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="flex h-20 items-center justify-between border-b bg-card px-6">
        <div className="flex items-center gap-3">
          <Logo size="sm" />
          <span className="flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
            <ShieldCheck className="h-3.5 w-3.5" />
            {roleLabel}
          </span>
        </div>
        <Link href="/home" className="text-sm text-muted-foreground hover:text-foreground">
          Back to Dashboard
        </Link>
      </header>
      <div className="mx-auto flex max-w-7xl gap-8 p-6">
        <div className="hidden lg:block">
          <AdminSidebar />
        </div>
        <main className="min-w-0 flex-1">
          <div className="lg:hidden">
            <AdminMobileNav />
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
