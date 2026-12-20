export function drawingOwnedByTenant(drawingTenantId: string, sessionTenantId: string): boolean {
  return drawingTenantId.length > 0 && drawingTenantId === sessionTenantId;
}

export function pinStaysOnRevision(pinRevisionId: string, selectedRevisionId: string): boolean {
  return pinRevisionId === selectedRevisionId;
}

export function checklistSubmitCreatesOneIncidentAndPin(input: {
  reportIncident: boolean;
  hasPin: boolean;
}): { incidents: number; pins: number } {
  return {
    incidents: input.reportIncident ? 1 : 0,
    pins: input.hasPin ? 1 : 0,
  };
}
