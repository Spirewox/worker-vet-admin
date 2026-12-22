import { pageWindow } from "../../../lib/pipeline";
import { Dropdown } from "../../brand/Dropdown";
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "../../ui/pagination";

/** Where you are in a long list, how much of it to show, and the way through it. */
export const PageControls = ({ page, totalPages, total, limit, noun, onPage, onLimit }: {
  page: number; totalPages: number; total: number; limit: number; noun: string; onPage: (page: number) => void; onLimit?: (limit: number) => void;
}) => !total ? null : (
  <div className="flex w-full flex-col items-center justify-between gap-3 text-sm text-muted-foreground sm:flex-row">
    <div className="flex items-center gap-3">
      <span className="tabular-nums whitespace-nowrap">{(page - 1) * limit + 1} to {Math.min(page * limit, total)} of {total} {noun}</span>
      {onLimit && <Dropdown size="small" className="w-32!" label="Rows on a page" value={String(limit)} onChange={(v) => onLimit(Number(v))} options={["10", "20", "50", "100"].map((n) => ({ value: n, label: `${n} rows` }))} />}
    </div>
    {totalPages > 1 && (
      <Pagination className="mx-0 w-auto">
        <PaginationContent className="flex-wrap justify-center">
          <PaginationItem><PaginationPrevious onClick={() => onPage(page - 1)} disabled={page <= 1} /></PaginationItem>
          {pageWindow(page, totalPages).map((p, i) => (
            <PaginationItem key={p === "gap" ? `gap-${i}` : p} className={p === "gap" || p !== page ? "max-sm:hidden" : undefined}>
              {p === "gap" ? <PaginationEllipsis /> : <PaginationLink isActive={p === page} aria-label={`Page ${p}`} onClick={() => onPage(p)}>{p}</PaginationLink>}
            </PaginationItem>
          ))}
          <PaginationItem><PaginationNext onClick={() => onPage(page + 1)} disabled={page >= totalPages} /></PaginationItem>
        </PaginationContent>
      </Pagination>
    )}
  </div>
);
