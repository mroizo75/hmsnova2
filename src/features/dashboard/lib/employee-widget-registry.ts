import {
  Home,
  ListTodo,
  FileText,
  AlertCircle,
  Beaker,
  GraduationCap,
  FileWarning,
  HardHat,
  BookOpen,
  BookOpenCheck,
  Plug,
  ShieldAlert,
  Clock,
  Briefcase,
  Eye,
  Heart,
  ListChecks,
  Wrench,
  Flame,
  Droplets,
  Stethoscope,
  Siren,
  SprayCan,
  UtensilsCrossed,
  ShieldCheck,
  MessageSquare,
  Headphones,
  CalendarDays,
  UserPlus,
  FolderArchive,
  GitBranch,
  type LucideIcon,
} from "lucide-react";

export interface EmployeeWidgetDefinition {
  id: string;
  label: string;
  description: string;
  icon: LucideIcon;
  href: string;
  color: string;
  bgColor: string;
  borderColor: string;
  /** Admin widget-ID som denne ansatt-widgeten mapper til */
  adminWidgetId?: string;
  /** Om widgeten skal vises i bunnnavigasjonen */
  showInBottomNav?: boolean;
}

export const EMPLOYEE_WIDGET_REGISTRY: EmployeeWidgetDefinition[] = [
  {
    id: "emp-documents",
    label: "Dokumenter",
    description: "Les HMS-dokumenter og instrukser",
    icon: FileText,
    href: "/ansatt/dokumenter",
    color: "text-blue-600",
    bgColor: "bg-blue-100",
    borderColor: "border-blue-300",
    adminWidgetId: "documents",
    showInBottomNav: true,
  },
  {
    id: "emp-incidents",
    label: "Avvik",
    description: "Meld avvik og uønskede hendelser",
    icon: AlertCircle,
    href: "/ansatt/avvik/ny",
    color: "text-red-600",
    bgColor: "bg-red-100",
    borderColor: "border-red-300",
    adminWidgetId: "incidents",
    showInBottomNav: true,
  },
  {
    id: "emp-measures",
    label: "Mine tiltak",
    description: "Tiltak som er tildelt deg",
    icon: ListTodo,
    href: "/ansatt/tiltak",
    color: "text-amber-700",
    bgColor: "bg-amber-100",
    borderColor: "border-amber-300",
    adminWidgetId: "actions",
  },
  {
    id: "emp-routines",
    label: "Rutiner",
    description: "Bedriftens rutiner og prosedyrer",
    icon: BookOpenCheck,
    href: "/ansatt/rutiner",
    color: "text-emerald-700",
    bgColor: "bg-emerald-100",
    borderColor: "border-emerald-300",
    adminWidgetId: "routines",
  },
  {
    id: "emp-handbook",
    label: "Håndbok",
    description: "Kvalitet, HMS og personal i ett system",
    icon: BookOpen,
    href: "/ansatt/handbok",
    color: "text-blue-700",
    bgColor: "bg-blue-100",
    borderColor: "border-blue-300",
    adminWidgetId: "hms-handbok",
    showInBottomNav: true,
  },
  {
    id: "emp-electrical",
    label: "Samsvarserklæringer",
    description: "Elektro og faglige erklæringer",
    icon: Plug,
    href: "/ansatt/samsvarserklaringer",
    color: "text-amber-700",
    bgColor: "bg-amber-100",
    borderColor: "border-amber-300",
    adminWidgetId: "electrical",
  },
  {
    id: "emp-ruh",
    label: "RUH",
    description: "Rapporter uønsket hendelse",
    icon: FileWarning,
    href: "/ansatt/ruh/ny",
    color: "text-amber-600",
    bgColor: "bg-amber-100",
    borderColor: "border-amber-300",
    adminWidgetId: "ruh",
  },
  {
    id: "emp-sja",
    label: "SJA",
    description: "Sikker Jobb Analyse",
    icon: HardHat,
    href: "/ansatt/sja",
    color: "text-orange-600",
    bgColor: "bg-orange-100",
    borderColor: "border-orange-300",
    adminWidgetId: "sja",
  },
  {
    id: "emp-moc",
    label: "Endringsledelse",
    description: "Foreslå og følge endringer",
    icon: GitBranch,
    href: "/ansatt/moc",
    color: "text-teal-700",
    bgColor: "bg-teal-100",
    borderColor: "border-teal-300",
    adminWidgetId: "moc",
  },
  {
    id: "emp-chemicals",
    label: "Stoffkartotek",
    description: "Kjemikalier og sikkerhetsdatablad",
    icon: Beaker,
    href: "/ansatt/stoffkartotek",
    color: "text-purple-600",
    bgColor: "bg-purple-100",
    borderColor: "border-purple-300",
    adminWidgetId: "chemicals",
  },
  {
    id: "emp-training",
    label: "Opplæring",
    description: "Kurs og kompetanseoversikt",
    icon: GraduationCap,
    href: "/ansatt/opplaering",
    color: "text-blue-600",
    bgColor: "bg-blue-100",
    borderColor: "border-blue-300",
    adminWidgetId: "training",
  },
  {
    id: "emp-fire-safety",
    label: "Brannøvelser",
    description: "Planlagte og gjennomførte brannøvelser",
    icon: Flame,
    href: "/ansatt/brannoevelser",
    color: "text-red-600",
    bgColor: "bg-red-100",
    borderColor: "border-red-300",
    adminWidgetId: "fire-safety",
  },
  {
    id: "emp-inspections",
    label: "Vernerunder",
    description: "Deltakelse i vernerunder",
    icon: Eye,
    href: "/ansatt/vernerunder",
    color: "text-teal-600",
    bgColor: "bg-teal-100",
    borderColor: "border-teal-300",
    adminWidgetId: "inspections",
  },
  {
    id: "emp-wellbeing",
    label: "Arbeidsmiljø",
    description: "Svar på kartlegging av psykososialt arbeidsmiljø",
    icon: Heart,
    href: "/ansatt/psykososialt",
    color: "text-rose-600",
    bgColor: "bg-rose-100",
    borderColor: "border-rose-300",
  },
  {
    id: "emp-checklists",
    label: "Sjekklister",
    description: "Fyll ut bedriftens kontroller",
    icon: ListChecks,
    href: "/ansatt/sjekklister",
    color: "text-emerald-700",
    bgColor: "bg-emerald-100",
    borderColor: "border-emerald-300",
  },
  {
    id: "emp-equipment-check",
    label: "Kontroll før bruk",
    description: "Dagens sjekk av truck og kran",
    icon: Wrench,
    href: "/ansatt/utstyr",
    color: "text-slate-700",
    bgColor: "bg-slate-100",
    borderColor: "border-slate-300",
  },
  {
    id: "emp-medicine",
    label: "Medisin",
    description: "Medisinoversikt og kontroller",
    icon: Stethoscope,
    href: "/ansatt/rutiner?q=medisin",
    color: "text-pink-600",
    bgColor: "bg-pink-100",
    borderColor: "border-pink-300",
    adminWidgetId: "medicine",
  },
  {
    id: "emp-medical-equipment",
    label: "Medisinsk utstyr",
    description: "Utstyrsoversikt og vedlikehold",
    icon: Siren,
    href: "/ansatt/rutiner?q=medisinsk%20utstyr",
    color: "text-rose-600",
    bgColor: "bg-rose-100",
    borderColor: "border-rose-300",
    adminWidgetId: "medical-equipment",
  },
  {
    id: "emp-food-safety",
    label: "Matsikkerhet",
    description: "Hygienekontroll og matsjekklister",
    icon: UtensilsCrossed,
    href: "/ansatt/rutiner?q=mat",
    color: "text-green-600",
    bgColor: "bg-green-100",
    borderColor: "border-green-300",
    adminWidgetId: "food-safety",
  },
  {
    id: "emp-cleaning",
    label: "Renhold",
    description: "Renholdskontroll og sjekklister",
    icon: SprayCan,
    href: "/ansatt/rutiner?q=renhold",
    color: "text-sky-600",
    bgColor: "bg-sky-100",
    borderColor: "border-sky-300",
    adminWidgetId: "cleaning",
  },
  {
    id: "emp-water-safety",
    label: "Vannsikkerhet",
    description: "Legionella-kontroll og vannsjekk",
    icon: Droplets,
    href: "/ansatt/rutiner?q=vann",
    color: "text-cyan-600",
    bgColor: "bg-cyan-100",
    borderColor: "border-cyan-300",
    adminWidgetId: "water-safety",
  },
  {
    id: "emp-bcm",
    label: "Beredskap",
    description: "Beredskapsplaner og rutiner",
    icon: ShieldCheck,
    href: "/ansatt/rutiner?q=beredskap",
    color: "text-rose-700",
    bgColor: "bg-rose-100",
    borderColor: "border-rose-300",
    adminWidgetId: "bcm",
  },
  {
    id: "emp-employee-reviews",
    label: "Medarbeidersamtaler",
    description: "Se og forbered dine medarbeidersamtaler",
    icon: MessageSquare,
    href: "/ansatt/medarbeidersamtale",
    color: "text-violet-600",
    bgColor: "bg-violet-100",
    borderColor: "border-violet-300",
    adminWidgetId: "employee-reviews",
  },
  {
    id: "emp-absence",
    label: "Fravær & ferie",
    description: "Registrer fravær og se dine fraværsoversikter",
    icon: CalendarDays,
    href: "/ansatt/fravaer",
    color: "text-teal-600",
    bgColor: "bg-teal-100",
    borderColor: "border-teal-300",
    adminWidgetId: "fravaer",
  },
  {
    id: "emp-boarding",
    label: "Onboarding",
    description: "Se dine onboarding-oppgaver",
    icon: UserPlus,
    href: "/ansatt/onboarding",
    color: "text-indigo-600",
    bgColor: "bg-indigo-100",
    borderColor: "border-indigo-300",
    adminWidgetId: "boarding",
  },
  {
    id: "emp-personnel",
    label: "Min personalmappe",
    description: "Se dokumenter i din personalmappe (GDPR art. 15)",
    icon: FolderArchive,
    href: "/ansatt/personalmappe",
    color: "text-slate-600",
    bgColor: "bg-slate-100",
    borderColor: "border-slate-300",
    adminWidgetId: "personnel-archive",
  },
  {
    id: "emp-whistleblowing",
    label: "Varsling",
    description: "Anonym varsling av kritikkverdige forhold",
    icon: ShieldAlert,
    href: "/ansatt/varsling",
    color: "text-orange-600",
    bgColor: "bg-orange-100",
    borderColor: "border-orange-300",
  },
  {
    id: "emp-time",
    label: "Timer",
    description: "Registrer timer, fravær og prosjekt",
    icon: Clock,
    href: "/ansatt/timeregistrering",
    color: "text-emerald-600",
    bgColor: "bg-emerald-100",
    borderColor: "border-emerald-300",
    showInBottomNav: true,
  },
  {
    id: "emp-jobs",
    label: "Jobber",
    description: "Aktive jobber hos kunden",
    icon: Briefcase,
    href: "/ansatt/jobber",
    color: "text-emerald-700",
    bgColor: "bg-emerald-100",
    borderColor: "border-emerald-300",
  },
  {
    id: "emp-support",
    label: "Hjelp",
    description: "Chat med HMS-representantene våre",
    icon: Headphones,
    href: "/ansatt/hjelp",
    color: "text-violet-600",
    bgColor: "bg-violet-100",
    borderColor: "border-violet-300",
    showInBottomNav: true,
  },
];

