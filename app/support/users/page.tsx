"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Loading } from "@/components/shared/loading";
import { EmptyState } from "@/components/shared/empty-state";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Search, CreditCard } from "lucide-react";

interface SupportUser {
  id: string;
  name: string | null;
  email: string | null;
  status: string;
  image: string | null;
  createdAt: string;
  lastActiveAt: string | null;
  subscription: { plan: string; status: string } | null;
}

const STATUS_VARIANT: Record<string, "default" | "destructive" | "outline"> = {
  ACTIVE: "default",
  SUSPENDED: "outline",
  BANNED: "destructive",
};

export default function SupportUsersPage() {
  const [users, setUsers] = useState<SupportUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const fetchUsers = useCallback(async () => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    const res = await fetch(`/api/support/users?${params.toString()}`);
    const data = await res.json();
    setUsers(data.data ?? []);
  }, [search]);

  useEffect(() => {
    Promise.resolve().then(() => setLoading(true));
    const t = setTimeout(() => fetchUsers().finally(() => setLoading(false)), 200);
    return () => clearTimeout(t);
  }, [fetchUsers]);

  return (
    <div className="space-y-6">
      <PageHeader title="Students" description="Search accounts to view diagnostics, tickets, and subscription details." />

      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-8"
        />
      </div>

      {loading ? (
        <Loading size="lg" className="min-h-[30vh]" />
      ) : users.length === 0 ? (
        <EmptyState title="No students found" description="Try a different search." />
      ) : (
        <div className="space-y-1">
          {users.map((u) => (
            <Link
              key={u.id}
              href={`/support/users/${u.id}`}
              className="flex items-center gap-3 rounded-lg border p-3 hover:bg-muted/50"
            >
              <UserAvatar name={u.name} image={u.image} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{u.name ?? "—"}</p>
                <p className="truncate text-xs text-muted-foreground">{u.email}</p>
              </div>
              <Badge variant={STATUS_VARIANT[u.status] ?? "outline"}>{u.status}</Badge>
              <Badge variant="outline" className="flex items-center gap-1">
                <CreditCard className="h-3 w-3" />
                {u.subscription?.plan ?? "FREE"}
              </Badge>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
