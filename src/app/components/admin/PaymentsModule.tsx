import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { StatCard } from "../AdminDashboard";
import { Download, FlatIcon, RotateCcw } from "../brand/icons";
import { DataTable } from "../brand/DataTable";
import { EmptyState } from "../brand/EmptyState";
import { PageHead } from "../brand/PageHead";
import { ViewToggle, useViewMode } from "../brand/ViewToggle";
import { toast } from "react-toastify";
import { axiosPatch } from "../../lib/api";
import { useRevenueSummary, useTransactions } from "../../hooks/usePayments";
import type { Transaction } from "../../hooks/usePayments";
import { formatNaira, formatDateTime } from "../../lib/format";
import { downloadCsv } from "../../lib/export";

const TYPE_LABEL: Record<Transaction["type"], string> = {
  training: "Training",
  certificate: "Certificate",
  hardcopy: "Hard copy",
};

const TYPE_ICON: Record<Transaction["type"], string> = {
  training: "course",
  certificate: "certificate",
  hardcopy: "document",
};

const TYPE_FILTERS = [
  { value: "", label: "All types" },
  { value: "training", label: "Training" },
  { value: "certificate", label: "Certificates" },
  { value: "hardcopy", label: "Hard copies" },
] as const;

const STATUS_FILTERS = [
  { value: "", label: "All" },
  { value: "success", label: "Paid" },
  { value: "pending", label: "Waiting" },
  { value: "refunded", label: "Refunded" },
] as const;

const PaymentsModule = () => {
  const [type, setType] = useState("");
  const [params] = useSearchParams();
  const [status, setStatus] = useState(params.get("status") ?? "");
  const [view, setView] = useViewMode("payments", "table");
  const { data: summary } = useRevenueSummary();
  const { data: txns, isLoading, refetch } = useTransactions({ type, status });

  const refund = async (t: Transaction) => {
    if (!confirm(`Refund ${formatNaira(t.amount)} to ${t.candidate_name}?`)) return;
    try {
      await axiosPatch(`payments/transactions/${t._id}/refund`, {}, true);
      toast.success("Transaction refunded");
      refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to refund");
    }
  };

  const exportTxns = () =>
    downloadCsv(
      "transactions",
      (txns ?? []).map((t) => ({
        reference: t.reference,
        candidate: t.candidate_name,
        type: t.type,
        description: t.description,
        amount: t.amount,
        status: t.status,
        date: formatDateTime(t.created_at),
      }))
    );

  return (
    <div className="space-y-6">
      <PageHead icon="subscription" label="Money in" title="Payments."
        action={<Button variant="outline" onClick={exportTxns}><Download className="w-4 h-4" /> Export CSV</Button>}>
        Training, certificate and hard-copy payments.
      </PageHead>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 md:gap-6">
        <StatCard title="Total revenue" value={formatNaira(summary?.total)} plate
          description="All time"
          trend={summary?.totalMoM != null ? `${Math.abs(summary.totalMoM)}% ${summary.totalMoM >= 0 ? "more" : "less"} than last month` : undefined} />
        <StatCard title="Training" value={formatNaira(summary?.training)} description="Course purchases" />
        <StatCard title="Certificates" value={formatNaira(summary?.certificate)} description="Certificates issued" />
        <StatCard title="Hard copies" value={formatNaira(summary?.hardcopy)} description="Shipped certificates" />
      </div>

      <div className="wv-toolbar">
        {TYPE_FILTERS.map((f) => (
          <button key={f.value} type="button" className="wv-filter" aria-pressed={type === f.value} onClick={() => setType(f.value)}>
            {f.label}
          </button>
        ))}
        <div className="wv-toolbar__end flex-wrap">
          {STATUS_FILTERS.map((f) => (
            <button key={f.value} type="button" className="wv-filter" aria-pressed={status === f.value} onClick={() => setStatus(f.value)}>
              {f.label}
            </button>
          ))}
          <ViewToggle view={view} onChange={setView} />
        </div>
      </div>

      {isLoading ? (
        <div className="h-72 rounded-card bg-muted animate-pulse" aria-label="Loading" />
      ) : !txns?.length ? (
        <EmptyState figure={type || status ? "searching" : "payment"} title={type || status ? "No payments match." : "No payments yet."}
          action={(type || status) && <Button variant="outline" onClick={() => { setType(""); setStatus(""); }}>Clear filters</Button>}>
          {type || status ? "Try another type or standing." : "Course and certificate payments are recorded here."}
        </EmptyState>
      ) : view === "table" ? (
        <DataTable
          label="Payments"
          rows={txns}
          rowKey={(t) => t._id}
          columns={[
            { key: "who", head: "Candidate", cell: (t) => (
              <>
                <p className="font-semibold text-foreground">{t.candidate_name}</p>
                <p className="text-sm text-muted-foreground">{t.description}, {t.reference}</p>
              </>
            ) },
            { key: "type", head: "Type", cell: (t) => TYPE_LABEL[t.type] },
            { key: "amount", head: "Amount", num: true, cell: (t) => <span className="font-semibold whitespace-nowrap">{formatNaira(t.amount)}</span> },
            { key: "standing", head: "Standing", cell: (t) => <Standing t={t} /> },
            { key: "when", head: "When", cell: (t) => <span className="text-muted-foreground whitespace-nowrap">{formatDateTime(t.created_at)}</span> },
            { key: "actions", head: "Actions", actions: true, cell: (t) => t.status === "success" && <RefundButton onClick={() => refund(t)} /> },
          ]}
          foot={<span>{txns.length} payment{txns.length === 1 ? "" : "s"} shown</span>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {txns.map((t) => (
            <article key={t._id} className="rounded-card bg-card shadow-resting p-6 flex flex-col">
              <div className="flex items-start gap-3">
                <FlatIcon name={TYPE_ICON[t.type]} className="w-10 h-10" />
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-foreground">{t.candidate_name}</h3>
                  <p className="text-sm text-muted-foreground">{t.description}</p>
                </div>
                <Standing t={t} />
              </div>
              <p className="font-display font-extrabold text-h3 tracking-display tabular-nums mt-5">{formatNaira(t.amount)}</p>
              <p className="text-sm text-muted-foreground mt-1">{t.reference}, {formatDateTime(t.created_at)}</p>
              {t.status === "success" && <div className="mt-auto pt-5"><RefundButton onClick={() => refund(t)} className="w-full" /></div>}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

const Standing = ({ t }: { t: Transaction }) => (
  <Badge variant={t.status === "success" ? "success" : t.status === "refunded" ? "outline" : "warning"}>
    {t.status === "success" ? "Paid" : t.status === "pending" ? "Waiting" : "Refunded"}
  </Badge>
);

const RefundButton = ({ onClick, className }: { onClick: () => void; className?: string }) => (
  <Button size="sm" variant="outline" onClick={onClick} className={className}>
    <RotateCcw className="w-4 h-4" /> Refund
  </Button>
);

export default PaymentsModule;
