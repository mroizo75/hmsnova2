export interface TavleRiskCandidate {
  id: string;
  projectId: string | null;
}

/**
 * Prosjektkoblet tavle skal ikke vise en virksomhetsvurdering uten prosjekt,
 * med mindre den er eksplisitt valgt. Uten valg brukes prosjektets vurdering.
 */
export function selectTavleRiskAssessment(input: {
  projectId: string | null;
  explicitId: string | null;
  explicit: TavleRiskCandidate | null;
  projectAssessment: TavleRiskCandidate | null;
}): TavleRiskCandidate | null {
  if (input.explicitId) {
    if (!input.explicit || input.explicit.id !== input.explicitId) return null;
    if (!input.projectId) return input.explicit;
    if (input.explicit.projectId === input.projectId) return input.explicit;
    if (input.explicit.projectId === null) return input.explicit;
    return null;
  }
  if (input.projectId) return input.projectAssessment;
  return null;
}
