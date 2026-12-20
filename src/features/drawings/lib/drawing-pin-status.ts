export type DrawingPinVisualStatus = "OPEN" | "IN_PROGRESS" | "CLOSED" | "RISK";

export function pinStatusLabel(status: DrawingPinVisualStatus): string {
  if (status === "CLOSED") return "Lukket";
  if (status === "IN_PROGRESS") return "Under behandling";
  if (status === "RISK") return "Risiko";
  return "Åpent";
}

export function pinStatusClass(status: DrawingPinVisualStatus): string {
  if (status === "CLOSED") return "bg-emerald-600 text-white";
  if (status === "IN_PROGRESS") return "bg-orange-500 text-white";
  if (status === "RISK") return "bg-blue-600 text-white";
  return "bg-red-600 text-white";
}

export function incidentPinStatus(status: string | null | undefined): DrawingPinVisualStatus {
  if (status === "CLOSED") return "CLOSED";
  if (status === "IN_PROGRESS" || status === "RESOLVED") return "IN_PROGRESS";
  return "OPEN";
}
