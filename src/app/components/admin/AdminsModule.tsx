import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { useAuth } from "../../context/AuthContext";
import { useAdmins, type AdminUser } from "../../hooks/useCandidates";
import { ADMIN_LEVELS, effectiveLevel, levelLabel, type AdminLevel } from "../../lib/adminLevel";
import { axiosDelete, axiosPatch, axiosPost } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { useConfirm } from "../brand/Confirm";
import { DataTable } from "../brand/DataTable";
import { Dropdown } from "../brand/Dropdown";
import { EmptyState } from "../brand/EmptyState";
import { Plus, Trash2 } from "../brand/icons";
import { LoadingTable } from "../brand/Loader";
import { ViewToggle, useViewMode } from "../brand/ViewToggle";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Field, FormDialog } from "./Form";

const LEVELS = ADMIN_LEVELS.map((l) => ({ value: l.value, label: l.label, hint: l.description }));

/** Who can sign in here, and what each may do. Only an owner sees this page. */
const AdminsModule = () => {
  const { user } = useAuth();
  const cache = useQueryClient();
  const confirm = useConfirm();
  const { data: admins, isLoading, error, refetch } = useAdmins(user?.role === "admin");
  const [view, setView] = useViewMode("admins");
  const [inviting, setInviting] = useState(false);
  const again = () => cache.invalidateQueries({ queryKey: ["admins"] });

  const setLevel = async (a: AdminUser, admin_level: AdminLevel) => {
    if (admin_level === effectiveLevel(a.admin_level)) return;
    if (admin_level === "owner" && !(await confirm({ title: "Make them an owner?", body: `${a.full_name} will be able to change everything, admins included.`, yes: "Make them an owner" }))) return;
    try {
      await axiosPatch(`users/admin/${a._id}`, { admin_level }, true);
      toast.success(`${a.full_name} is now ${levelLabel(admin_level).toLowerCase()}.`);
      again();
    } catch (e) { toast.error(e instanceof Error ? e.message : "The level was not changed. Try again."); }
  };
  const remove = async (a: AdminUser) => {
    if (!(await confirm({ title: "Remove this admin?", body: `${a.full_name} can no longer sign in here. This cannot be undone.`, yes: "Remove the admin" }))) return;
    try {
      await axiosDelete(`users/${a._id}`, true);
      toast.success("Admin removed.");
      again();
    } catch (e) { toast.error(e instanceof Error ? e.message : "The admin was not removed. Try again."); }
  };
  const isSelf = (a: AdminUser) => a._id === user?._id;
  const level = (a: AdminUser) => isSelf(a) ? levelLabel(a.admin_level)
    : <Dropdown className="w-40!" label={`Level for ${a.full_name}`} value={effectiveLevel(a.admin_level)} onChange={(l) => setLevel(a, l)} options={LEVELS} />;
  const removeButton = (a: AdminUser) => !isSelf(a) && <Button size="icon" variant="outline" className="shrink-0" title="Remove" aria-label={`Remove ${a.full_name}`} onClick={() => remove(a)}><Trash2 className="w-4 h-4" /></Button>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display font-extrabold text-h3 tracking-display leading-display text-foreground">Admins.</h2>
          <p className="text-muted-foreground mt-1">Who can work in this console, and what each may do.</p>
        </div>
        <Button onClick={() => setInviting(true)} className="shrink-0"><Plus className="w-4 h-4" /> Invite an admin</Button>
      </div>

      {isLoading ? <LoadingTable label="Loading admins" />
        : error ? <EmptyState title="The admins did not load." action={<Button variant="outline" onClick={() => refetch()}>Try again</Button>}>{error.message}</EmptyState>
        : !admins?.length ? <EmptyState figure="empty" title="No admins yet.">Invite the first one to get started.</EmptyState> : (
          <div className="space-y-4">
            <div className="wv-toolbar">
              <p className="text-foreground-secondary"><span className="font-semibold text-foreground">{admins.length}</span> admin{admins.length === 1 ? "" : "s"}</p>
              <div className="wv-toolbar__end"><ViewToggle view={view} onChange={setView} /></div>
            </div>
            {view === "table" ? (
              <DataTable label="Admins" rows={admins} rowKey={(a) => a._id} columns={[
                { key: "who", head: "Name", cell: (a) => <AdminPerson admin={a} isSelf={isSelf(a)} /> },
                { key: "level", head: "Level", cell: level },
                { key: "standing", head: "Standing", cell: (a) => <Badge variant="outline">{a.status === "inactive" ? "Inactive" : "Active"}</Badge> },
                { key: "joined", head: "Joined", cell: (a) => <span className="text-muted-foreground whitespace-nowrap">{formatDate(a.createdAt)}</span> },
                { key: "actions", head: "Actions", actions: true, cell: removeButton },
              ]} />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {admins.map((a) => (
                  <article key={a._id} className="rounded-card bg-card shadow-resting p-6">
                    <div className="flex items-start justify-between gap-3"><AdminPerson admin={a} isSelf={isSelf(a)} />{removeButton(a)}</div>
                    <div className="flex flex-wrap items-center justify-between gap-3 mt-5 border-t border-border pt-4">
                      {isSelf(a) ? <span className="font-semibold">{level(a)}</span> : level(a)}
                      <span className="text-sm text-muted-foreground">{a.status === "inactive" ? "Inactive" : `Joined ${formatDate(a.createdAt)}`}</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      {inviting && <InviteAdmin onClose={() => setInviting(false)} onSaved={again} />}
    </div>
  );
};
export default AdminsModule;

const InviteAdmin = ({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) => {
  const [form, setForm] = useState<{ full_name: string; email: string; admin_level: AdminLevel }>({ full_name: "", email: "", admin_level: "recruiter" });
  const [tried, setTried] = useState(false);
  const send = useMutation({ mutationFn: async () => axiosPost("users/admin", { ...form, full_name: form.full_name.trim(), email: form.email.trim() }, true) });
  const need = { full_name: form.full_name.trim() ? undefined : "Write their name.", email: /^\S+@\S+\.\S+$/.test(form.email.trim()) ? undefined : "Write a whole email address." };
  const problems: Partial<typeof need> = tried ? need : {};
  const save = () => {
    setTried(true);
    if (need.full_name || need.email) return false;
    send.mutate(undefined, {
      onSuccess: () => { toast.success(`Invitation sent to ${form.email.trim()}.`); onSaved(); onClose(); },
      onError: (e) => { toast.error(e.message || "The invitation was not sent. Try again."); },
    });
  };
  return (
    <FormDialog title="Invite an admin." lead="They get a temporary password by email." yes="Send the invitation" busy={send.isPending} dirty={!!(form.full_name || form.email)} onSubmit={save} onClose={onClose}>
      <Field label="Full name" id="ad-name" problem={problems.full_name}><Input id="ad-name" data-start autoComplete="off" value={form.full_name} aria-invalid={!!problems.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></Field>
      <Field label="Email" id="ad-email" problem={problems.email}><Input id="ad-email" type="email" autoComplete="off" value={form.email} aria-invalid={!!problems.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
      <Field label="Level" id="ad-level" hint={ADMIN_LEVELS.find((l) => l.value === form.admin_level)?.description}><Dropdown id="ad-level" value={form.admin_level} onChange={(admin_level) => setForm({ ...form, admin_level })} options={LEVELS} /></Field>
    </FormDialog>
  );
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
