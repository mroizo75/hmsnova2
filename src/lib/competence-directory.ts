/** Intern adresse for ansatte som er registrert uten invitasjon. */
export const COMPETENCE_DIRECTORY_EMAIL_DOMAIN = "kompetanse.hmsnova.invalid";

export function isCompetenceDirectoryEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.toLowerCase().endsWith(`@${COMPETENCE_DIRECTORY_EMAIL_DOMAIN}`);
}

/** Vises i stedet for den interne adressen. Personen kan ikke logge inn. */
export function employeeContactLabel(email: string | null | undefined): string {
  if (!email || isCompetenceDirectoryEmail(email)) return "Ikke invitert";
  return email;
}

export function normalizePersonName(name: string | null | undefined): string {
  return (name ?? "").trim().toLocaleLowerCase("nb").replace(/\s+/g, " ");
}
