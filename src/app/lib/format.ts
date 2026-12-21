import { toDay } from "./dateRange";

// Currency / formatting helpers. The platform operates in Nigerian Naira.
export const CURRENCY_SYMBOL = "₦";

export const formatNaira = (amount?: number | null) =>
  `${CURRENCY_SYMBOL}${Number(amount ?? 0).toLocaleString()}`;

export const formatDate = (value?: string | Date | null) => {
  if (!value) return "—";
  const date = new Date(value);
  if (isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

export const formatDateTime = (value?: string | Date | null) => {
  if (!value) return "—";
  const date = new Date(value);
  if (isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

/** "Today", "Tomorrow" or "Yesterday". Null for any other day. */
export const nearDay = (iso: string) => {
  const day = toDay(new Date(iso));
  const from = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return toDay(d); };
  return day === from(0) ? "Today" : day === from(1) ? "Tomorrow" : day === from(-1) ? "Yesterday" : null;
};
