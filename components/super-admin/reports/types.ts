import { formatCount, formatMoneyIn, formatPercent, formatRating } from "@/lib/format";

// Cross-clinic report (S6): response shape and the measures a super admin can compare by.

export type GroupBy = "clinic" | "service" | "doctor" | "month" | "day" | "weekday" | "hour";

export type Metrics = {
  total: number;
  completed: number;
  cancelled: number;
  noShow: number;
  cancellationRate: number;
  noShowRate: number;
  completionRate: number;
  patients: number;
  revenue: number;
  averageRating: number | null;
  reviews: number;
};

export type ReportRow = Metrics & { key: string; label: string; detail: string | null; isActive?: boolean };

export type Report = {
  range: { startDate: string; endDate: string; days: number; today: string; maxDays: number; timezone: string };
  groupBy: GroupBy;
  clinicIds: string[];
  currency: string;
  totals: Metrics;
  rows: ReportRow[];
  trend: { month: string; total: number; cancelled: number }[];
  clinics: { id: string; name: string; code: string; isActive: boolean }[];
};

export const GROUPS: { value: GroupBy; label: string; plural: string }[] = [
  { value: "clinic", label: "Clinic", plural: "clinics" },
  { value: "service", label: "Service", plural: "services" },
  { value: "doctor", label: "Doctor", plural: "doctors" },
  { value: "month", label: "Month", plural: "months" },
];

/** Clinic admin reports (C13): one clinic, so no clinic grouping, plus finer time groupings. */
export const CLINIC_GROUPS: { value: GroupBy; label: string; plural: string }[] = [
  { value: "service", label: "Service", plural: "services" },
  { value: "doctor", label: "Doctor", plural: "doctors" },
  { value: "month", label: "Month", plural: "months" },
  { value: "day", label: "Day", plural: "days" },
  { value: "weekday", label: "Day of the week", plural: "days of the week" },
  { value: "hour", label: "Time of day", plural: "hours" },
];

export type MetricKey = "total" | "revenue" | "patients" | "completionRate" | "cancellationRate" | "noShowRate" | "averageRating";

export type MetricDef = {
  key: MetricKey;
  label: string;
  /** Lower-case noun for chart sentences, e.g. "appointments". */
  unit: string;
  /** How the chart formats values. */
  style: "count" | "percent" | "money" | "rating";
  /** Higher is worse (shown first anyway, but the description says so). */
  lowerIsBetter?: boolean;
};

export const METRICS: MetricDef[] = [
  { key: "total", label: "Appointments", unit: "appointments", style: "count" },
  { key: "revenue", label: "Revenue (paid)", unit: "revenue", style: "money" },
  { key: "patients", label: "Unique patients", unit: "patients", style: "count" },
  { key: "completionRate", label: "Completion rate", unit: "completed", style: "percent" },
  { key: "cancellationRate", label: "Cancellation rate", unit: "cancelled", style: "percent", lowerIsBetter: true },
  { key: "noShowRate", label: "No-show rate", unit: "no-shows", style: "percent", lowerIsBetter: true },
  { key: "averageRating", label: "Average rating", unit: "out of 5", style: "rating" },
];

export const metricOf = (key: string | undefined) => METRICS.find((m) => m.key === key) ?? METRICS[0];

/** A metric's value for a row; null when it can't be worked out (no bookings, no reviews). */
export function metricValue(row: Metrics, metric: MetricDef): number | null {
  if (metric.key === "averageRating") return row.averageRating;
  if (metric.style === "percent" && !row.total) return null;
  return row[metric.key];
}

export function formatMetric(value: number | null, style: MetricDef["style"], currency: string) {
  if (value === null) return "-";
  if (style === "percent") return formatPercent(value);
  if (style === "money") return formatMoneyIn(value, currency);
  if (style === "rating") return formatRating(value);
  return formatCount(value);
}
