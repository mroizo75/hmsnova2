/** Avvik fra vernerunde arver prosjektet inspeksjonen allerede er knyttet til. */
export function inheritedInspectionProjectId(
  inspectionProjectId: string | null | undefined,
): string | null {
  return inspectionProjectId ?? null;
}
