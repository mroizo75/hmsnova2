import type { EquipmentCategory } from "@/lib/equipment-approval";

/**
 * Daglig kontroll før bruk av arbeidsutstyr.
 * FuA § 10-6: bare forskriftsmessig utstyr skal brukes.
 * FuA § 12-5: utstyr med sikkerhetsfeil tas straks ut av bruk.
 * FuA § 12-8: det skal fremgå hva som er kontrollert, og hvem som kontrollerte.
 * Punktene er virksomhetens før-bruk-kontroll. Produsentens bruksanvisning gjelder i tillegg.
 */

export type PreUseItem = { id: string; prompt: string };
export type PreUseResult = "OK" | "DEVIATION";
export type TodayPreUseStatus = "MANGLER" | "OK" | "AVVIK" | "UTE";

const COMMON: PreUseItem[] = [
  { id: "damage", prompt: "Ingen synlig skade, lekkasje eller løse deler" },
  { id: "safety", prompt: "Verneinnretninger og nødstopp virker" },
  { id: "area", prompt: "Arbeidsområdet er ryddig nok til sikker bruk" },
];

const TRUCK: PreUseItem[] = [
  { id: "brakes", prompt: "Bremser og styring virker" },
  { id: "horn", prompt: "Horn og lys virker" },
  { id: "forks", prompt: "Gafler, kjetting og mast er uten synlig skade" },
  { id: "plate", prompt: "Merkeskilt med løfteevne er lesbart" },
  { id: "belt", prompt: "Setebelte er helt" },
];

const CRANE: PreUseItem[] = [
  { id: "path", prompt: "Kjørebanen er fri og endebrytere er på plass" },
  { id: "hook", prompt: "Krok og sikkerhetslås er hel" },
  { id: "wire", prompt: "Vaier eller kjetting er uten synlig skade" },
  { id: "control", prompt: "Betjening og nødstopp virker" },
  { id: "brake", prompt: "Brems holder" },
];

export function getPreUseItems(category: EquipmentCategory): PreUseItem[] {
  if (category === "LOFTE_STABLEVOGN") return [...TRUCK, ...COMMON];
  if (category === "LOFT_HENGENDE") return [...CRANE, ...COMMON];
  return [...COMMON];
}

export function osloDateKey(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Oslo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Kalenderdato i Oslo, lagret som UTC midt på dagen. */
export function osloNoon(date = new Date()): Date {
  const [year, month, day] = osloDateKey(date).split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
}

export function osloDayBounds(date = new Date()): { gte: Date; lt: Date } {
  const [year, month, day] = osloDateKey(date).split("-").map(Number);
  return {
    gte: new Date(Date.UTC(year, month - 1, day, 0, 0, 0)),
    lt: new Date(Date.UTC(year, month - 1, day + 1, 0, 0, 0)),
  };
}

export function isSameOsloDate(value: Date, day = new Date()): boolean {
  return osloDateKey(value) === osloDateKey(day);
}

export function evaluatePreUseAnswers(
  category: EquipmentCategory,
  answers: Array<{ id: string; ok: boolean }>,
): { result: PreUseResult; items: Array<{ id: string; prompt: string; ok: boolean }> } | { error: string } {
  const expected = getPreUseItems(category);
  const byId = new Map(answers.map((answer) => [answer.id, answer.ok]));
  if (expected.some((item) => !byId.has(item.id)) || answers.length !== expected.length) {
    return { error: "Alle kontrollpunktene må være vurdert." };
  }
  const items = expected.map((item) => ({ ...item, ok: byId.get(item.id) === true }));
  return {
    result: items.every((item) => item.ok) ? "OK" : "DEVIATION",
    items,
  };
}

export function todayPreUseStatus(input: {
  operationalStatus: "IN_USE" | "OUT_OF_SERVICE";
  result?: PreUseResult | null;
}): TodayPreUseStatus {
  if (input.operationalStatus === "OUT_OF_SERVICE") return "UTE";
  if (input.result === "OK") return "OK";
  if (input.result === "DEVIATION") return "AVVIK";
  return "MANGLER";
}

export const PRE_USE_PHOTO_MAX = 4;

export const TODAY_PRE_USE_LABELS: Record<TodayPreUseStatus, string> = {
  MANGLER: "Ikke utført i dag",
  OK: "Utført i dag",
  AVVIK: "Avvik i dag",
  UTE: "Ute av drift",
};
