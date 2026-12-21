import * as React from "react";

export interface Column<T> {
  key: string;
  head: string;
  /** A number: ranged right, in figures of one width. */
  num?: boolean;
  /** The row's own actions, at its end. The head is read aloud but not shown. */
  actions?: boolean;
  cell: (row: T) => React.ReactNode;
}

/** The brand's table: capitals over a rule, one line a record, the row's action at its end. */
export function DataTable<T>({
  label, columns, rows, rowKey, expanded, foot, minWidth = 680,
}: {
  label: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** What opens under a row, when it is open. */
  expanded?: (row: T) => React.ReactNode;
  foot?: React.ReactNode;
  minWidth?: number;
}) {
  return (
    <div className="rounded-card bg-card shadow-resting p-6">
      <div className="relative overflow-x-auto" role="region" aria-label={label} tabIndex={0}>
        <table className="wv-table wv-table--rows" style={{ minWidth }}>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} scope="col" className={c.num || c.actions ? "wv-num" : undefined}>
                  {c.actions ? <span className="sr-only">{c.head}</span> : c.head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const more = expanded?.(row);
              return (
                <React.Fragment key={rowKey(row)}>
                  <tr>
                    {columns.map((c) => (
                      <td key={c.key} className={c.num || c.actions ? "wv-num" : undefined}>
                        {c.actions ? <div className="flex items-center justify-end gap-2">{c.cell(row)}</div> : c.cell(row)}
                      </td>
                    ))}
                  </tr>
                  {more && <tr><td colSpan={columns.length}>{more}</td></tr>}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {foot && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-sm text-muted-foreground">
          {foot}
        </div>
      )}
    </div>
  );
}
