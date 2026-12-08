import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/shared/logo";
import { LifeBuoy } from "lucide-react";
import { SupportSidebar, SupportMobileNav } from "@/components/support/support-sidebar";
import { auth } from "@/lib/auth";

export default async function SupportLayout({ children }: { children: React.ReactNode }) {
  // See app/admin/layout.tsx — staff area access is enforced server-side here instead of in
  // middleware, which now only runs on /api/** to save Workers CPU.
  const session = await auth();
  if (!session?.user) redirect("/login?callbackUrl=/support");
  if (session.user.role !== "ADMIN" && session.user.role !== "SUPPORT") redirect("/home");

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="flex h-20 items-center justify-between border-b bg-card px-6">
        <div className="flex items-center gap-3">
          <Logo size="sm" />
          <span className="flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
            <LifeBuoy className="h-3.5 w-3.5" />
            Support
          </span>
        </div>
        <Link href="/home" className="text-sm text-muted-foreground hover:text-foreground">
          Back to Dashboard
        </Link>
      </header>
      <div className="mx-auto flex max-w-7xl gap-8 p-6">
        <div className="hidden lg:block">
          <SupportSidebar />
        </div>
        <main className="min-w-0 flex-1">
          <div className="lg:hidden">
            <SupportMobileNav />
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
