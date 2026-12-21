import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { History } from "lucide-react";
import { useAuditLog } from "../../hooks/useAudit";
import { formatDateTime } from "../../lib/format";

const AuditModule = () => {
  const { data: entries, isLoading } = useAuditLog();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display font-extrabold text-h2 tracking-display leading-display text-foreground">Audit log.</h2>
        <p className="text-muted-foreground mt-1">A record of administrative actions across the platform.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2"><History className="w-4 h-4" /> Activity</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="divide-y divide-border">
              {Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-14 bg-background animate-pulse" />)}
            </div>
          ) : !entries?.length ? (
            <div className="flex items-center justify-center h-40 text-sm text-muted-foreground">No audit entries yet.</div>
          ) : (
            <div className="divide-y divide-border">
              {entries.map((e) => (
                <div key={e._id} className="flex items-center gap-4 px-6 py-3.5">
                  <div className="w-2 h-2 rounded-full bg-primary shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-foreground">
                      <span className="font-semibold">{e.actor}</span> {e.action}{" "}
                      <span className="text-foreground-secondary">{e.target}</span>
                    </p>
                  </div>
                  <span className="text-xs text-muted-foreground shrink-0">{formatDateTime(e.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AuditModule;
