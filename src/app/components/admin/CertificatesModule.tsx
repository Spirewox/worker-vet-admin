import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Input } from "../ui/input";
import { Award, Printer, Download, Search, Truck, Ban } from "lucide-react";
import { toast } from "react-toastify";
import { axiosPatch } from "../../lib/api";
import { useCertificates, useHardCopyOrders } from "../../hooks/useCertificates";
import type { AdminCertificate, HardCopyOrder } from "../../hooks/useCertificates";
import { formatNaira, formatDate } from "../../lib/format";
import { downloadCsv } from "../../lib/export";

type Tab = "issued" | "hardcopy";

const CertificatesModule = () => {
  const [tab, setTab] = useState<Tab>("issued");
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
      <div className="flex items-center justify-between">
        <div>
          <p className="text-label tracking-label uppercase font-semibold text-muted-foreground">On record</p>
          <h2 className="font-display font-extrabold text-h2 tracking-display leading-display text-foreground mt-1">Certificates.</h2>
          <p className="text-muted-foreground mt-2">Issued credentials and hard-copy fulfilment.</p>
        </div>
        {tab === "issued" && (
          <Button variant="outline" onClick={exportCerts}><Download className="w-4 h-4 mr-2" /> Export CSV</Button>
        )}
      </div>

      <div className="flex gap-2 border-b border-border">
        <TabButton active={tab === "issued"} onClick={() => setTab("issued")} icon={<Award className="w-4 h-4" />} label={`Issued (${certs?.length ?? 0})`} />
        <TabButton active={tab === "hardcopy"} onClick={() => setTab("hardcopy")} icon={<Printer className="w-4 h-4" />} label={`Hard-copy queue${pendingOrders ? ` (${pendingOrders})` : ""}`} />
      </div>

      {tab === "issued" ? (
        <Card>
          <CardHeader>
            <div className="relative max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Search certificates..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {certsLoading ? (
              <ListSkeleton />
            ) : !filteredCerts.length ? (
              <Empty text="No certificates found." />
            ) : (
              <div className="overflow-x-auto px-6 pb-6">
                <table className="wv-table wv-table--rows min-w-[640px]">
                  <thead>
                    <tr>
                      <th>Candidate</th>
                      <th>Type</th>
                      <th className="wv-num">Score</th>
                      <th>Issued</th>
                      <th aria-label="Standing" />
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCerts.map((c) => (
                      <tr key={c._id}>
                        <td>
                          <p className="font-semibold text-foreground">{c.candidate.full_name}</p>
                          <p className="text-xs text-muted-foreground">{c.title} · {c.certificate_id}</p>
                        </td>
                        <td><Badge variant="outline" className="capitalize">{c.type}</Badge></td>
                        <td className="wv-num text-sm font-semibold tabular-nums">{c.score != null ? `${c.score}%` : "—"}</td>
                        <td className="text-sm text-muted-foreground whitespace-nowrap">{formatDate(c.issued_at)}</td>
                        <td className="wv-num">
                          {c.status === "revoked" ? (
                            <Badge variant="destructive">Revoked</Badge>
                          ) : (
                            <Button size="sm" variant="outline" onClick={() => revoke(c)}>
                              <Ban className="w-3.5 h-3.5 text-destructive" /> Revoke
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Hard-copy orders</CardTitle>
            <CardDescription>Printed certificate requests awaiting fulfillment.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {ordersLoading ? (
              <ListSkeleton />
            ) : !orders?.length ? (
              <Empty text="No hard-copy orders." />
            ) : (
              <div className="divide-y divide-border">
                {orders.map((o) => (
                  <div key={o._id} className="flex items-center gap-4 px-6 py-4">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-foreground truncate">{o.candidate_name}</p>
                      <p className="text-xs text-muted-foreground truncate">{o.course_title}</p>
                      <p className="text-xs text-muted-foreground truncate">{o.address}, {o.city}, {o.country}</p>
                    </div>
                    <span className="text-sm font-semibold text-foreground-secondary">{formatNaira(o.fee)}</span>
                    {o.status === "shipped" ? (
                      <div className="text-right">
                        <Badge variant="success">Shipped</Badge>
                        {o.tracking && <p className="text-[10px] text-muted-foreground mt-1">{o.tracking}</p>}
                      </div>
                    ) : (
                      <Button size="sm" onClick={() => ship(o)}>
                        <Truck className="w-3.5 h-3.5 mr-1.5" /> Mark shipped
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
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

const Empty = ({ text }: { text: string }) => (
  <div className="flex items-center justify-center h-40 text-sm text-muted-foreground">{text}</div>
);

const ListSkeleton = () => (
  <div className="divide-y divide-border">
    {Array.from({ length: 5 }).map((_, i) => (
      <div key={i} className="h-16 bg-background animate-pulse" />
    ))}
  </div>
);
