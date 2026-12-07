"use server";

import { Role } from "@prisma/client";

import { AiDisabledError, generateAIResponse } from "@/lib/ai";
import { convertDocumentToPDF, extractTextFromPDF } from "@/lib/adobe-pdf";
import { validateDocumentFile, validateFileSize } from "@/lib/file-validation";
import { checkRateLimitPolicy } from "@/lib/rate-limit";
import { getAuthContext } from "@/lib/server-authorization";
import { parseCvCompetenceResponse, type CvQualification } from "@/features/training/lib/cv-competence";

const READ_ROLES: Role[] = ["ADMIN", "HR", "HMS", "HMS_KOORDINATOR", "LEDER"];
const PDF_MIME = "application/pdf";
const WORD_MIMES = new Set([
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export type CvCompetenceResult =
  | { success: true; qualifications: CvQualification[] }
  | { success: false; error: string };

function fail(error: string): CvCompetenceResult {
  return { success: false, error };
}

function readFailure(error: unknown): string {
  if (error instanceof AiDisabledError) {
    return "AI er ikke slått på. Slå den på under Innstillinger for å lese en CV.";
  }
  if (error instanceof Error) {
    if (error.message === "AI er ikke konfigurert") return "AI er ikke konfigurert.";
    if (error.message.startsWith("OpenAI")) return "Kunne ikke lese CV-en. Prøv igjen.";
    if (error.message.includes("Adobe") || error.message.includes("konvertere dokument")) {
      return "Kunne ikke lese teksten i dokumentet. Prøv igjen om litt.";
    }
    if (error.message.length < 180 && !error.message.includes("prisma")) return error.message;
  }
  return "Kunne ikke lese CV-en.";
}

async function extractCvText(buffer: Buffer, mimeType: string): Promise<string> {
  if (mimeType === PDF_MIME) return extractTextFromPDF(buffer);
  if (WORD_MIMES.has(mimeType)) {
    const pdf = await convertDocumentToPDF(buffer, mimeType);
    return extractTextFromPDF(pdf);
  }
  throw new Error("CV må være PDF eller Word.");
}

export async function readCompetenceFromCv(formData: FormData): Promise<CvCompetenceResult> {
  try {
    const auth = await getAuthContext();
    if (!auth || !READ_ROLES.includes(auth.role)) {
      return fail("Du kan ikke lese inn en CV.");
    }

    const rateLimit = await checkRateLimitPolicy({
      policy: "expensiveOperation",
      scope: "cv-competence",
      identifiers: [auth.userId, auth.tenantId],
      failClosed: true,
    });
    if (!rateLimit.success) {
      return fail("For mange forsøk. Prøv igjen senere.");
    }

    const file = formData.get("file");
    if (!(file instanceof File)) return fail("Velg en CV.");

    const sizeValidation = validateFileSize(file.size, 8);
    if (!sizeValidation.isValid) return fail(sizeValidation.error ?? "Filen er for stor.");

    const buffer = Buffer.from(await file.arrayBuffer());
    const validation = await validateDocumentFile(buffer);
    if (!validation.isValid || !validation.detectedType) {
      return fail(validation.error ?? "Ugyldig dokument.");
    }

    const text = await extractCvText(buffer, validation.detectedType);
    if (text.trim().length < 40) {
      return fail("Dokumentet inneholder for lite lesbar tekst.");
    }

    const response = await generateAIResponse(
      `Les CV-en og hent utdanning, kurs, fagbrev, sertifikater og førerbevis.
Returner KUN dette JSON-objektet:
{"qualifications":[{"title":"kort tittel","provider":null,"completedAt":null,"validUntil":null}]}
Regler:
- Maks 30 poster. Tittel under 120 tegn.
- completedAt og validUntil skal være YYYY-MM-DD bare når CV-en oppgir dag, måned og år. Bare årstall eller periode skal inn i tittelen, som "HMS for ledere (2019)" eller "Data (2003–2005)", og completedAt skal være null. Ikke bruk 1. januar eller 31. desember som stedfortreder.
- provider er arrangør eller skole når den står i teksten. Ellers null.
- Ikke ta med stillinger, arbeidsgivere, adresse, telefon, e-post eller fødselsnummer.
- Ikke finn på kurs som ikke står i teksten.
- Samlede koder som T1-T2-T4 kan stå i én tittel.

CV:
${text.slice(0, 40_000)}`,
      "gpt-4o-mini",
      {
        tenantId: auth.tenantId,
        includesTenantContext: true,
        bypassCache: true,
        cacheScope: `cv-competence:${auth.tenantId}`,
        rateLimitScope: `cv-competence:${auth.tenantId}`,
        budgetScope: auth.tenantId,
        systemPrompt:
          "Du henter dokumentert kompetanse fra en CV etter AML § 3-2. Du legger ikke til fakta som ikke står i teksten. Svaret er bare JSON.",
      },
    );

    return { success: true, qualifications: parseCvCompetenceResponse(response) };
  } catch (error: unknown) {
    return fail(readFailure(error));
  }
}
