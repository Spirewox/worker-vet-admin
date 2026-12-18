import { useEffect, useState } from "react"
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "../../ui/pagination"

/** Page numbers with ellipses: 1 … 4 5 [6] 7 8 … 34 */
export const pageWindow = (page: number, totalPages: number, spread = 1): (number | "gap")[] => {
  const pages = new Set<number>([1, totalPages])
  for (let p = page - spread; p <= page + spread; p++) if (p >= 1 && p <= totalPages) pages.add(p)
  const sorted = [...pages].sort((a, b) => a - b)
  const out: (number | "gap")[] = []
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push(p - sorted[i - 1] === 2 ? p - 1 : "gap")
    out.push(p)
  })
  return out
}

/** True while the viewport is at least `px` wide (Tailwind `sm` = 640). */
function useMinWidth(px: number) {
  const query = `(min-width: ${px}px)`
  const [matches, setMatches] = useState(() => typeof window === "undefined" || window.matchMedia(query).matches)
  useEffect(() => {
    const mql = window.matchMedia(query)
    const update = () => setMatches(mql.matches)
    update()
    mql.addEventListener("change", update)
    return () => mql.removeEventListener("change", update)
  }, [query])
  return matches
}

interface PageControlsProps {
  page: number
  totalPages: number
  total: number
  limit: number
  onPage: (page: number) => void
  onLimit?: (limit: number) => void
  pageSizes?: number[]
  noun?: string
}

export function PageControls({ page, totalPages, total, limit, onPage, onLimit, pageSizes = [10, 20, 50, 100], noun = "results" }: PageControlsProps) {
  const from = total === 0 ? 0 : (page - 1) * limit + 1
  const to = Math.min(page * limit, total)
  const wide = useMinWidth(640)
  const numbers = (spread: number) =>
    pageWindow(page, totalPages, spread).map((p, i) =>
      p === "gap" ? (
        <PaginationItem key={`gap-${i}`}>
          <PaginationEllipsis className="w-6 sm:size-9" />
        </PaginationItem>
      ) : (
        <PaginationItem key={p}>
          <PaginationLink isActive={p === page} onClick={() => onPage(p)} className="size-8 sm:size-9" aria-label={`Page ${p}`}>
            {p}
          </PaginationLink>
        </PaginationItem>
      ),
    )

  return (
    <div className="flex flex-col sm:flex-row flex-wrap items-center justify-between gap-3 text-sm text-slate-500 min-w-0 max-w-full">
      <div className="flex flex-wrap items-center justify-center gap-3">
        <span>
          {from}–{to} of {total} {noun}
        </span>
        {onLimit && (
          <label className="flex items-center gap-2">
            <span className="sr-only sm:not-sr-only">Rows</span>
            <select
              className="h-8 rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-700"
              value={limit}
              onChange={e => onLimit(Number(e.target.value))}
            >
              {pageSizes.map(size => (
                <option key={size} value={size}>{size}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      {totalPages > 1 && (
        <Pagination className="mx-0 w-auto max-w-full min-w-0">
          <PaginationContent className="flex-wrap justify-center gap-0.5 sm:gap-1">
            <PaginationItem>
              <PaginationPrevious className="px-2" onClick={() => onPage(Math.max(1, page - 1))} disabled={page <= 1} />
            </PaginationItem>
            {/* Phones: only first, current, last (1 … 6 … 34). Wider: one neighbour each side. */}
            {numbers(wide ? 1 : 0)}
            <PaginationItem>
              <PaginationNext className="px-2" onClick={() => onPage(Math.min(totalPages, page + 1))} disabled={page >= totalPages} />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      )}
    </div>
  )
}
