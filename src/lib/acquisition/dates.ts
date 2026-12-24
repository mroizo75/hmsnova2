export const RANGE_PRESETS = ["7d", "28d", "3m", "6m", "12m", "custom"] as const;
export type RangePreset = (typeof RANGE_PRESETS)[number];

export type DateRange = {
  preset: RangePreset;
  start: Date;
  end: Date;
  startIso: string;
  endIso: string;
  compareStart: Date;
  compareEnd: Date;
  compareStartIso: string;
  compareEndIso: string;
  days: number;
};

function startOfDay(date: Date): Date {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function endOfDay(date: Date): Date {
  const next = new Date(date);
  next.setHours(23, 59, 59, 999);
  return next;
}

export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseIsoDate(value?: string | null): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function daysBetween(start: Date, end: Date): number {
  return Math.max(1, Math.round((startOfDay(end).getTime() - startOfDay(start).getTime()) / 86400000) + 1);
}

export function resolveDateRange(input: {
  preset?: string | null;
  from?: string | null;
  to?: string | null;
  now?: Date;
}): DateRange {
  const now = input.now ?? new Date();
  const today = startOfDay(now);
  const preset = RANGE_PRESETS.includes(input.preset as RangePreset)
    ? (input.preset as RangePreset)
    : "28d";

  let start = new Date(today);
  let end = endOfDay(today);

  if (preset === "custom") {
    const from = parseIsoDate(input.from);
    const to = parseIsoDate(input.to);
    start = from ?? new Date(today.getTime() - 27 * 86400000);
    end = endOfDay(to ?? today);
    if (start > end) {
      const swap = start;
      start = startOfDay(end);
      end = endOfDay(swap);
    }
  } else {
    const days = preset === "7d" ? 7 : preset === "28d" ? 28 : preset === "3m" ? 90 : preset === "6m" ? 180 : 365;
    start = new Date(today.getTime() - (days - 1) * 86400000);
  }

  const days = daysBetween(start, end);
  const compareEnd = endOfDay(new Date(start.getTime() - 86400000));
  const compareStart = startOfDay(new Date(compareEnd.getTime() - (days - 1) * 86400000));

  return {
    preset,
    start: startOfDay(start),
    end,
    startIso: toIsoDate(start),
    endIso: toIsoDate(end),
    compareStart,
    compareEnd,
    compareStartIso: toIsoDate(compareStart),
    compareEndIso: toIsoDate(compareEnd),
    days,
  };
}

export function eachIsoDate(startIso: string, endIso: string): string[] {
  const dates: string[] = [];
  const cursor = new Date(`${startIso}T00:00:00`);
  const end = new Date(`${endIso}T00:00:00`);
  while (cursor <= end) {
    dates.push(toIsoDate(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

export function formatPercent(value: number, digits = 1): string {
  return `${value.toFixed(digits).replace(".", ",")} %`;
}

export function formatNumber(value: number, digits = 0): string {
  return value.toLocaleString("nb-NO", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}
