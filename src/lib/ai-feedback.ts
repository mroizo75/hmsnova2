/**
 * Feedback-logging: AI-forslag vs. brukerens endelige lagrede verdi.
 *
 * Ren bakgrunnslogging per tenant. Brukes bare til å måle om forslag i samme virksomhet blir bedre.
 * Skal aldri brukes til kryss-tenant trening, RAG eller tredjepartsmodeller.
 * Personvern: se personvernerklæringen (§ "AI-forslag og forbedring av tjenesten").
 */

import { prisma } from "@/lib/db";

interface LogAiFeedbackParams {
  tenantId: string;
  /** Kort, stabil identifikator for AI-funksjonen, f.eks. "risk_suggestion" eller "incident_root_cause". */
  feature: string;
  aiSuggestion: string;
  userFinalValue: string;
}

/** Logger AI-forslag vs. faktisk lagret verdi. Feiler aldri selve brukerflyten - kun logget til console ved feil. */
export async function logAiFeedback({
  tenantId,
  feature,
  aiSuggestion,
  userFinalValue,
}: LogAiFeedbackParams): Promise<void> {
  try {
    const wasEdited = aiSuggestion.trim() !== userFinalValue.trim();
    await prisma.aiFeedbackLog.create({
      data: {
        tenantId,
        feature,
        aiSuggestion,
        userFinalValue,
        wasEdited,
      },
    });
  } catch (error) {
    console.error("Kunne ikke logge AI-feedback:", error);
  }
}

/** Andel redigerte AI-forslag for én tenant. Returnerer bare tall, aldri tekst. */
export async function getTenantAiFeedbackQuality(tenantId: string): Promise<{
  total: number;
  edited: number;
  editRate: number | null;
}> {
  const [total, edited] = await Promise.all([
    prisma.aiFeedbackLog.count({ where: { tenantId } }),
    prisma.aiFeedbackLog.count({ where: { tenantId, wasEdited: true } }),
  ]);
  return {
    total,
    edited,
    editRate: total > 0 ? edited / total : null,
  };
}
