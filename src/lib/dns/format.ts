import type { DnsCategory } from "./types";

const CATEGORY_LABEL: Record<DnsCategory, string> = {
  gaming: "بازی",
  streaming: "استریم",
  general: "عمومی",
  privacy: "حریم خصوصی",
};

export function categoryLabel(value: string): string {
  if (value in CATEGORY_LABEL) return CATEGORY_LABEL[value as DnsCategory];
  return "عمومی";
}

export function formatNum(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("fa-IR").format(value);
}

export function formatWhen(iso: string | null | undefined): string {
  if (!iso) return "هنوز دیده نشده";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "هنوز دیده نشده";
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatDay(day: string): string {
  const date = new Date(`${day}T12:00:00`);
  if (Number.isNaN(date.getTime())) return day;
  return new Intl.DateTimeFormat("fa-IR", { month: "short", day: "numeric" }).format(date);
}

export function isUnauthorized(error: unknown): boolean {
  return error instanceof Error && /unauthorized/i.test(error.message);
}
