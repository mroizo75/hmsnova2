"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";
import {
  PROJECT_REFERENCE_MAX_LENGTH,
  incidentProjectLabel,
  isSelectableIncidentProject,
} from "@/lib/incident-project-reference";

const NO_PROJECT_VALUE = "__none_project__";

interface RegistrationProject {
  id: string;
  name: string;
  code: string | null;
  orderNumber: string | null;
  status: string;
}

interface IncidentRegistrationFormProps {
  incidentId: string;
  title: string;
  description: string;
  occurredAt: string | Date;
  location: string | null;
  projectId: string | null;
  projectReference: string | null;
  projects: RegistrationProject[];
}

function toDateTimeLocal(value: string | Date): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function IncidentRegistrationForm({
  incidentId,
  title,
  description,
  occurredAt,
  location,
  projectId,
  projectReference,
  projects,
}: IncidentRegistrationFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const [titleValue, setTitleValue] = useState(title);
  const [descriptionValue, setDescriptionValue] = useState(description);
  const [occurredAtValue, setOccurredAtValue] = useState(toDateTimeLocal(occurredAt));
  const [locationValue, setLocationValue] = useState(location ?? "");
  const [projectValue, setProjectValue] = useState(projectId ?? NO_PROJECT_VALUE);
  const [referenceValue, setReferenceValue] = useState(projectReference ?? "");

  const selectableProjects = projects.filter((project) =>
    isSelectableIncidentProject(project.status, project.id, projectId)
  );

  async function handleSave() {
    setIsSaving(true);
    try {
      const response = await fetch(`/api/incidents/${incidentId}/update`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: titleValue.trim(),
          description: descriptionValue.trim(),
          occurredAt: occurredAtValue ? new Date(occurredAtValue).toISOString() : "",
          location: locationValue.trim() || null,
          projectId: projectValue === NO_PROJECT_VALUE ? null : projectValue,
          projectReference: referenceValue.trim() || null,
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || "Kunne ikke lagre registreringen");
      }
      toast({
        title: "Registreringen er oppdatert",
        description: "Prosjekt og hendelsesopplysninger er lagret.",
      });
      await queryClient.invalidateQueries({ queryKey: ["incidents", incidentId] });
      router.refresh();
    } catch (error) {
      toast({
        title: "Kunne ikke lagre",
        description: error instanceof Error ? error.message : "Prøv igjen.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Rett feil i registreringen så lenge avviket er åpent. AML § 3-1 krever at
        arbeidssted og prosjekt stemmer med der hendelsen skjedde.
      </p>
      <div>
        <Label htmlFor="registration-title" className="mb-2 block">Tittel</Label>
        <Input
          id="registration-title"
          value={titleValue}
          onChange={(event) => setTitleValue(event.target.value)}
          maxLength={200}
        />
      </div>
      <div>
        <Label htmlFor="registration-description" className="mb-2 block">Hva skjedde</Label>
        <Textarea
          id="registration-description"
          value={descriptionValue}
          onChange={(event) => setDescriptionValue(event.target.value)}
          rows={6}
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <Label htmlFor="registration-occurred" className="mb-2 block">Tidspunkt</Label>
          <Input
            id="registration-occurred"
            type="datetime-local"
            value={occurredAtValue}
            onChange={(event) => setOccurredAtValue(event.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="registration-location" className="mb-2 block">Sted</Label>
          <Input
            id="registration-location"
            value={locationValue}
            onChange={(event) => setLocationValue(event.target.value)}
            maxLength={200}
          />
        </div>
      </div>
      <div>
        <Label className="mb-2 block">Prosjekt</Label>
        <Select value={projectValue} onValueChange={setProjectValue}>
          <SelectTrigger>
            <SelectValue placeholder="Velg prosjekt" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_PROJECT_VALUE}>Ingen / ikke prosjektrelatert</SelectItem>
            {selectableProjects.map((project) => (
              <SelectItem key={project.id} value={project.id}>
                {incidentProjectLabel(project) ?? project.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label htmlFor="registration-reference" className="mb-2 block">
          Prosjektnummer / referanse
        </Label>
        <Input
          id="registration-reference"
          value={referenceValue}
          onChange={(event) => setReferenceValue(event.target.value)}
          maxLength={PROJECT_REFERENCE_MAX_LENGTH}
          placeholder="F.eks. 24-1187"
        />
      </div>
      <Button type="button" onClick={handleSave} disabled={isSaving}>
        {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
        Lagre retting
      </Button>
    </div>
  );
}
