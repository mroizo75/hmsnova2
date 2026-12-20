import {
  normalizeInspectionFinding,
  type InspectionFindingDraft,
} from "@/lib/inspection-findings";
import { parseFormFileKeys } from "@/lib/form-file-keys";
import { isInspectionImageKey } from "@/lib/inspection-image-keys";

export type InspectionFormDraftState = {
  submissionId: string;
  values: Record<string, string>;
  comments: Record<string, string>;
  signature: string;
  findings: Record<string, InspectionFindingDraft[]>;
  fileKeys: Record<string, string[]>;
  inspectionImageKeys: string[];
};

export function parseInspectionFormDraft(
  submission:
    | {
        id: string;
        status: string;
        metadata: string | null;
        fieldValues: Array<{ fieldId: string; value: string | null; fileKey?: string | null }>;
      }
    | null
    | undefined,
): InspectionFormDraftState | null {
  if (!submission || submission.status !== "DRAFT") return null;

  const comments: Record<string, string> = {};
  let signature = "";
  const findings: Record<string, InspectionFindingDraft[]> = {};
  let inspectionImageKeys: string[] = [];

  if (submission.metadata) {
    try {
      const meta = JSON.parse(submission.metadata) as Record<string, unknown>;
      if (meta.fieldComments && typeof meta.fieldComments === "object") {
        for (const [fieldId, value] of Object.entries(meta.fieldComments as Record<string, unknown>)) {
          if (typeof value === "string" && value.trim()) comments[fieldId] = value;
        }
      }
      if (typeof meta.signatureData === "string") signature = meta.signatureData;
      if (Array.isArray(meta.inspectionFindings)) {
        for (const item of meta.inspectionFindings) {
          if (!item || typeof item !== "object") continue;
          const fieldId =
            typeof (item as { fieldId?: unknown }).fieldId === "string"
              ? (item as { fieldId: string }).fieldId
              : "";
          if (!fieldId) continue;
          const label =
            typeof (item as { fieldLabel?: unknown }).fieldLabel === "string"
              ? (item as { fieldLabel: string }).fieldLabel
              : "";
          const draft = normalizeInspectionFinding(item, label);
          if (!draft) continue;
          findings[fieldId] = [...(findings[fieldId] ?? []), draft];
        }
      }
      if (Array.isArray(meta.inspectionImageKeys)) {
        inspectionImageKeys = meta.inspectionImageKeys.filter(isInspectionImageKey);
      }
    } catch {
      // Ugyldig metadata ignoreres. Feltverdiene brukes fortsatt.
    }
  }

  const values: Record<string, string> = {};
  const fileKeys: Record<string, string[]> = {};
  for (const field of submission.fieldValues) {
    if (field.value) values[field.fieldId] = field.value;
    const keys = parseFormFileKeys(field.fileKey);
    if (keys.length > 0) {
      fileKeys[field.fieldId] = [...(fileKeys[field.fieldId] ?? []), ...keys];
    }
  }

  return {
    submissionId: submission.id,
    values,
    comments,
    signature,
    findings,
    fileKeys,
    inspectionImageKeys,
  };
}
