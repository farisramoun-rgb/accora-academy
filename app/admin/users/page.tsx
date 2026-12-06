"use client";

import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Loading } from "@/components/shared/loading";
import { EmptyState } from "@/components/shared/empty-state";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Search, MoreVertical, UserCog, KeyRound, Ban, ShieldOff, CheckCircle2, CreditCard, Copy, Download, Trash2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { SubscriptionEditDialog, type AdminUserSubscription } from "@/components/admin/subscription-edit-dialog";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

interface AdminUser {
  id: string;
  name: string | null;
  email: string | null;
  role: "ADMIN" | "EDITOR" | "USER" | "SUPPORT";
  status: string;
  image: string | null;
  createdAt: string;
  lastActiveAt: string | null;
  subscription: AdminUserSubscription | null;
}

const STATUS_VARIANT: Record<string, "default" | "destructive" | "outline"> = {
  ACTIVE: "default",
  SUSPENDED: "outline",
  BANNED: "destructive",
};

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");

  const [confirmAction, setConfirmAction] = useState<{ user: AdminUser; type: "SUSPENDED" | "BANNED" } | null>(null);
  const [resetResult, setResetResult] = useState<{ user: AdminUser; tempPassword: string } | null>(null);
  const [editingSubscription, setEditingSubscription] = useState<AdminUser | null>(null);
  const [deletingUser, setDeletingUser] = useState<AdminUser | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);

  const fetchUsers = useCallback(async () => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (roleFilter !== "ALL") params.set("role", roleFilter);
    const res = await fetch(`/api/admin/users?${params.toString()}`);
    const data = await res.json();
    setUsers(data.data ?? []);
  }, [search, roleFilter]);

  useEffect(() => {
    setLoading(true);
    fetchUsers().finally(() => setLoading(false));
  }, [fetchUsers]);

  async function handleRoleChange(u: AdminUser, role: string) {
    await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    fetchUsers();
  }

  async function handleStatusChange(u: AdminUser, status: string) {
    await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    fetchUsers();
  }

  async function handleResetPassword(u: AdminUser) {
    const res = await fetch(`/api/admin/users/${u.id}/reset-password`, { method: "POST" });
    const data = await res.json();
    if (data.tempPassword) setResetResult({ user: u, tempPassword: data.tempPassword });
  }

  async function handleImpersonate(u: AdminUser) {
    const res = await fetch(`/api/admin/users/${u.id}/impersonate`, { method: "POST" });
    const data = await res.json();
    if (data.redirectTo) window.location.href = data.redirectTo;
    else alert(data.error ?? "Could not impersonate this user.");
  }

  function handleExportData(u: AdminUser) {
    window.location.href = `/api/admin/compliance/users/${u.id}/export`;
  }

  async function handleDeleteAccount() {
    if (!deletingUser) return;
    setDeleting(true);
    const res = await fetch(`/api/admin/compliance/users/${deletingUser.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    setDeleting(false);
    if (!res.ok) {
      toast.error(data.error || "Failed to delete account");
      return;
    }
    toast.success("Account and all associated data deleted");
    setDeletingUser(null);
    setDeleteConfirmText("");
    fetchUsers();
  }

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;

  return (
    <div className="space-y-6">
      <PageHeader title="Users" description="Search accounts, manage roles, and handle support actions." />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64 pl-8"
          />
        </div>
        <Select value={roleFilter} onValueChange={(v) => v && setRoleFilter(v)}>
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Roles</SelectItem>
            <SelectItem value="ADMIN">Admin</SelectItem>
            <SelectItem value="EDITOR">Editor</SelectItem>
            <SelectItem value="SUPPORT">Support</SelectItem>
            <SelectItem value="USER">Student</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {users.length === 0 ? (
        <EmptyState title="No users found" description="Try a different search or filter." />
      ) : (
        <div className="space-y-1">
          {users.map((u) => {
            const isSelf = u.id === currentUser?.id;
            return (
              <div key={u.id} className="flex items-center gap-3 rounded-lg border p-3">
                <UserAvatar name={u.name} image={u.image} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {u.name ?? "—"} {isSelf && <span className="text-xs text-muted-foreground">(you)</span>}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                </div>

                <Select value={u.role} onValueChange={(v) => v && handleRoleChange(u, v)} disabled={isSelf}>
                  <SelectTrigger className="w-28">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ADMIN">Admin</SelectItem>
                    <SelectItem value="EDITOR">Editor</SelectItem>
                    <SelectItem value="SUPPORT">Support</SelectItem>
                    <SelectItem value="USER">Student</SelectItem>
                  </SelectContent>
                </Select>

                <Badge variant={STATUS_VARIANT[u.status] ?? "outline"}>{u.status}</Badge>

                <button onClick={() => setEditingSubscription(u)} className="shrink-0">
                  <Badge variant="outline" className="flex items-center gap-1">
                    <CreditCard className="h-3 w-3" />
                    {u.subscription?.plan ?? "STARTER"}
                  </Badge>
                </button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="icon-sm" variant="ghost">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => handleResetPassword(u)}>
                      <KeyRound className="h-4 w-4" />
                      Reset Password
                    </DropdownMenuItem>
                    {u.role === "USER" && (
                      <DropdownMenuItem onClick={() => handleImpersonate(u)}>
                        <UserCog className="h-4 w-4" />
                        Impersonate
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem onClick={() => handleExportData(u)}>
                      <Download className="h-4 w-4" />
                      Export Data (GDPR)
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    {u.status !== "ACTIVE" ? (
                      <DropdownMenuItem onClick={() => handleStatusChange(u, "ACTIVE")} disabled={isSelf}>
                        <CheckCircle2 className="h-4 w-4" />
                        Reactivate
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem
                        onClick={() => setConfirmAction({ user: u, type: "SUSPENDED" })}
                        disabled={isSelf}
                      >
                        <ShieldOff className="h-4 w-4" />
                        Suspend
                      </DropdownMenuItem>
                    )}
                    {u.status !== "BANNED" && (
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => setConfirmAction({ user: u, type: "BANNED" })}
                        disabled={isSelf}
                      >
                        <Ban className="h-4 w-4" />
                        Ban
                      </DropdownMenuItem>
                    )}
                    {u.role !== "ADMIN" && (
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => setDeletingUser(u)}
                        disabled={isSelf}
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete Account &amp; Data
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          })}
        </div>
      )}

      <AlertDialog open={!!confirmAction} onOpenChange={(open) => !open && setConfirmAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction?.type === "BANNED" ? "Ban" : "Suspend"} {confirmAction?.user.name ?? confirmAction?.user.email}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              They will immediately lose the ability to sign in until reactivated.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (confirmAction) handleStatusChange(confirmAction.user, confirmAction.type);
                setConfirmAction(null);
              }}
            >
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!resetResult} onOpenChange={(open) => !open && setResetResult(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Temporary Password</DialogTitle>
            <DialogDescription>
              Share this with {resetResult?.user.name ?? resetResult?.user.email} securely. It won&apos;t be shown again.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2 rounded-lg border bg-muted p-3 font-mono text-sm">
            <span className="flex-1 break-all">{resetResult?.tempPassword}</span>
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={() => resetResult && navigator.clipboard.writeText(resetResult.tempPassword)}
            >
              <Copy className="h-4 w-4" />
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {editingSubscription && (
        <SubscriptionEditDialog
          open={!!editingSubscription}
          onOpenChange={(open) => !open && setEditingSubscription(null)}
          userId={editingSubscription.id}
          userLabel={editingSubscription.name ?? editingSubscription.email ?? ""}
          initial={editingSubscription.subscription}
          onSaved={fetchUsers}
        />
      )}

      <Dialog
        open={!!deletingUser}
        onOpenChange={(open) => {
          if (!open) {
            setDeletingUser(null);
            setDeleteConfirmText("");
          }
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete {deletingUser?.name ?? deletingUser?.email}?</DialogTitle>
            <DialogDescription>
              This permanently deletes the account and all associated data (progress, exams, payments, chats). This
              cannot be undone. Type the email address to confirm.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label>{deletingUser?.email}</Label>
            <Input value={deleteConfirmText} onChange={(e) => setDeleteConfirmText(e.target.value)} placeholder="Type email to confirm" />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeletingUser(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteConfirmText !== deletingUser?.email || deleting}
              onClick={handleDeleteAccount}
            >
              {deleting ? "Deleting..." : "Delete Permanently"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
