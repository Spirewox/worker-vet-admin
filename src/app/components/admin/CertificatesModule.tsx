import { useState } from "react";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Input } from "../ui/input";
import { Award, Ban, Download, FlatIcon, Printer, Search, Truck } from "../brand/icons";
import { DataTable } from "../brand/DataTable";
import { EmptyState } from "../brand/EmptyState";
import { PageHead } from "../brand/PageHead";
import { ViewToggle, useViewMode } from "../brand/ViewToggle";
import { toast } from "react-toastify";
import { axiosPatch } from "../../lib/api";
import { useCertificates, useHardCopyOrders } from "../../hooks/useCertificates";
import type { AdminCertificate, HardCopyOrder } from "../../hooks/useCertificates";
import { formatNaira, formatDate } from "../../lib/format";
import { downloadCsv } from "../../lib/export";

type Tab = "issued" | "hardcopy";

const CertificatesModule = () => {
  const [tab, setTab] = useState<Tab>(() => (new URLSearchParams(window.location.search).get("tab") === "hardcopy" ? "hardcopy" : "issued"));
  const [view, setView] = useViewMode(`certificates-${tab}`, "table");
  const [search, setSearch] = useState("");
  const { data: certs, isLoading: certsLoading, refetch: refetchCerts } = useCertificates();
  const { data: orders, isLoading: ordersLoading, refetch: refetchOrders } = useHardCopyOrders();

  const filteredCerts = (certs ?? []).filter(
    (c) =>
      c.candidate.full_name.toLowerCase().includes(search.toLowerCase()) ||
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.certificate_id.toLowerCase().includes(search.toLowerCase())
  );

  const pendingOrders = (orders ?? []).filter((o) => o.status !== "shipped").length;

  const revoke = async (c: AdminCertificate) => {
    if (!confirm(`Revoke certificate ${c.certificate_id}?`)) return;
    try {
      await axiosPatch(`certificates/${c._id}/revoke`, {}, true);
      toast.success("Certificate revoked");
      refetchCerts();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to revoke");
    }
  };

  const ship = async (o: HardCopyOrder) => {
    const tracking = prompt("Enter tracking number to mark as shipped:");
    if (!tracking) return;
    try {
      await axiosPatch(`certificates/hardcopy/${o._id}/ship`, { tracking }, true);
      toast.success("Order marked as shipped");
      refetchOrders();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to update order");
    }
  };

  const exportCerts = () =>
    downloadCsv(
 "certificates",
      filteredCerts.map((c) => ({
        certificate_id: c.certificate_id,
        candidate: c.candidate.full_name,
        email: c.candidate.email,
        type: c.type,
        title: c.title,
        score: c.score ?? "",
        status: c.status,
        issued_at: formatDate(c.issued_at),
      }))
    );

  return (
    <div className="space-y-6">
      <PageHead icon="certificate" label="On record" title="Certificates."
        action={tab === "issued" && <Button variant="outline" onClick={exportCerts}><Download className="w-4 h-4" /> Export CSV</Button>}>
        Certificates issued, and the hard copies to post.
      </PageHead>

      <div className="flex gap-2 border-b border-border">
        <TabButton active={tab === "issued"} onClick={() => setTab("issued")} icon={<Award className="w-4 h-4" />} label={`Issued (${certs?.length ?? 0})`} />
        <TabButton active={tab === "hardcopy"} onClick={() => setTab("hardcopy")} icon={<Printer className="w-4 h-4" />} label={`Hard-copy queue${pendingOrders ? ` (${pendingOrders})` : ""}`} />
      </div>

      <div className="wv-toolbar">
        {tab === "issued" && (
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <Input className="pl-9" aria-label="Search certificates" placeholder="Name, title or certificate number" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        )}
        <div className="wv-toolbar__end"><ViewToggle view={view} onChange={setView} /></div>
      </div>

      {tab === "issued" ? (
        certsLoading ? <Loading /> : !filteredCerts.length ? (
          <EmptyState figure={search ? "searching" : "certified"} title={search ? "No certificates match." : "No certificates yet."}
            action={search && <Button variant="outline" onClick={() => setSearch("")}>Clear the search</Button>}>
            {search ? "Try a name, a title or a certificate number." : "Each one is recorded here when a candidate passes and collects it."}
          </EmptyState>
        ) : view === "table" ? (
          <DataTable
            label="Certificates issued"
            rows={filteredCerts}
            rowKey={(c) => c._id}
            columns={[
              { key: "who", head: "Candidate", cell: (c) => (
                <>
                  <p className="font-semibold text-foreground">{c.candidate.full_name}</p>
                  <p className="text-sm text-muted-foreground">{c.certificate_id}</p>
                </>
              ) },
              { key: "title", head: "Certificate", cell: (c) => <>{c.title}<span className="block text-sm text-muted-foreground">{TYPE[c.type]}</span></> },
              { key: "score", head: "Score", num: true, cell: (c) => (c.score != null ? `${c.score}%` : "—") },
              { key: "standing", head: "Standing", cell: (c) => <CertStanding c={c} /> },
              { key: "issued", head: "Issued", cell: (c) => <span className="text-muted-foreground whitespace-nowrap">{formatDate(c.issued_at)}</span> },
              { key: "actions", head: "Actions", actions: true, cell: (c) => c.status !== "revoked" && <RevokeButton onClick={() => revoke(c)} /> },
            ]}
            foot={<span>{filteredCerts.length} certificate{filteredCerts.length === 1 ? "" : "s"} shown</span>}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredCerts.map((c) => (
              <article key={c._id} className="rounded-card bg-card shadow-resting p-6 flex flex-col">
                <div className="flex items-start gap-3">
                  <FlatIcon name={c.type === "training" ? "course" : "certificate"} className="w-10 h-10" />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-foreground">{c.candidate.full_name}</h3>
                    <p className="text-sm text-muted-foreground">{c.title}, {TYPE[c.type].toLowerCase()}</p>
                  </div>
                  <CertStanding c={c} />
                </div>
                <p className="font-display font-extrabold text-h3 tracking-display tabular-nums mt-5">{c.score != null ? `${c.score}%` : "—"}</p>
                <p className="text-sm text-muted-foreground mt-1">{c.certificate_id}, issued {formatDate(c.issued_at)}</p>
                {c.status !== "revoked" && <div className="mt-auto pt-5"><RevokeButton onClick={() => revoke(c)} className="w-full" /></div>}
              </article>
            ))}
          </div>
        )
      ) : ordersLoading ? <Loading /> : !orders?.length ? (
        <EmptyState figure="empty" title="No hard copies to post.">Printed certificates that candidates ask for wait here until they are posted.</EmptyState>
      ) : view === "table" ? (
        <DataTable
          label="Hard-copy orders"
          rows={orders}
          rowKey={(o) => o._id}
          columns={[
            { key: "who", head: "Candidate", cell: (o) => (
              <>
                <p className="font-semibold text-foreground">{o.candidate_name}</p>
                <p className="text-sm text-muted-foreground">{o.course_title}</p>
              </>
            ) },
            { key: "address", head: "Address", cell: (o) => <span className="text-foreground-secondary">{o.address}, {o.city}, {o.country}</span> },
            { key: "fee", head: "Fee", num: true, cell: (o) => formatNaira(o.fee) },
            { key: "standing", head: "Standing", cell: (o) => <OrderStanding o={o} /> },
            { key: "asked", head: "Requested", cell: (o) => <span className="text-muted-foreground whitespace-nowrap">{formatDate(o.requested_at)}</span> },
            { key: "actions", head: "Actions", actions: true, cell: (o) => o.status !== "shipped" && <ShipButton onClick={() => ship(o)} /> },
          ]}
          foot={<span>{pendingOrders} to post, {orders.length - pendingOrders} posted</span>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {orders.map((o) => (
            <article key={o._id} className="rounded-card bg-card shadow-resting p-6 flex flex-col">
              <div className="flex items-start gap-3">
                <FlatIcon name="document" className="w-10 h-10" />
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-foreground">{o.candidate_name}</h3>
                  <p className="text-sm text-muted-foreground">{o.course_title}</p>
                </div>
                <OrderStanding o={o} />
              </div>
              <p className="text-foreground-secondary mt-5">{o.address}, {o.city}, {o.country}</p>
              <p className="text-sm text-muted-foreground mt-1">{formatNaira(o.fee)}, requested {formatDate(o.requested_at)}</p>
              {o.status !== "shipped" && <div className="mt-auto pt-5"><ShipButton onClick={() => ship(o)} className="w-full" /></div>}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

export default CertificatesModule;

const TabButton = ({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) => (
  <button
    onClick={onClick}
    className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px ${
      active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
    }`}
  >
    {icon} {label}
  </button>
);

const TYPE: Record<AdminCertificate["type"], string> = { assessment: "Test", training: "Training" };

const CertStanding = ({ c }: { c: AdminCertificate }) => (
  <Badge variant={c.status === "revoked" ? "outline" : "success"}>{c.status === "revoked" ? "Revoked" : "Issued"}</Badge>
);

const OrderStanding = ({ o }: { o: HardCopyOrder }) => (
  <div>
    <Badge variant={o.status === "shipped" ? "outline" : "warning"}>{o.status === "shipped" ? "Posted" : "Waiting"}</Badge>
    {o.tracking && <p className="text-sm text-muted-foreground mt-1">{o.tracking}</p>}
  </div>
);

const RevokeButton = ({ onClick, className }: { onClick: () => void; className?: string }) => (
  <Button size="sm" variant="outline" onClick={onClick} className={className}><Ban className="w-4 h-4" /> Revoke</Button>
);

const ShipButton = ({ onClick, className }: { onClick: () => void; className?: string }) => (
  <Button size="sm" variant="outline" onClick={onClick} className={className}><Truck className="w-4 h-4" /> Mark as posted</Button>
);

const Loading = () => <div className="h-72 rounded-card bg-muted animate-pulse" aria-label="Loading" />;
