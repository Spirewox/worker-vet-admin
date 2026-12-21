import { useState } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { StatCard } from "../AdminDashboard";
import { Download, RotateCcw } from "lucide-react";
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
  const [status, setStatus] = useState("");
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
      {/* Pagehead */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-label tracking-label uppercase font-semibold text-muted-foreground">Money in</p>
          <h2 className="font-display font-extrabold text-h2 tracking-display leading-display text-foreground mt-1">
            Payments and revenue.
          </h2>
          <p className="text-muted-foreground mt-2">Training, certificate and hard-copy transactions.</p>
        </div>
        <Button variant="outline" onClick={exportTxns}><Download className="w-4 h-4" /> Export CSV</Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 md:gap-6">
        <StatCard title="Total revenue" value={formatNaira(summary?.total)} plate
          description="All time"
          trend={summary?.totalMoM != null ? `${Math.abs(summary.totalMoM)}% ${summary.totalMoM >= 0 ? "more" : "less"} than last month` : undefined} />
        <StatCard title="Training" value={formatNaira(summary?.training)} description="Course purchases" />
        <StatCard title="Certificates" value={formatNaira(summary?.certificate)} description="Certificates issued" />
        <StatCard title="Hard copies" value={formatNaira(summary?.hardcopy)} description="Shipped certificates" />
      </div>

      <Card>
        <CardContent className="p-6 space-y-4">
          {/* Toolbar */}
          <div className="wv-toolbar">
            {TYPE_FILTERS.map((f) => (
              <button key={f.value} type="button" className="wv-filter" aria-pressed={type === f.value}
                onClick={() => setType(f.value)}>
                {f.label}
              </button>
            ))}
            <div className="wv-toolbar__end">
              {STATUS_FILTERS.map((f) => (
                <button key={f.value} type="button" className="wv-filter" aria-pressed={status === f.value}
                  onClick={() => setStatus(f.value)}>
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {isLoading ? (
            <div className="divide-y divide-border">
              {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-14 bg-background animate-pulse" />)}
            </div>
          ) : !txns?.length ? (
            <div className="border border-dashed border-border rounded-control p-8">
              <p className="font-semibold text-foreground">No transactions match.</p>
              <p className="text-sm text-muted-foreground mt-1">Clear a filter to see more.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="wv-table wv-table--rows min-w-[640px]">
                <thead>
                  <tr>
                    <th>Candidate</th>
                    <th>Type</th>
                    <th className="wv-num">Amount</th>
                    <th>Standing</th>
                    <th>When</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {txns.map((t) => (
                    <tr key={t._id}>
                      <td>
                        <p className="font-semibold text-foreground">{t.candidate_name}</p>
                        <p className="text-xs text-muted-foreground">{t.description} · {t.reference}</p>
                      </td>
                      <td><Badge variant="outline">{TYPE_LABEL[t.type]}</Badge></td>
                      <td className="wv-num font-semibold tabular-nums whitespace-nowrap">{formatNaira(t.amount)}</td>
                      <td>
                        <Badge variant={t.status === "success" ? "success" : t.status === "refunded" ? "outline" : "warning"} className="capitalize">
                          {t.status === "success" ? "Paid" : t.status === "pending" ? "Waiting" : "Refunded"}
                        </Badge>
                      </td>
                      <td className="text-sm text-muted-foreground whitespace-nowrap">{formatDateTime(t.created_at)}</td>
                      <td className="wv-num">
                        {t.status === "success" && (
                          <Button size="sm" variant="outline" onClick={() => refund(t)}>
                            <RotateCcw className="w-3.5 h-3.5" /> Refund
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!isLoading && !!txns?.length && (
            <p className="border-t border-border pt-3 text-label tracking-label uppercase font-semibold text-muted-foreground">
              {txns.length} transaction{txns.length === 1 ? "" : "s"} shown
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default PaymentsModule;
