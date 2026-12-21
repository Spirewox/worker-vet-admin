import { DataTable } from "../brand/DataTable";
import { EmptyState } from "../brand/EmptyState";
import { LoadingTable } from "../brand/Loader";
import { useAuditLog } from "../../hooks/useAudit";
import { formatDateTime } from "../../lib/format";

const AuditModule = () => {
  const { data: entries, isLoading } = useAuditLog();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display font-extrabold text-h3 tracking-display leading-display text-foreground">Audit log.</h2>
        <p className="text-muted-foreground mt-1">What was changed, by whom and when.</p>
      </div>

      {isLoading ? (
        <LoadingTable label="Loading the audit log" />
      ) : !entries?.length ? (
        <EmptyState figure="empty" title="Nothing recorded yet.">Every change an administrator makes is written here.</EmptyState>
      ) : (
        <DataTable
          label="Audit log"
          rows={entries}
          rowKey={(e) => e._id}
          columns={[
            { key: "actor", head: "Administrator", cell: (e) => <span className="font-semibold text-foreground">{e.actor}</span> },
            { key: "action", head: "Action", cell: (e) => <span className="inline-block first-letter:uppercase">{e.action}</span> },
            { key: "target", head: "On", cell: (e) => e.target },
            { key: "when", head: "When", cell: (e) => <span className="text-muted-foreground whitespace-nowrap">{formatDateTime(e.created_at)}</span> },
          ]}
        />
      )}
    </div>
  );
};

export default AuditModule;
