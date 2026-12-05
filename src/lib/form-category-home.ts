import type { FormCategory } from "@prisma/client";

/**
 * Hvor et egendefinert skjema hører hjemme.
 * Kategorien i skjemabyggeren er funksjonen skjemaet og utfyllingene vises i.
 * Egendefinert (CUSTOM) blir bare i Skjemaer.
 */
export interface FormCategoryHome {
  href: string;
  label: string;
  summary: string;
}

export const FORM_CATEGORY_HOME: Partial<Record<FormCategory, FormCategoryHome>> = {
  CHECKLIST: {
    href: "/dashboard/sjekklister",
    label: "Sjekklister",
    summary: "Sjekklisten og utfyllingene vises under Sjekklister.",
  },
  INSPECTION: {
    href: "/dashboard/inspections",
    label: "Vernerunde",
    summary: "Skjemaet kan velges når en vernerunde opprettes, og utfyllingene vises under Vernerunde.",
  },
  WELLBEING: {
    href: "/dashboard/wellbeing",
    label: "Psykososial puls",
    summary: "Skjemaet og svarene vises under Psykososial puls. Svarene lagres uten navn når anonyme svar er på.",
  },
  MEETING: {
    href: "/dashboard/meetings",
    label: "Møter",
    summary: "Møtereferatet og utfyllingene vises under Møter.",
  },
  INCIDENT: {
    href: "/dashboard/incidents",
    label: "Avvik og hendelser",
    summary: "Skjemaet og utfyllingene vises under Avvik og hendelser.",
  },
  RISK: {
    href: "/dashboard/risks",
    label: "Risikovurderinger",
    summary: "Skjemaet og utfyllingene vises under Risikovurderinger.",
  },
  TRAINING: {
    href: "/dashboard/training",
    label: "Kompetanse",
    summary: "Skjemaet og utfyllingene vises under Kompetanse.",
  },
  TIMESHEET: {
    href: "/dashboard/time-registration",
    label: "Timeregistrering",
    summary: "Timelisten og utfyllingene vises under Timeregistrering.",
  },
  COMPLAINT: {
    href: "/dashboard/complaints",
    label: "Kundeklager",
    summary: "Klageskjemaet og utfyllingene vises under Kundeklager.",
  },
  BCM: {
    href: "/dashboard/bcm",
    label: "Beredskap",
    summary: "Skjemaet og utfyllingene vises under Beredskap.",
  },
};

export function formCategoryHome(category: string): FormCategoryHome | null {
  if (!(category in FORM_CATEGORY_HOME)) return null;
  return FORM_CATEGORY_HOME[category as FormCategory] ?? null;
}

export function isFormCategory(value: string): value is FormCategory {
  return (
    value === "MEETING" ||
    value === "INSPECTION" ||
    value === "INCIDENT" ||
    value === "RISK" ||
    value === "TRAINING" ||
    value === "CHECKLIST" ||
    value === "TIMESHEET" ||
    value === "WELLBEING" ||
    value === "BCM" ||
    value === "COMPLAINT" ||
    value === "CUSTOM"
  );
}