export const EMPLOYEE_HR_WIDGET_IDS = new Set([
  "emp-employee-reviews",
  "emp-absence",
  "emp-boarding",
  "emp-personnel",
]);

export const DEFAULT_EMPLOYEE_WIDGET_IDS = EMPLOYEE_WIDGET_REGISTRY.map((w) => w.id);

const ALWAYS_VISIBLE_EMPLOYEE_WIDGET_IDS = new Set([
  "emp-whistleblowing",
  "emp-handbook",
  "emp-support",
]);

/**
 * Filtrerer og sorterer ansatt-widgets basert på admin-dashboardets lockedDashboardConfig.
 * Håndbok vises alltid (IK-HMS § 5: dokumentasjon skal være tilgjengelig for ansatte).
 * Widgets uten adminWidgetId vises alltid etter de konfigurerte flisene.
 */
export function getEmployeeWidgetsFromLockedConfig(
  lockedConfig: Array<{ id: string }> | null | undefined
): EmployeeWidgetDefinition[] {
  if (!lockedConfig || lockedConfig.length === 0) {
    return EMPLOYEE_WIDGET_REGISTRY;
  }

  const adminWidgetOrder = new Map(
    lockedConfig.map((widget, index) => [
      widget.id === "beredskap" ? "bcm" : widget.id,
      index,
    ])
  );

  return EMPLOYEE_WIDGET_REGISTRY
    .filter((empWidget) => {
      if (!empWidget.adminWidgetId) return true;
      if (ALWAYS_VISIBLE_EMPLOYEE_WIDGET_IDS.has(empWidget.id)) return true;
      if (adminWidgetOrder.has(empWidget.adminWidgetId)) return true;
      // Eldre flis «absence» var både timer og fravær. Behold ansatt-flisen til menyen lagres på nytt.
      return empWidget.adminWidgetId === "fravaer" && adminWidgetOrder.has("absence");
    })
    .sort((left, right) => {
      const leftOrder = left.adminWidgetId
        ? adminWidgetOrder.get(left.adminWidgetId)
        : undefined;
      const rightOrder = right.adminWidgetId
        ? adminWidgetOrder.get(right.adminWidgetId)
        : undefined;

      return (leftOrder ?? Number.MAX_SAFE_INTEGER) -
        (rightOrder ?? Number.MAX_SAFE_INTEGER);
    });
}

export function getEmployeeBottomNavItems(
  widgets: EmployeeWidgetDefinition[]
): EmployeeWidgetDefinition[] {
  return widgets.filter((w) => w.showInBottomNav);
}
