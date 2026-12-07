"use client";

import { useState } from "react";
import { FileSpreadsheet, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useRefreshAfterSave } from "@/hooks/use-refresh-after-save";
import {
  importCompetenceFromFile,
  previewCompetenceImport,
  type CompetenceImportPreview,
} from "@/server/actions/competence-import.actions";

type ReadyPreview = Extract<CompetenceImportPreview, { success: true }>;

export function CompetenceImportDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { toast } = useToast();
  const refreshAfterSave = useRefreshAfterSave();
  const [file, setFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [preview, setPreview] = useState<ReadyPreview | null>(null);
  const [reading, setReading] = useState(false);
  const [importing, setImporting] = useState(false);

  const reset = () => {
    setFile(null);
    setPreview(null);
    setFileInputKey((value) => value + 1);
  };

  const readFile = async () => {
    if (!file) return;
    setReading(true);
    setPreview(null);
    const formData = new FormData();
    formData.append("file", file);
    const result = await previewCompetenceImport(formData);
    setReading(false);
    if (!result.success) {
      toast({
        variant: "destructive",
        title: "Filen ble ikke lest",
        description: "error" in result ? result.error : "Filen ble ikke lest",
      });
      return;
    }
    setPreview(result);
  };

  const runImport = async () => {
    if (!file) return;
    setImporting(true);
    const formData = new FormData();
    formData.append("file", file);
    const result = await importCompetenceFromFile(formData);
    setImporting(false);
    if (!result.success) {
      toast({
        variant: "destructive",
        title: "Importen feilet",
        description: "error" in result ? result.error : "Importen feilet",
      });
      return;
    }
    toast({
      title: "Kvalifikasjoner importert",
      description: `${result.createdQualifications} lagt inn. ${result.createdPeople} nye personer uten invitasjon.`,
    });
    onOpenChange(false);
    reset();
    await refreshAfterSave();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) reset();
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Importer kvalifikasjoner</DialogTitle>
          <DialogDescription>
            Excel der navnene står på første rad og kvalifikasjonene under, eller en liste med kolonnene Navn og Kvalifikasjon. Personer som ikke finnes fra før legges inn uten invitasjon. Samme navn kobles når de inviteres senere.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <label className="flex items-center gap-2 rounded-md border bg-muted/30 px-3 py-2">
            <FileSpreadsheet className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              key={fileInputKey}
              type="file"
              accept=".xlsx"
              className="min-w-0 text-sm file:mr-2 file:rounded file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-primary-foreground"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setPreview(null);
              }}
            />
          </label>
          <p className="text-xs text-muted-foreground">
            Dato og sertifikat finnes ikke i en slik liste. Posten får status «Ikke dokumentert» til dato og vedlegg legges inn. Koder som T1-T2-T4 deles til egne poster.
          </p>

          <Button type="button" variant="outline" onClick={readFile} disabled={!file || reading || importing}>
            {reading ? "Leser..." : "Les filen"}
          </Button>

          {preview ? (
            <div className="space-y-3">
              <p className="text-sm">
                {preview.people.length} personer,{" "}
                {preview.people.reduce((sum, person) => sum + person.qualifications.length, 0)} kvalifikasjoner.
              </p>
              <ul className="max-h-64 space-y-2 overflow-y-auto rounded-md border p-3 text-sm">
                {preview.people.map((person) => (
                  <li key={person.name}>
                    <span className="font-medium">{person.name}</span>
                    <span className="text-muted-foreground">
                      {" "}
                      · {person.qualifications.length} · {person.status === "new" ? "opprettes uten invitasjon" : "finnes i bedriften"}
                    </span>
                  </li>
                ))}
              </ul>
              {preview.errors.length > 0 ? (
                <ul className="space-y-1 text-xs text-amber-700">
                  {preview.errors.map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
              ) : null}
              <Button type="button" onClick={runImport} disabled={importing}>
                <Upload className="mr-2 h-4 w-4" />
                {importing ? "Importerer..." : "Importer"}
              </Button>
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
