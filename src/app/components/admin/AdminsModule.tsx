import { useState } from "react";
import { Mail, Plus, ShieldCheck, Trash2, X } from "../brand/icons";
import { DataTable } from "../brand/DataTable";
import { EmptyState } from "../brand/EmptyState";
import { LoadingTable } from "../brand/Loader";
import { ViewToggle, useViewMode } from "../brand/ViewToggle";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Badge } from "../ui/badge";
import { Dropdown, type DropdownOption } from "../brand/Dropdown";
import { useConfirm } from "../brand/Confirm";
import { useAdmins } from "../../hooks/useCandidates";
import type { AdminUser, AdminRole } from "../../hooks/useCandidates";
import { useAuth } from "../../context/AuthContext";
import { axiosDelete, axiosPost } from "../../lib/api";
import { toast } from "react-toastify";
import { formatDate } from "../../lib/format";
import { useQueryClient } from "@tanstack/react-query";

const ROLES: DropdownOption<AdminRole>[] = [
  { value: "super_admin", label: "Super admin", hint: "Full access" },
  { value: "admin", label: "Admin", hint: "Manages everything" },
  { value: "editor", label: "Editor", hint: "Content only" },
  { value: "viewer", label: "Viewer", hint: "Read only" },
];

const AdminsModule = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const { data: admins, isLoading } = useAdmins(!!user && user.role === "admin");

  const [view, setView] = useViewMode("admins");

  // Invite modal state
  const [showInvite, setShowInvite] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState<{ full_name: string; email: string; role: AdminRole }>({ full_name: "", email: "", role: "admin" });

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      await axiosPost("users/admin", form, true);
      toast.success(`Invite sent to ${form.email}. A temporary password has been emailed to them.`);
      setForm({ full_name: "", email: "", role: "admin" });
      setShowInvite(false);
      queryClient.invalidateQueries({ queryKey: ["admins"] });
    } catch (error) {
      if (error instanceof Error) toast.error(error.message);
      else toast.error("Failed to invite admin");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (admin: AdminUser) => {
    if (!(await confirm({ title: "Remove this admin?", body: `${admin.full_name} can no longer sign in here. This cannot be undone.`, yes: "Remove the admin" }))) return;
    try {
      await axiosDelete(`users/${admin._id}`, true);
      toast.success("Admin removed successfully");
      queryClient.invalidateQueries({ queryKey: ["admins"] });
    } catch (error) {
      if (error instanceof Error) toast.error(error.message);
      else toast.error("Failed to remove admin");
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 ">
        <div>
          <h2 className="font-display font-extrabold text-h3 tracking-display leading-display text-foreground">Admins.</h2>
          <p className="text-muted-foreground mt-1">
            Who can work in this console. An invited administrator gets a temporary password by email.
          </p>
        </div>
        <Button onClick={() => setShowInvite(true)} className="shrink-0">
          <Plus className="w-4 h-4 mr-2" /> Invite an admin
        </Button>
      </div>

      {isLoading ? (
        <LoadingTable label="Loading administrators" />
      ) : !admins?.length ? (
        <EmptyState figure="empty" title="No administrators yet.">Invite the first one to get started.</EmptyState>
      ) : (
        <div className="space-y-4">
          <div className="wv-toolbar">
            <p className="text-foreground-secondary"><span className="font-semibold text-foreground">{admins.length}</span> administrator{admins.length === 1 ? "" : "s"}</p>
            <div className="wv-toolbar__end"><ViewToggle view={view} onChange={setView} /></div>
          </div>
          {view === "table" ? (
            <DataTable
              label="Administrators"
              rows={admins}
              rowKey={(a) => a._id}
              columns={[
                { key: "who", head: "Name", cell: (a) => <AdminPerson admin={a} isSelf={a._id === user?._id} /> },
                { key: "role", head: "Role", cell: (a) => roleName(a) },
                { key: "standing", head: "Standing", cell: (a) => <Badge variant="outline">{a.status === "inactive" ? "Inactive" : "Active"}</Badge> },
                { key: "joined", head: "Joined", cell: (a) => <span className="text-muted-foreground whitespace-nowrap">{formatDate(a.createdAt)}</span> },
                { key: "actions", head: "Actions", actions: true, cell: (a) => a._id !== user?._id && <RemoveButton admin={a} onDelete={handleDelete} /> },
              ]}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {admins.map((a) => (
                <article key={a._id} className="rounded-card bg-card shadow-resting p-6">
                  <div className="flex items-start justify-between gap-3">
                    <AdminPerson admin={a} isSelf={a._id === user?._id} />
                    {a._id !== user?._id && <RemoveButton admin={a} onDelete={handleDelete} />}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-5 border-t border-border pt-4 text-sm text-muted-foreground">
                    <Badge variant="outline">{roleName(a)}</Badge>
                    <Badge variant="outline">{a.status === "inactive" ? "Inactive" : "Active"}</Badge>
                    <span className="ml-auto">Joined {formatDate(a.createdAt)}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Invite Modal */}
      {showInvite && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-commit/50 backdrop-blur-sm p-4"
          onClick={() => setShowInvite(false)}
        >
          <div
            className="bg-white rounded-xl shadow-2xl w-full max-w-md animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b border-border flex justify-between items-center bg-background/50 rounded-t-xl">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-bold text-foreground">Invite an admin</h3>
              </div>
              <button
                onClick={() => setShowInvite(false)}
                className="text-muted-foreground hover:text-foreground-secondary transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleInvite} className="p-6 space-y-4">
              <p className="text-sm text-muted-foreground">
                Fill in the details below. A temporary password will be automatically generated and sent to the provided email address.
              </p>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground-secondary">Full name</label>
                <Input
                  placeholder="e.g. Jane Doe"
                  value={form.full_name}
                  onChange={(e) => setForm((prev) => ({ ...prev, full_name: e.target.value }))}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground-secondary">Email address</label>
                <Input
                  type="email"
                  placeholder="e.g. jane@company.com"
                  value={form.email}
                  onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground-secondary">Role</label>
                <Dropdown
                  label="Role"
                  value={form.role}
                  onChange={(role) => setForm((prev) => ({ ...prev, role }))}
                  options={ROLES}
                />
              </div>

              <div className="flex gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => setShowInvite(false)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="flex-1"
                  disabled={!form.full_name || !form.email || isSubmitting}
                >
                  <Mail className="w-4 h-4 mr-2" />
                  {isSubmitting ? "Sending..." : "Send Invite"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminsModule;

const roleName = (a: AdminUser) => {
  const role = (a.role ?? "admin").replace("_", " ");
  return role[0].toUpperCase() + role.slice(1);
};

const AdminPerson = ({ admin, isSelf }: { admin: AdminUser; isSelf: boolean }) => (
  <div className="flex items-center gap-3 min-w-0">
    <span className="w-10 h-10 rounded-full bg-accent text-primary flex items-center justify-center font-semibold text-sm shrink-0">
      {admin.full_name.split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase()}
    </span>
    <div className="min-w-0">
      <p className="font-semibold text-foreground truncate">{admin.full_name}{isSelf && <span className="font-normal text-muted-foreground"> (you)</span>}</p>
      <p className="text-sm text-muted-foreground truncate">{admin.email}</p>
    </div>
  </div>
);

const RemoveButton = ({ admin, onDelete }: { admin: AdminUser; onDelete: (a: AdminUser) => void }) => (
  <Button size="icon" variant="outline" className="size-9 shrink-0" title="Remove" aria-label={`Remove ${admin.full_name}`} onClick={() => onDelete(admin)}>
    <Trash2 className="w-4 h-4" />
  </Button>
);
