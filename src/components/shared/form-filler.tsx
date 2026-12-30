"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { VoiceTextarea } from "@/components/ai/voice-textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { SignaturePad } from "@/components/shared/signature-pad";
import { ArrowLeft, Send, Save, ShieldCheck, Camera, Paperclip, Plus, X, ImageIcon, MessageSquarePlus, MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import {
  createEmptyInspectionFinding,
  type InspectionFindingDraft,
} from "@/lib/inspection-findings";
import { ImageGallery } from "@/components/shared/image-gallery";
import { isFormDeviationAnswer } from "@/lib/form-deviation-answer";
import {
  findingMustBeReportedAsIncident,
  shouldReportInspectionFindingAsIncident,
} from "@/lib/inspection-finding-follow-up";
import { compressIncidentImage } from "@/lib/compress-incident-image";
import { FORM_FILE_MAX_COUNT, isFormImageKey } from "@/lib/form-file-keys";
import { inspectionImageSrc } from "@/lib/inspection-image-keys";
import { DrawingViewer } from "@/features/drawings/components/drawing-viewer";

function isImageFile(file: File): boolean {
  return file.type.startsWith("image/");
}

function createObjectUrl(file: File): string {
  return URL.createObjectURL(file);
}

interface FormField {
  id: string;
  type: string;
  label: string;
  placeholder?: string;
  helpText?: string;
  illustrationUrl?: string;
  isRequired: boolean;
  options?: string[];
}

interface FormFillerProps {
  form: {
    id: string;
    title: string;
    description?: string;
    requiresSignature: boolean;
    requiresApproval: boolean;
    fields: FormField[];
    isAnonymous?: boolean;
  };
  userId: string;
  tenantId: string;
  returnUrl?: string;
  inspectionId?: string;
  roundId?: string;
  projects?: Array<{
    id: string;
    name: string;
    code: string | null;
  }>;
  initialProjectId?: string;
  /** Satt når bruker kommer fra «Vis alle maler» – må sendes til API ved innsending */
  industryScopeBypass?: boolean;
  /** Sjekkliste- og inspeksjonsskjema kan melde avvik (IK-HMS § 5). */
  canReportIncident?: boolean;
  initialValues?: Record<string, string>;
  initialComments?: Record<string, string>;
  initialSignature?: string;
  initialFindings?: Record<string, InspectionFindingDraft[]>;
  initialFileKeys?: Record<string, string[]>;
  initialInspectionImageKeys?: string[];
  drawings?: Array<{
    id: string;
    drawingNumber: string;
    title: string;
    revisionId: string | null;
    revision: string;
    previewUrls: string[];
  }>;
  initialDrawingId?: string;
  previousOpenFindings?: Array<{
    id: string;
    title: string;
    description: string;
    location: string | null;
    inspectionId: string;
    inspectionTitle: string;
  }>;
}

type InlineInspectionFindingDraft = InspectionFindingDraft;

function getMultiCheckboxSelected(stored: string | undefined): string[] {
  if (!stored) return [];
  try {
    return JSON.parse(stored);
  } catch {
    return [];
  }
}

function toggleMultiCheckbox(stored: string | undefined, option: string): string {
  const current = getMultiCheckboxSelected(stored);
  const exists = current.includes(option);
  return JSON.stringify(exists ? current.filter((v) => v !== option) : [...current, option]);
}

function isNotOkAnswer(value: string | undefined): boolean {
  return isFormDeviationAnswer(value);
}

function clampSeverity(value: number): number {
  return Math.max(1, Math.min(5, value));
}

export function FormFiller({
  form,
  userId,
  tenantId,
  returnUrl = "/dashboard",
  inspectionId,
  roundId,
  projects = [],
  initialProjectId,
  industryScopeBypass = false,
  canReportIncident = false,
  initialValues,
  initialComments,
  initialSignature,
  initialFindings,
  initialFileKeys,
  initialInspectionImageKeys,
  drawings = [],
  initialDrawingId = "",
  previousOpenFindings = [],
}: FormFillerProps) {
  const isAnonymous = form.isAnonymous ?? false;
  const router = useRouter();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formValues, setFormValues] = useState<Record<string, string>>(() => {
    const initial = { ...initialValues };
    if (!initialProjectId) return initial;

    const projectField = form.fields.find((field) => field.type === "PROJECT");
    if (projectField && !initial[projectField.id]) {
      initial[projectField.id] = initialProjectId;
    }
    return initial;
  });
  const [signature, setSignature] = useState<string>(initialSignature ?? "");
  const [files, setFiles] = useState<Record<string, File[]>>({});
  const [savedFileKeys, setSavedFileKeys] = useState<Record<string, string[]>>(initialFileKeys ?? {});
  const [imagePreviews, setImagePreviews] = useState<Record<string, string[]>>({});
  const [addingFilesFieldId, setAddingFilesFieldId] = useState<string | null>(null);
  const [fieldComments, setFieldComments] = useState<Record<string, string>>(initialComments ?? {});
  const [deviationNotes, setDeviationNotes] = useState<Record<string, string>>({});
  const [reportDeviation, setReportDeviation] = useState<Record<string, boolean>>({});
  const [expandedComments, setExpandedComments] = useState<Set<string>>(
    () => new Set(Object.keys(initialComments ?? {}).filter((key) => initialComments?.[key])),
  );
  const cameraInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const findingImageInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [inlineInspectionFindings, setInlineInspectionFindings] = useState<
    Record<string, InlineInspectionFindingDraft[]>
  >(initialFindings ?? {});
  const [uploadingFindingKey, setUploadingFindingKey] = useState<string | null>(null);
  const [inspectionImageKeys, setInspectionImageKeys] = useState<string[]>(initialInspectionImageKeys ?? []);
  const [uploadingInspectionImages, setUploadingInspectionImages] = useState(false);
  const [drawingId, setDrawingId] = useState(initialDrawingId || drawings[0]?.id || "");
  const [drawingPage, setDrawingPage] = useState(1);
  const [pinTarget, setPinTarget] = useState<string | null>(null);
  const selectedDrawing = drawings.find((drawing) => drawing.id === drawingId) ?? null;
  const hasFileField = form.fields.some((field) => field.type === "FILE");
  const showInspectionPhotos = Boolean(inspectionId) && !hasFileField;

  // Merknader er alltid tilgjengelig i vernerunde-kontekst (inspectionId satt)
  const showComments = !!inspectionId;

  function handleCommentChange(fieldId: string, value: string) {
    setFieldComments((prev) => ({ ...prev, [fieldId]: value }));
  }

  function toggleComment(fieldId: string) {
    setExpandedComments((prev) => {
      const next = new Set(prev);
      if (next.has(fieldId)) {
        next.delete(fieldId);
      } else {
        next.add(fieldId);
      }
      return next;
    });
  }

  function handleFieldChange(fieldId: string, value: string) {
    setFormValues((prev) => ({ ...prev, [fieldId]: value }));
  }

  function findingUploadKey(fieldId: string, findingIndex: number): string {
    return `${fieldId}__${findingIndex}`;
  }

  function getInlineFindingDrafts(fieldId: string, fieldLabel: string): InlineInspectionFindingDraft[] {
    const current = inlineInspectionFindings[fieldId];
    if (current && current.length > 0) return current;
    return [createEmptyInspectionFinding(fieldLabel)];
  }

  function setFieldFindings(
    fieldId: string,
    fieldLabel: string,
    updater: (drafts: InlineInspectionFindingDraft[]) => InlineInspectionFindingDraft[],
  ) {
    setInlineInspectionFindings((prev) => {
      const current = prev[fieldId] && prev[fieldId].length > 0
        ? prev[fieldId]
        : [createEmptyInspectionFinding(fieldLabel)];
      return { ...prev, [fieldId]: updater(current) };
    });
  }

  function updateInlineFindingDraft(
    fieldId: string,
    fieldLabel: string,
    findingIndex: number,
    patch: Partial<InlineInspectionFindingDraft>
  ) {
    setFieldFindings(fieldId, fieldLabel, (drafts) =>
      drafts.map((draft, index) => (index === findingIndex ? { ...draft, ...patch } : draft)),
    );
  }

  function addInlineFindingDraft(fieldId: string, fieldLabel: string) {
    setFieldFindings(fieldId, fieldLabel, (drafts) => [
      ...drafts,
      createEmptyInspectionFinding(fieldLabel),
    ]);
  }

  function removeInlineFindingDraft(fieldId: string, fieldLabel: string, findingIndex: number) {
    setFieldFindings(fieldId, fieldLabel, (drafts) => {
      if (drafts.length <= 1) return drafts;
      return drafts.filter((_, index) => index !== findingIndex);
    });
  }

  async function uploadInlineFindingImages(
    fieldId: string,
    fieldLabel: string,
    findingIndex: number,
    filesToUpload: File[]
  ) {
    if (!inspectionId || filesToUpload.length === 0) {
      return;
    }
    const uploadKey = findingUploadKey(fieldId, findingIndex);
    setUploadingFindingKey(uploadKey);
    try {
      const uploadedKeys: string[] = [];
      for (const file of filesToUpload) {
        const uploadFormData = new FormData();
        uploadFormData.append("file", file);
        uploadFormData.append("inspectionId", inspectionId);

        const response = await fetch("/api/inspections/upload", {
          method: "POST",
          body: uploadFormData,
        });
        const result = (await response.json()) as {
          data?: { key?: string };
          message?: string;
        };
        if (!response.ok || !result.data?.key) {
          throw new Error(result.message || "Kunne ikke laste opp bilde");
        }
        uploadedKeys.push(result.data.key);
      }

      setFieldFindings(fieldId, fieldLabel, (drafts) =>
        drafts.map((draft, index) =>
          index === findingIndex
            ? { ...draft, imageKeys: [...draft.imageKeys, ...uploadedKeys] }
            : draft,
        ),
      );
    } catch {
      toast({
        variant: "destructive",
        title: "Feil ved bildeopplasting",
        description: "Kunne ikke laste opp bilde for funnet.",
      });
    } finally {
      setUploadingFindingKey(null);
    }
  }

  async function removeInlineFindingImage(
    fieldId: string,
    fieldLabel: string,
    findingIndex: number,
    imageKey: string,
  ) {
    try {
      await fetch("/api/inspections/upload", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: imageKey }),
      });

      setFieldFindings(fieldId, fieldLabel, (drafts) =>
        drafts.map((draft, index) =>
          index === findingIndex
            ? { ...draft, imageKeys: draft.imageKeys.filter((key) => key !== imageKey) }
            : draft,
        ),
      );
    } catch {
      toast({
        variant: "destructive",
        title: "Feil",
        description: "Kunne ikke fjerne bilde.",
      });
    }
  }

  function revokePreviewUrls(urls: string[] | undefined) {
    for (const url of urls ?? []) {
      URL.revokeObjectURL(url);
    }
  }

  async function addFieldFiles(
    fieldId: string,
    fileList: FileList | null,
    input: HTMLInputElement | null,
  ) {
    const selected = Array.from(fileList ?? []);
    if (input) input.value = "";
    if (selected.length === 0) return;

    const currentCount = (savedFileKeys[fieldId]?.length ?? 0) + (files[fieldId]?.length ?? 0);
    if (currentCount + selected.length > FORM_FILE_MAX_COUNT) {
      toast({
        variant: "destructive",
        title: "For mange filer",
        description: `Maks ${FORM_FILE_MAX_COUNT} filer per felt.`,
      });
      return;
    }

    setAddingFilesFieldId(fieldId);
    try {
      const prepared: File[] = [];
      for (const file of selected) {
        prepared.push(isImageFile(file) ? await compressIncidentImage(file) : file);
      }

      setFiles((prev) => ({
        ...prev,
        [fieldId]: [...(prev[fieldId] ?? []), ...prepared],
      }));
      setImagePreviews((prev) => ({
        ...prev,
        [fieldId]: [
          ...(prev[fieldId] ?? []),
          ...prepared.map((file) => (isImageFile(file) ? createObjectUrl(file) : "")),
        ],
      }));
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Kunne ikke legge til fil",
        description: error instanceof Error ? error.message : "Prøv bildet på nytt.",
      });
    } finally {
      setAddingFilesFieldId(null);
    }
  }

  function removePendingFieldFile(fieldId: string, index: number) {
    const preview = imagePreviews[fieldId]?.[index];
    if (preview) URL.revokeObjectURL(preview);

    setFiles((prev) => {
      const nextFiles = (prev[fieldId] ?? []).filter((_, fileIndex) => fileIndex !== index);
      if (nextFiles.length === 0) {
        const next = { ...prev };
        delete next[fieldId];
        return next;
      }
      return { ...prev, [fieldId]: nextFiles };
    });
    setImagePreviews((prev) => {
      const nextPreviews = (prev[fieldId] ?? []).filter((_, fileIndex) => fileIndex !== index);
      if (nextPreviews.length === 0) {
        const next = { ...prev };
        delete next[fieldId];
        return next;
      }
      return { ...prev, [fieldId]: nextPreviews };
    });
  }

  function removeSavedFieldFile(fieldId: string, fileKey: string) {
    setSavedFileKeys((prev) => {
      const nextKeys = (prev[fieldId] ?? []).filter((key) => key !== fileKey);
      if (nextKeys.length === 0) {
        const next = { ...prev };
        delete next[fieldId];
        return next;
      }
      return { ...prev, [fieldId]: nextKeys };
    });
  }

  async function uploadInspectionImages(filesToUpload: File[]) {
    if (!inspectionId || filesToUpload.length === 0) return;
    if (inspectionImageKeys.length + filesToUpload.length > FORM_FILE_MAX_COUNT) {
      toast({
        variant: "destructive",
        title: "For mange bilder",
        description: `Maks ${FORM_FILE_MAX_COUNT} bilder fra vernerunden.`,
      });
      return;
    }

    setUploadingInspectionImages(true);
    try {
      const uploadedKeys: string[] = [];
      for (const file of filesToUpload) {
        const compressed = await compressIncidentImage(file);
        const uploadFormData = new FormData();
        uploadFormData.append("file", compressed);
        uploadFormData.append("inspectionId", inspectionId);
        const response = await fetch("/api/inspections/upload", {
          method: "POST",
          body: uploadFormData,
        });
        const result = (await response.json()) as {
          data?: { key?: string };
          message?: string;
        };
        if (!response.ok || !result.data?.key) {
          throw new Error(result.message || "Kunne ikke laste opp bilde");
        }
        uploadedKeys.push(result.data.key);
      }
      setInspectionImageKeys((current) => [...current, ...uploadedKeys]);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Feil ved bildeopplasting",
        description: error instanceof Error ? error.message : "Kunne ikke laste opp bilde.",
      });
    } finally {
      setUploadingInspectionImages(false);
    }
  }

  async function removeInspectionImage(imageKey: string) {
    try {
      await fetch("/api/inspections/upload", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: imageKey }),
      });
      setInspectionImageKeys((current) => current.filter((key) => key !== imageKey));
    } catch {
      toast({
        variant: "destructive",
        title: "Feil",
        description: "Kunne ikke fjerne bilde.",
      });
    }
  }

  function clearFieldFiles(fieldId: string) {
    revokePreviewUrls(imagePreviews[fieldId]);
    setFiles((prev) => {
      const next = { ...prev };
      delete next[fieldId];
      return next;
    });
    setImagePreviews((prev) => {
      const next = { ...prev };
      delete next[fieldId];
      return next;
    });
    setSavedFileKeys((prev) => {
      const next = { ...prev };
      delete next[fieldId];
      return next;
    });
  }

  function handleSignature(dataUrl: string) {
    setSignature(dataUrl);
    toast({
      title: "✅ Signatur lagret",
      description: "Din signatur er registrert",
    });
  }

  async function handleSaveDraft() {
    await submitForm("DRAFT");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submitForm("SUBMITTED");
  }

  async function submitForm(status: "DRAFT" | "SUBMITTED") {
    // Validering
    if (status === "SUBMITTED") {
      const requiredFields = form.fields.filter(
        (f) => f.isRequired && f.type !== "IMAGE" && f.type !== "SECTION_HEADER",
      );
      for (const field of requiredFields) {
        const isMultiCheckbox = field.type === "CHECKBOX" && field.options && field.options.length > 0;
        const isFileField = field.type === "FILE";
        const isEmpty = isFileField
          ? (savedFileKeys[field.id]?.length ?? 0) + (files[field.id]?.length ?? 0) === 0
          : isMultiCheckbox
            ? getMultiCheckboxSelected(formValues[field.id]).length === 0
            : !formValues[field.id];
        if (isEmpty) {
          toast({
            title: "❌ Manglende felt",
            description: `"${field.label}" er påkrevd`,
            variant: "destructive",
          });
          return;
        }
      }

      if (form.requiresSignature && !signature) {
        toast({
          title: "❌ Manglende signatur",
          description: "Du må signere skjemaet før innsending",
          variant: "destructive",
        });
        return;
      }

      if (canReportIncident && !inspectionId) {
        for (const field of form.fields) {
          if (!isNotOkAnswer(formValues[field.id])) continue;
          const shouldReport = reportDeviation[field.id] ?? true;
          if (!shouldReport) continue;
          if (!(deviationNotes[field.id] || "").trim()) {
            toast({
              title: "❌ Mangler beskrivelse",
              description: `Beskriv avviket på «${field.label}», eller fjern avkrysningen for å melde det.`,
              variant: "destructive",
            });
            return;
          }
        }
      }

      if (inspectionId) {
        for (const field of form.fields) {
          const answer = formValues[field.id];
          if (!isNotOkAnswer(answer)) {
            continue;
          }

          const drafts = getInlineFindingDrafts(field.id, field.label);
          const commentFallback = (fieldComments[field.id] || "").trim();
          const hasDescription = drafts.some(
            (draft) => draft.description.trim().length > 0 || commentFallback.length > 0,
          );
          if (!hasDescription) {
            toast({
              title: "❌ Mangler funnbeskrivelse",
              description: `Du har valgt "Ikke OK" på "${field.label}", men mangler beskrivelse av minst ett funn.`,
              variant: "destructive",
            });
            return;
          }
        }
      }
    }

    setIsSubmitting(true);

    try {
      // Lag FormData for fil-opplasting
      const formData = new FormData();
      formData.append("formId", form.id);
      formData.append("tenantId", tenantId);
      if (industryScopeBypass) {
        formData.append("industryScopeBypass", "1");
      }
      if (!isAnonymous) {
        formData.append("userId", userId);
      }
      formData.append("status", status);
      if (inspectionId) {
        formData.append("inspectionId", inspectionId);
      }
      if (roundId) {
        formData.append("roundId", roundId);
      }
      formData.append("values", JSON.stringify(formValues));
      // Send merknader for alle felt som har tekst
      const nonEmptyComments = Object.fromEntries(
        Object.entries(fieldComments).filter(([, v]) => v.trim() !== "")
      );
      if (canReportIncident && !inspectionId && status === "SUBMITTED") {
        const incidentReports = form.fields
          .filter((field) => isNotOkAnswer(formValues[field.id]) && (reportDeviation[field.id] ?? true))
          .map((field) => ({
            fieldId: field.id,
            comment: (deviationNotes[field.id] || "").trim(),
          }));
        if (incidentReports.length > 0) {
          formData.append("incidentReports", JSON.stringify(incidentReports));
        }
        for (const field of form.fields) {
          const note = (deviationNotes[field.id] || "").trim();
          if (note) nonEmptyComments[field.id] = note;
        }
      }
      if (Object.keys(nonEmptyComments).length > 0) {
        formData.append("fieldComments", JSON.stringify(nonEmptyComments));
      }
      if (inspectionId) {
        const inspectionFindings = form.fields
          .filter((field) => isNotOkAnswer(formValues[field.id]))
          .flatMap((field) => {
            const drafts = getInlineFindingDrafts(field.id, field.label);
            const commentFallback = (fieldComments[field.id] || "").trim();
            return drafts
              .map((draft, draftIndex) => {
                const description = draft.description.trim()
                  || (draftIndex === 0 ? commentFallback : "");
                const severity = clampSeverity(draft.severity || 3);
                return {
                  fieldId: field.id,
                  fieldLabel: field.label,
                  answer: formValues[field.id] ?? "",
                  title: (draft.title || field.label).trim(),
                  description,
                  severity,
                  location: draft.location.trim(),
                  imageKeys: draft.imageKeys,
                  reportAsIncident: shouldReportInspectionFindingAsIncident({
                    reportAsIncident: draft.reportAsIncident,
                    severity,
                  }),
                  pin: draft.pin ?? null,
                };
              })
              .filter((finding) => finding.description.length > 0);
          });

        if (inspectionFindings.length > 0) {
          formData.append("inspectionFindings", JSON.stringify(inspectionFindings));
        }
        if (selectedDrawing?.revisionId) {
          formData.append("drawingId", selectedDrawing.id);
          formData.append("drawingRevisionId", selectedDrawing.revisionId);
        }
        if (showInspectionPhotos) {
          formData.append("inspectionImageKeys", JSON.stringify(inspectionImageKeys));
        }
      }
      if (signature) {
        formData.append("signature", signature);
      }

      // Legg til filer. Beholdte kladdfiler sendes som nøkler, nye filer som vedlegg.
      for (const field of form.fields) {
        if (field.type !== "FILE") continue;
        formData.append(`retainedFileKeys_${field.id}`, JSON.stringify(savedFileKeys[field.id] ?? []));
        for (const file of files[field.id] ?? []) {
          formData.append(`file_${field.id}`, file);
        }
      }

      const response = await fetch("/api/forms/submit", {
        method: "POST",
        body: formData,
      });

      const result = await response.json().catch(() => null);
      if (!response.ok) {
        const message = result && typeof result.error === "string" ? result.error : "Kunne ikke sende inn skjema";
        throw new Error(message);
      }
      const incidentsCreated =
        result && typeof result.incidentsCreated === "number" ? result.incidentsCreated : 0;

      toast({
        title: status === "DRAFT" ? "💾 Kladd lagret" : "✅ Skjema sendt inn",
        description: status === "DRAFT"
          ? inspectionId
            ? "Åpne samme vernerunde og velg Fortsett kladd"
            : "Du kan fortsette senere"
          : incidentsCreated > 0
            ? incidentsCreated === 1
              ? "Ett avvik er meldt og kan følges opp under Avvik. Øvrige funn følges opp på vernerunden."
              : `${incidentsCreated} avvik er meldt og kan følges opp under Avvik. Øvrige funn følges opp på vernerunden.`
            : form.requiresApproval 
            ? "Venter på godkjenning fra leder"
            : inspectionId
              ? "Skjema sendt inn. Funn uten avvik følges opp på vernerunden til de er utbedret."
              : "Takk for at du fylte ut skjemaet",
      });

      router.push(returnUrl);
      router.refresh();
    } catch (error) {
      toast({
        title: "❌ Feil",
        description: error instanceof Error ? error.message : "Kunne ikke sende inn skjema. Prøv igjen.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href={returnUrl}>
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-3xl font-bold">{form.title}</h1>
          {form.description && (
            <p className="text-muted-foreground mt-1">{form.description}</p>
          )}
        </div>
      </div>

      {previousOpenFindings.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/70">
          <CardHeader>
            <CardTitle>Åpne funn fra tidligere vernerunder</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Disse utbedringene er ikke lukket. Sjekk om de er rettet før du fullfører runden.
            </p>
            {previousOpenFindings.map((finding) => (
              <div key={finding.id} className="rounded-md border bg-background p-3">
                <p className="font-medium">{finding.title}</p>
                <p className="mt-1 text-sm whitespace-pre-wrap">{finding.description}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {finding.inspectionTitle}
                  {finding.location ? ` · ${finding.location}` : ""}
                </p>
                <Link
                  href={
                    returnUrl.startsWith("/ansatt")
                      ? `/ansatt/vernerunder/${finding.inspectionId}`
                      : `/dashboard/inspections/${finding.inspectionId}`
                  }
                  className="mt-2 inline-block text-sm underline"
                >
                  Åpne vernerunden
                </Link>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {isAnonymous && (
        <Card className="border-green-200 bg-green-50 dark:bg-green-950/30 dark:border-green-800">
          <CardContent className="pt-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-green-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-green-800 dark:text-green-200">
                  Anonym kartlegging
                </p>
                <p className="text-sm text-green-700 dark:text-green-300 mt-0.5">
                  Dine svar lagres anonymt. Ingen kan se hvem som har svart. Dette sikrer trygghet og ærlige svar i tråd med arbeidsmiljøloven.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {inspectionId && drawings.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Tegning</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <select
                value={drawingId}
                onChange={(event) => {
                  setDrawingId(event.target.value);
                  setDrawingPage(1);
                }}
                className="flex h-10 w-full rounded-md border border-border bg-transparent px-3 text-sm"
              >
                {drawings.map((drawing) => (
                  <option key={drawing.id} value={drawing.id}>
                    {drawing.drawingNumber} · {drawing.title} (rev. {drawing.revision})
                  </option>
                ))}
              </select>
              <p className="text-sm text-muted-foreground">
                Merk funn på tegningen. Merket følger avviket.
              </p>
            </CardContent>
          </Card>
        )}
        {/* Form fields */}
        {form.fields.map((field) => {
          // SECTION_HEADER vises ikke som et felt, men som en overskrift
          if (field.type === "SECTION_HEADER") {
            return (
              <div key={field.id} className="mt-8 mb-4">
                <h2 className="text-2xl font-bold text-primary border-b-2 border-primary pb-2">
                  {field.label}
                </h2>
                {field.helpText && (
                  <p className="text-muted-foreground mt-2">{field.helpText}</p>
                )}
                {field.illustrationUrl ? (
                  <img
                    src={field.illustrationUrl}
                    alt={field.label}
                    className="mt-3 w-full max-w-xl rounded-md border bg-white"
                  />
                ) : null}
              </div>
            );
          }

          if (field.type === "IMAGE") {
            return (
              <Card key={field.id}>
                <CardContent className="pt-6 space-y-3">
                  <Label className="text-base">{field.label}</Label>
                  {field.helpText && (
                    <p className="text-sm text-muted-foreground">{field.helpText}</p>
                  )}
                  {field.illustrationUrl ? (
                    <img
                      src={field.illustrationUrl}
                      alt={field.label}
                      className="w-full max-w-xl rounded-md border bg-white"
                    />
                  ) : (
                    <p className="text-sm text-muted-foreground">Ingen visningsbilde er lagt inn.</p>
                  )}
                </CardContent>
              </Card>
            );
          }

          return (
          <Card key={field.id}>
            <CardContent className="pt-6">
              <div className="space-y-3">
                <Label className="text-base">
                  {field.label}
                  {field.isRequired && <span className="text-destructive ml-1">*</span>}
                </Label>
                {field.helpText && (
                  <p className="text-sm text-muted-foreground">{field.helpText}</p>
                )}
                {field.illustrationUrl ? (
                  <img
                    src={field.illustrationUrl}
                    alt={field.label}
                    className="w-full max-w-xl rounded-md border bg-white"
                  />
                ) : null}

                {/* LIKERT_SCALE */}
                {field.type === "LIKERT_SCALE" && (
                  <div className="space-y-3">
                    <RadioGroup
                      value={formValues[field.id] || ""}
                      onValueChange={(value) => handleFieldChange(field.id, value)}
                      required={field.isRequired}
                      className="flex justify-between items-center gap-2"
                    >
                      {[1, 2, 3, 4, 5].map((value) => (
                        <div key={value} className="flex flex-col items-center flex-1">
                          <RadioGroupItem 
                            value={value.toString()} 
                            id={`${field.id}-${value}`} 
                            className="mb-2"
                          />
                          <Label 
                            htmlFor={`${field.id}-${value}`} 
                            className="cursor-pointer text-center font-semibold text-lg"
                          >
                            {value}
                          </Label>
                        </div>
                      ))}
                    </RadioGroup>
                    <div className="flex justify-between text-xs text-muted-foreground px-2">
                      <span>Svært uenig</span>
                      <span>Nøytral</span>
                      <span>Svært enig</span>
                    </div>
                  </div>
                )}

                {/* TEXT */}
                {field.type === "TEXT" && (
                  <Input
                    value={formValues[field.id] || ""}
                    onChange={(e) => handleFieldChange(field.id, e.target.value)}
                    placeholder={field.placeholder}
                    required={field.isRequired}
                  />
                )}

                {/* TEXTAREA */}
                {field.type === "TEXTAREA" && (
                  <VoiceTextarea
                    value={formValues[field.id] || ""}
                    onChange={(e) => handleFieldChange(field.id, e.target.value)}
                    placeholder={field.placeholder}
                    required={field.isRequired}
                    rows={4}
                  />
                )}

                {/* NUMBER */}
                {field.type === "NUMBER" && (
                  <Input
                    type="number"
                    value={formValues[field.id] || ""}
                    onChange={(e) => handleFieldChange(field.id, e.target.value)}
                    placeholder={field.placeholder}
                    required={field.isRequired}
                  />
                )}

                {/* DATE */}
                {field.type === "DATE" && (
                  <Input
                    type="date"
                    value={formValues[field.id] || ""}
                    onChange={(e) => handleFieldChange(field.id, e.target.value)}
                    required={field.isRequired}
                  />
                )}

                {/* DATETIME */}
                {field.type === "DATETIME" && (
                  <Input
                    type="datetime-local"
                    value={formValues[field.id] || ""}
                    onChange={(e) => handleFieldChange(field.id, e.target.value)}
                    required={field.isRequired}
                  />
                )}

                {/* PROJECT */}
                {field.type === "PROJECT" && (
                  <Select
                    value={formValues[field.id] || "NONE"}
                    onValueChange={(value) => handleFieldChange(field.id, value === "NONE" ? "" : value)}
                    required={field.isRequired}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Velg prosjekt..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">Velg prosjekt...</SelectItem>
                      {projects.map((project) => (
                        <SelectItem key={project.id} value={project.id}>
                          {project.name}
                          {project.code ? ` (${project.code})` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                {/* CHECKBOX – enkelt (ingen options) */}
                {field.type === "CHECKBOX" && (!field.options || field.options.length === 0) && (
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id={field.id}
                      checked={formValues[field.id] === "true"}
                      onCheckedChange={(checked) =>
                        handleFieldChange(field.id, checked ? "true" : "false")
                      }
                      required={field.isRequired}
                    />
                    <Label htmlFor={field.id} className="cursor-pointer">
                      Ja
                    </Label>
                  </div>
                )}

                {/* CHECKBOX – flervalg (med options) */}
                {field.type === "CHECKBOX" && field.options && field.options.length > 0 && (
                  <div className="space-y-2">
                    {field.options.map((option) => {
                      const selected = getMultiCheckboxSelected(formValues[field.id]);
                      const isChecked = selected.includes(option);
                      return (
                        <div key={option} className="flex items-center space-x-2">
                          <Checkbox
                            id={`${field.id}-${option}`}
                            checked={isChecked}
                            onCheckedChange={() =>
                              handleFieldChange(field.id, toggleMultiCheckbox(formValues[field.id], option))
                            }
                          />
                          <Label htmlFor={`${field.id}-${option}`} className="cursor-pointer font-normal">
                            {option}
                          </Label>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* RADIO */}
                {field.type === "RADIO" && field.options && (
                  <RadioGroup
                    value={formValues[field.id] || ""}
                    onValueChange={(value) => handleFieldChange(field.id, value)}
                    required={field.isRequired}
                  >
                    {field.options.map((option) => (
                      <div key={option} className="flex items-center space-x-2">
                        <RadioGroupItem value={option} id={`${field.id}-${option}`} />
                        <Label htmlFor={`${field.id}-${option}`} className="cursor-pointer">
                          {option}
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                )}

                {/* SELECT */}
                {field.type === "SELECT" && field.options && (
                  <Select
                    value={formValues[field.id] || "NONE"}
                    onValueChange={(value) => handleFieldChange(field.id, value === "NONE" ? "" : value)}
                    required={field.isRequired}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Velg..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">Velg...</SelectItem>
                      {field.options.map((option) => (
                        <SelectItem key={option} value={option}>
                          {option}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                {/* FILE / BILDE */}
                {field.type === "FILE" && (
                  <div className="space-y-3">
                    {/* Skjult vanlig fil-input */}
                    <input
                      ref={(el) => { cameraInputRefs.current[`file-${field.id}`] = el; }}
                      id={`file-${field.id}`}
                      type="file"
                      accept="image/*,application/pdf,.doc,.docx,.xlsx,.xls,.csv,.txt"
                      multiple
                      className="hidden"
                      onChange={(e) => void addFieldFiles(field.id, e.target.files, e.target)}
                    />
                    {/* Skjult kamera-input (åpner bakvendt kamera) */}
                    <input
                      ref={(el) => { cameraInputRefs.current[`camera-${field.id}`] = el; }}
                      id={`camera-${field.id}`}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => void addFieldFiles(field.id, e.target.files, e.target)}
                    />

                    {(savedFileKeys[field.id]?.length ?? 0) + (files[field.id]?.length ?? 0) > 0 ? (
                      <div className="space-y-2">
                        {(savedFileKeys[field.id] ?? []).map((fileKey) => (
                          <div key={fileKey} className="relative rounded-lg border bg-muted/30 overflow-hidden">
                            {isFormImageKey(fileKey) ? (
                              <img
                                src={`/api/files/${fileKey}`}
                                alt="Lagret bilde"
                                className="w-full max-h-64 object-contain bg-black/5"
                              />
                            ) : (
                              <div className="flex items-center gap-3 p-3">
                                <Paperclip className="h-5 w-5 text-muted-foreground shrink-0" />
                                <span className="text-sm truncate">{fileKey.split("/").pop()}</span>
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => removeSavedFieldFile(field.id, fileKey)}
                              className="absolute top-2 right-2 bg-destructive text-destructive-foreground rounded-full p-1 shadow"
                              aria-label="Fjern fil"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                        {(files[field.id] ?? []).map((file, fileIndex) => (
                          <div key={`${file.name}-${fileIndex}`} className="relative rounded-lg border bg-muted/30 overflow-hidden">
                            {imagePreviews[field.id]?.[fileIndex] ? (
                              <img
                                src={imagePreviews[field.id][fileIndex]}
                                alt="Forhåndsvisning"
                                className="w-full max-h-64 object-contain bg-black/5"
                              />
                            ) : (
                              <div className="flex items-center gap-3 p-3">
                                <Paperclip className="h-5 w-5 text-muted-foreground shrink-0" />
                                <span className="text-sm truncate">{file.name}</span>
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => removePendingFieldFile(field.id, fileIndex)}
                              className="absolute top-2 right-2 bg-destructive text-destructive-foreground rounded-full p-1 shadow"
                              aria-label="Fjern fil"
                            >
                              <X className="h-3 w-3" />
                            </button>
                            <p className="text-xs text-muted-foreground px-3 pb-2 pt-1 truncate">
                              {file.name}
                            </p>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() => clearFieldFiles(field.id)}
                          className="text-xs text-muted-foreground hover:text-foreground"
                        >
                          Fjern alle
                        </button>
                      </div>
                    ) : (
                      <div className="rounded-lg border-2 border-dashed border-muted-foreground/30 p-4 text-center text-sm text-muted-foreground">
                        <ImageIcon className="h-8 w-8 mx-auto mb-2 opacity-40" />
                        <p>Ingen fil valgt</p>
                      </div>
                    )}

                    <p className="text-xs text-muted-foreground">
                      Hvert nytt bilde legges til. Filene lagres når du lagrer kladd eller sender inn skjemaet.
                    </p>

                    {/* Knapper */}
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="flex-1 bg-transparent"
                        disabled={addingFilesFieldId === field.id}
                        onClick={() => cameraInputRefs.current[`camera-${field.id}`]?.click()}
                      >
                        <Camera className="h-4 w-4 mr-2" />
                        {addingFilesFieldId === field.id ? "Legger til..." : "Ta bilde"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="flex-1 bg-transparent"
                        disabled={addingFilesFieldId === field.id}
                        onClick={() => cameraInputRefs.current[`file-${field.id}`]?.click()}
                      >
                        <Paperclip className="h-4 w-4 mr-2" />
                        Velg fil
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              {canReportIncident && !inspectionId && isNotOkAnswer(formValues[field.id]) && (
                <div className="mt-3 space-y-3 rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Hva er galt?</Label>
                    <VoiceTextarea
                      value={deviationNotes[field.id] || ""}
                      onChange={(event) =>
                        setDeviationNotes((current) => ({ ...current, [field.id]: event.target.value }))
                      }
                      placeholder="Beskriv avviket slik at mottakeren kan følge det opp"
                      rows={3}
                      className="text-sm resize-none"
                    />
                  </div>
                  <label className="flex items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={reportDeviation[field.id] ?? true}
                      onChange={(event) =>
                        setReportDeviation((current) => ({ ...current, [field.id]: event.target.checked }))
                      }
                    />
                    <span>
                      <span className="font-medium">Meld dette som avvik</span>
                      <span className="mt-0.5 block text-muted-foreground">
                        Oppretter et avvik som kan følges opp, med spor tilbake til dette punktet.
                      </span>
                    </span>
                  </label>
                </div>
              )}

              {inspectionId && isNotOkAnswer(formValues[field.id]) && (
                <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/40 p-3 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-amber-950">
                      Funn for punktet (Ikke OK)
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="bg-transparent"
                      onClick={() => addInlineFindingDraft(field.id, field.label)}
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Legg til flere funn
                    </Button>
                  </div>
                  {getInlineFindingDrafts(field.id, field.label).map((draft, findingIndex) => {
                    const uploadKey = findingUploadKey(field.id, findingIndex);
                    return (
                      <div
                        key={`${field.id}-finding-${findingIndex}`}
                        className="space-y-3 rounded-md border border-amber-200 bg-background p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-medium text-muted-foreground">
                            Funn {findingIndex + 1}
                          </p>
                          {getInlineFindingDrafts(field.id, field.label).length > 1 && (
                            <button
                              type="button"
                              className="text-xs text-muted-foreground hover:text-destructive"
                              onClick={() =>
                                removeInlineFindingDraft(field.id, field.label, findingIndex)
                              }
                            >
                              Fjern
                            </button>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs">Funn-tittel</Label>
                          <Input
                            value={draft.title}
                            onChange={(event) =>
                              updateInlineFindingDraft(field.id, field.label, findingIndex, {
                                title: event.target.value,
                              })
                            }
                            placeholder="Kort tittel, f.eks. Dårlig belysning"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs">
                            Beskrivelse av funn <span className="text-destructive">*</span>
                          </Label>
                          <VoiceTextarea
                            value={draft.description}
                            onChange={(event) =>
                              updateInlineFindingDraft(field.id, field.label, findingIndex, {
                                description: event.target.value,
                              })
                            }
                            placeholder="Beskriv hva som ikke er OK og hva som må utbedres"
                            rows={3}
                            className="text-sm resize-none"
                          />
                        </div>
                        <div className="grid gap-3 md:grid-cols-2">
                          <div className="space-y-1.5">
                            <Label className="text-xs">Alvorlighet (1-5)</Label>
                            <Input
                              type="number"
                              min={1}
                              max={5}
                              value={draft.severity}
                              onChange={(event) => {
                                const nextValue = Number(event.target.value);
                                if (!Number.isFinite(nextValue)) return;
                                const severity = clampSeverity(nextValue);
                                updateInlineFindingDraft(field.id, field.label, findingIndex, {
                                  severity,
                                  reportAsIncident: findingMustBeReportedAsIncident(severity)
                                    ? true
                                    : draft.reportAsIncident,
                                });
                              }}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs">Lokasjon</Label>
                            <Input
                              value={draft.location}
                              onChange={(event) =>
                                updateInlineFindingDraft(field.id, field.label, findingIndex, {
                                  location: event.target.value,
                                })
                              }
                              placeholder="F.eks. Lager 2"
                            />
                          </div>
                        </div>
                        {selectedDrawing && selectedDrawing.previewUrls.length > 0 && (
                          <div className="space-y-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="bg-transparent"
                              onClick={() =>
                                setPinTarget(pinTarget === `${field.id}-${findingIndex}` ? null : `${field.id}-${findingIndex}`)
                              }
                            >
                              {draft.pin ? "Flytt merket på tegningen" : "Merk på tegningen"}
                            </Button>
                            {pinTarget === `${field.id}-${findingIndex}` && (
                              <DrawingViewer
                                previewUrls={selectedDrawing.previewUrls}
                                pageNumber={drawingPage}
                                selectedPin={draft.pin ?? null}
                                interactive
                                onPageChange={setDrawingPage}
                                onPick={(point, pageNumber) =>
                                  updateInlineFindingDraft(field.id, field.label, findingIndex, {
                                    pin: { ...point, pageNumber },
                                  })
                                }
                              />
                            )}
                          </div>
                        )}
                        <div className="space-y-2">
                          <Label className="text-xs">Bilder (valgfritt)</Label>
                          <input
                            ref={(el) => {
                              findingImageInputRefs.current[`${uploadKey}-gallery`] = el;
                            }}
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={(event) => {
                              const selected = Array.from(event.target.files ?? []);
                              event.target.value = "";
                              void uploadInlineFindingImages(
                                field.id,
                                field.label,
                                findingIndex,
                                selected,
                              );
                            }}
                            disabled={uploadingFindingKey === uploadKey}
                          />
                          <input
                            ref={(el) => {
                              findingImageInputRefs.current[`${uploadKey}-camera`] = el;
                            }}
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="hidden"
                            onChange={(event) => {
                              const selected = Array.from(event.target.files ?? []);
                              event.target.value = "";
                              void uploadInlineFindingImages(
                                field.id,
                                field.label,
                                findingIndex,
                                selected,
                              );
                            }}
                            disabled={uploadingFindingKey === uploadKey}
                          />
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="bg-transparent"
                              onClick={() => findingImageInputRefs.current[`${uploadKey}-camera`]?.click()}
                              disabled={uploadingFindingKey === uploadKey}
                            >
                              <Camera className="h-4 w-4 mr-2" />
                              {uploadingFindingKey === uploadKey ? "Laster opp..." : "Ta bilde"}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="bg-transparent"
                              onClick={() => findingImageInputRefs.current[`${uploadKey}-gallery`]?.click()}
                              disabled={uploadingFindingKey === uploadKey}
                            >
                              <ImageIcon className="h-4 w-4 mr-2" />
                              Fra galleriet
                            </Button>
                          </div>
                          {draft.imageKeys.length > 0 && (
                            <ImageGallery
                              images={draft.imageKeys.map((imageKey) => ({
                                key: imageKey,
                                src: `/api/inspections/images/${imageKey}`,
                                alt: "Funnbilde",
                              }))}
                              onRemove={(imageKey) =>
                                removeInlineFindingImage(
                                  field.id,
                                  field.label,
                                  findingIndex,
                                  imageKey,
                                )
                              }
                            />
                          )}
                        </div>
                        <label className="flex items-start gap-2 text-sm">
                          <input
                            type="checkbox"
                            className="mt-1"
                            checked={shouldReportInspectionFindingAsIncident({
                              reportAsIncident: draft.reportAsIncident,
                              severity: draft.severity,
                            })}
                            disabled={findingMustBeReportedAsIncident(draft.severity)}
                            onChange={(event) =>
                              updateInlineFindingDraft(field.id, field.label, findingIndex, {
                                reportAsIncident: event.target.checked,
                              })
                            }
                          />
                          <span>
                            <span className="font-medium">Meld som avvik</span>
                            <span className="mt-0.5 block text-muted-foreground">
                              {findingMustBeReportedAsIncident(draft.severity)
                                ? "Alvorlighet 4–5 meldes alltid som avvik."
                                : "La stå umerket for småting som skal utbedres og følges opp på vernerunden."}
                            </span>
                          </span>
                        </label>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Merknad per punkt – vises i vernerunde-kontekst */}
              {showComments && (
                <div className="mt-3 pt-3 border-t border-dashed border-muted-foreground/20">
                  {expandedComments.has(field.id) || fieldComments[field.id] ? (
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                        <MessageSquare className="h-3 w-3" />
                        Merknad (valgfritt)
                      </Label>
                      <VoiceTextarea
                        value={fieldComments[field.id] || ""}
                        onChange={(e) => handleCommentChange(field.id, e.target.value)}
                        placeholder="Skriv inn merknad, avvik eller observasjon for dette punktet…"
                        rows={2}
                        className="text-sm resize-none"
                        autoFocus={expandedComments.has(field.id) && !fieldComments[field.id]}
                      />
                      {!fieldComments[field.id] && (
                        <button
                          type="button"
                          onClick={() => toggleComment(field.id)}
                          className="text-xs text-muted-foreground hover:text-foreground"
                        >
                          Lukk merknad
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggleComment(field.id)}
                      className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" />
                      Legg til merknad
                    </button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
          );
        })}

        {showInspectionPhotos && (
          <Card>
            <CardHeader>
              <CardTitle>Bilder fra vernerunden</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Bildene lastes opp med en gang. Hvert nytt kamerabilde legges til.
              </p>
              <input
                ref={(el) => {
                  cameraInputRefs.current["inspection-gallery"] = el;
                }}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(event) => {
                  const selected = Array.from(event.target.files ?? []);
                  event.target.value = "";
                  void uploadInspectionImages(selected);
                }}
                disabled={uploadingInspectionImages}
              />
              <input
                ref={(el) => {
                  cameraInputRefs.current["inspection-camera"] = el;
                }}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(event) => {
                  const selected = Array.from(event.target.files ?? []);
                  event.target.value = "";
                  void uploadInspectionImages(selected);
                }}
                disabled={uploadingInspectionImages}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="bg-transparent"
                  disabled={uploadingInspectionImages}
                  onClick={() => cameraInputRefs.current["inspection-camera"]?.click()}
                >
                  <Camera className="h-4 w-4 mr-2" />
                  {uploadingInspectionImages ? "Laster opp..." : "Ta bilde"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="bg-transparent"
                  disabled={uploadingInspectionImages}
                  onClick={() => cameraInputRefs.current["inspection-gallery"]?.click()}
                >
                  <ImageIcon className="h-4 w-4 mr-2" />
                  Fra galleriet
                </Button>
              </div>
              {inspectionImageKeys.length > 0 && (
                <ImageGallery
                  images={inspectionImageKeys.map((imageKey) => ({
                    key: imageKey,
                    src: inspectionImageSrc(imageKey),
                    alt: "Bilde fra vernerunden",
                  }))}
                  onRemove={(imageKey) => void removeInspectionImage(imageKey)}
                />
              )}
            </CardContent>
          </Card>
        )}

        {/* Signature */}
        {form.requiresSignature && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>
                  Digital signatur
                  <span className="text-destructive ml-1">*</span>
                </span>
                {signature && (
                  <Badge variant="default" className="bg-green-600">
                    ✅ Signatur bekreftet
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <SignaturePad onSave={handleSignature} initialValue={signature} />
              {signature && (
                <p className="text-sm text-green-600 mt-3 font-medium">
                  ✓ Din signatur er lagret og vil bli inkludert i skjemaet
                </p>
              )}
            </CardContent>
          </Card>
        )}

        {/* Actions */}
        <div className="flex items-center gap-3 sticky bottom-4">
          <Button
            type="button"
            variant="outline"
            onClick={handleSaveDraft}
            disabled={isSubmitting}
            size="lg"
            className="flex-1"
          >
            <Save className="h-4 w-4 mr-2" />
            Lagre kladd
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            size="lg"
            className="flex-1"
          >
            {isSubmitting ? (
              "Sender inn..."
            ) : (
              <>
                <Send className="h-4 w-4 mr-2" />
                Send inn
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}

