"use client";

import { Sidebar } from "@/components/dashboard/sidebar";
import { Topbar } from "@/components/dashboard/topbar";
import { ImpersonationBanner } from "@/components/dashboard/impersonation-banner";
import { ServiceWorkerRegister } from "@/components/shared/sw-register";
import { SessionGuard } from "@/components/shared/session-guard";
import { PreferencesProvider } from "@/hooks/use-preferences";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PreferencesProvider>
      <div className="flex h-dvh flex-col overflow-hidden">
        <ServiceWorkerRegister />
        <SessionGuard />
        <ImpersonationBanner />
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <Sidebar />
          <div className="ml-3 flex min-h-0 flex-1 flex-col overflow-hidden">
            <Topbar />
            <main data-slot="dashboard-main" className="min-h-0 flex-1 overflow-y-auto p-4 lg:p-6">
              {children}
            </main>
          </div>
        </div>
      </div>
    </PreferencesProvider>
  );
}
