import { useAdminPermissions } from "../../lib/adminLevel";
import { useConfirm } from "../brand/Confirm";
import { useState } from "react";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Input } from "../ui/input";
import { Ban, Download, FlatIcon, Search, traitIcon } from "../brand/icons";
import { DataTable } from "../brand/DataTable";
import { EmptyState } from "../brand/EmptyState";
import { LoadingTable } from "../brand/Loader";
import { PageHead } from "../brand/PageHead";
import { ViewToggle, useViewMode } from "../brand/ViewToggle";
import { toast } from "react-toastify";
import { axiosPatch } from "../../lib/api";
import { useCertificates } from "../../hooks/useCertificates";
import type { AdminCertificate } from "../../hooks/useCertificates";
import { formatDate } from "../../lib/format";
import { downloadCsv } from "../../lib/export";
import { formatPercent } from "../../lib/percent";

const CertificatesModule = () => {
  const [view, setView] = useViewMode("certificates", "table");
  const [search, setSearch] = useState("");
  const { data: certs, isLoading: certsLoading, refetch: refetchCerts } = useCertificates();

  const filteredCerts = (certs ?? []).filter(
    (c) =>
      c.candidate.full_name.toLowerCase().includes(search.toLowerCase()) ||
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.certificate_id.toLowerCase().includes(search.toLowerCase())
  );

  const confirm = useConfirm();
  const revoke = async (c: AdminCertificate) => {
    if (!(await confirm({ title: "Revoke this certificate?", body: `${c.certificate_id}, held by ${c.candidate.full_name}, will no longer count as valid.`, yes: "Revoke it" }))) return;
    try {
      await axiosPatch(`certificates/${c._id}/revoke`, {}, true);
      toast.success("Certificate revoked.");
      refetchCerts();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The certificate was not revoked. Try again.");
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
        traits: (c.traits ?? []).map((t) => `${t.skill_name} ${formatPercent(t.percentage)}`).join("; "),
        score: c.score ?? "",
        status: c.status,
        issued_at: formatDate(c.issued_at),
        valid_until: c.valid_until ? formatDate(c.valid_until) : "",
      }))
    );

  return (
    <div className="space-y-6">
      <PageHead icon="certificate" label="On record" title="Certificates."
        action={<Button variant="outline" onClick={exportCerts}><Download className="w-4 h-4" /> Export CSV</Button>}>
        Every certificate issued, with the traits it bundles. All of them are digital.
      </PageHead>

      <div className="wv-toolbar">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input className="pl-9" aria-label="Search certificates" placeholder="Name, title or certificate number" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="wv-toolbar__end"><ViewToggle view={view} onChange={setView} /></div>
      </div>

      {certsLoading ? <LoadingTable label="Loading certificates" /> : !filteredCerts.length ? (
          <EmptyState figure={search ? "searching" : "certified"} title={search ? "No certificates match." : "No certificates yet."}
            action={search && <Button variant="outline" onClick={() => setSearch("")}>Clear the search</Button>}>
            {search ? "Try a name, a title or a certificate number." : "One is issued when a candidate passes a department test."}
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
              { key: "traits", head: "Traits bundled", cell: (c) => <Traits c={c} /> },
              { key: "score", head: "Score", num: true, cell: (c) => formatPercent(c.score) },
              { key: "standing", head: "Standing", cell: (c) => <CertStanding c={c} /> },
              { key: "issued", head: "Issued", cell: (c) => (
                <span className="text-muted-foreground whitespace-nowrap">{formatDate(c.issued_at)}{validityNote(c) && <span className="block text-sm">{validityNote(c)}</span>}</span>
              ) },
              { key: "actions", head: "Actions", actions: true, cell: (c) => c.status !== "revoked" && <RevokeButton onClick={() => revoke(c)} label={`Revoke ${c.certificate_id}, held by ${c.candidate.full_name}`} /> },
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
                <p className="font-display font-extrabold text-h3 tracking-display tabular-nums mt-5">{formatPercent(c.score)}</p>
                <div className="mt-4"><Traits c={c} /></div>
                <p className="text-sm text-muted-foreground mt-4">{c.certificate_id}, issued {formatDate(c.issued_at)}{validityNote(c) ? `, ${validityNote(c)!.charAt(0).toLowerCase()}${validityNote(c)!.slice(1)}` : ""}</p>
                {c.status !== "revoked" && <div className="mt-auto pt-5"><RevokeButton onClick={() => revoke(c)} className="w-full" label={`Revoke ${c.certificate_id}, held by ${c.candidate.full_name}`} /></div>}
              </article>
            ))}
          </div>
        )}
    </div>
  );
};

export default CertificatesModule;

const TYPE: Record<AdminCertificate["type"], string> = { assessment: "Test", training: "Training" };

const STANDING: Record<AdminCertificate["status"], string> = { issued: "Issued", revoked: "Revoked", expired: "Expired" };
const CertStanding = ({ c }: { c: AdminCertificate }) => (
  <Badge variant={c.status === "issued" ? "success" : "outline"}>{STANDING[c.status] ?? "Issued"}</Badge>
);

const Traits = ({ c }: { c: AdminCertificate }) => !c.traits?.length ? <span className="text-muted-foreground">—</span> : (
  <ul className="flex flex-wrap gap-x-4 gap-y-2">
    {c.traits.map((t) => (
      <li key={t.skill_name} className="flex items-center gap-1.5 text-sm whitespace-nowrap">
        <FlatIcon name={traitIcon(t.skill_name)} className="w-5 h-5" /> {t.skill_name} <span className="text-muted-foreground tabular-nums">{formatPercent(t.percentage)}</span>
      </li>
    ))}
  </ul>
);

/** "Valid until …" only while a certificate still counts; a revoked one says when it stopped counting instead. */
const validityNote = (c: AdminCertificate): string | null => {
  if (c.status === "revoked") return "No longer valid";
  if (c.status === "expired") return c.valid_until ? `Expired ${formatDate(c.valid_until)}` : "Expired";
  return c.valid_until ? `Valid until ${formatDate(c.valid_until)}` : null;
};

const RevokeButton = ({ onClick, className, label }: { onClick: () => void; className?: string; label: string }) => {
  // Owners only: the server refuses anyone else (spec 7 S4).
  const { canRevokeCertificates } = useAdminPermissions();
  if (!canRevokeCertificates) return null;
  return (
    <Button size="sm" variant="outline" onClick={onClick} className={className} aria-label={label}><Ban className="w-4 h-4" /> Revoke</Button>
  );
};
