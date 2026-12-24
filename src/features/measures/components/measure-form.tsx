"use client";

import { useState } from "react";
import { useRefreshAfterSave } from "@/hooks/use-refresh-after-save";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createMeasure } from "@/server/actions/measure.actions";
import { useToast } from "@/hooks/use-toast";
import { Plus } from "lucide-react";
import { NO_MEASURE_FOLLOW_UP, riskAssessmentMeasureDueAt } from "@/features/measures/schemas/measure.schema";
import type { ControlFrequency, MeasureCategory } from "@prisma/client";

const categoryOptions: Array<{ value: MeasureCategory; label: string }> = [
  { value: "CORRECTIVE", label: "Korrigerende" },
  { value: "PREVENTIVE", label: "Forebyggende" },
  { value: "IMPROVEMENT", label: "Forbedring" },
  { value: "MITIGATION", label: "Risikoreduserende" },
];

function localDateInputValue(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

const frequencyOptions: Array<{ value: ControlFrequency | typeof NO_MEASURE_FOLLOW_UP; label: string }> = [
  { value: "WEEKLY", label: "Ukentlig" },
  { value: "MONTHLY", label: "Månedlig" },
  { value: "QUARTERLY", label: "Kvartalsvis" },
  { value: "ANNUAL", label: "Årlig" },
  { value: "BIENNIAL", label: "Annet hvert år" },
  { value: NO_MEASURE_FOLLOW_UP, label: "Ingen videre oppfølging" },
];

interface MeasureFormProps {
  tenantId: string;
  projectId?: string;
  riskId?: string;
  incidentId?: string;
  auditId?: string;
  goalId?: string;
  fireDrillId?: string;
  users: Array<{ id: string; name: string | null; email: string }>;
  trigger?: React.ReactNode;
}

export function MeasureForm({
  tenantId,
  projectId,
  riskId,
  incidentId,
  auditId,
  goalId,
  fireDrillId,
  users,
  trigger,
}: MeasureFormProps) {
  const refreshAfterSave = useRefreshAfterSave();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [followUpFrequency, setFollowUpFrequency] = useState<string>("ANNUAL");
  const [dueAt, setDueAt] = useState("");
  const noFurtherFollowUp = !riskId && followUpFrequency === NO_MEASURE_FOLLOW_UP;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const data = {
      tenantId,
      projectId,
      riskId,
      incidentId,
      auditId,
      goalId,
      fireDrillId,
      title: formData.get("title") as string,
      description: formData.get("description") as string,
      dueAt: formData.get("dueAt") as string,
      responsibleId: formData.get("responsibleId") as string,
      status: riskId ? "IN_PROGRESS" : "PENDING",
      category: formData.get("category") as string,
      followUpFrequency: formData.get("followUpFrequency") as string,
      costEstimate: formData.get("costEstimate") as string,
      benefitEstimate: formData.get("benefitEstimate") as string,
    };

    try {
      const result = await createMeasure(data);

      if (result.success) {
        toast({
          title: "✅ Tiltak opprettet",
          description: noFurtherFollowUp
            ? "Tiltaket er registrert som fullført, uten videre oppfølging"
            : "Tiltaket er lagt til og ansvarlig person vil bli varslet",
          className: "bg-green-50 border-green-200",
        });
        setOpen(false);
        await refreshAfterSave();
      } else {
        toast({
          variant: "destructive",
          title: "Feil",
          description: result.error || "Kunne ikke opprette tiltak",
        });
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Uventet feil",
        description: "Noe gikk galt",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button type="button">
            <Plus className="mr-2 h-4 w-4" />
            Nytt tiltak
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto w-[95vw] sm:w-full">
        <DialogHeader>
          <DialogTitle>Nytt tiltak</DialogTitle>
          <DialogDescription>
            ISO 9001: Tiltak må ha ansvarlig person, frist og tydelig beskrivelse
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {projectId ? (
            <div className="rounded border border-blue-300 bg-blue-50 p-3 text-sm text-blue-900">
              Tiltaket blir koblet til valgt prosjekt.
            </div>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="title">Tittel *</Label>
            <Input
              id="title"
              name="title"
              placeholder="F.eks. Installere gelender på tak"
              required
              disabled={loading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">
              {noFurtherFollowUp ? "Hva er gjort *" : "Beskrivelse"}
            </Label>
            <Textarea
              id="description"
              name="description"
              placeholder={
                noFurtherFollowUp
                  ? "F.eks. Skaden er meldt til forsikringsselskapet"
                  : "Beskriv hva som skal gjøres, hvordan, og eventuelle ressurser som trengs"
              }
              required={noFurtherFollowUp}
              minLength={noFurtherFollowUp ? 10 : undefined}
              disabled={loading}
              rows={3}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="category">Tiltakstype *</Label>
              <Select name="category" defaultValue="CORRECTIVE" disabled={loading}>
                <SelectTrigger>
                  <SelectValue placeholder="Velg type" />
                </SelectTrigger>
                <SelectContent>
                  {categoryOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="followUpFrequency">Oppfølging *</Label>
              <Select
                name="followUpFrequency"
                value={riskId ? "ANNUAL" : followUpFrequency}
                onValueChange={(value) => {
                  setFollowUpFrequency(value);
                  if (value === NO_MEASURE_FOLLOW_UP && !dueAt) {
                    setDueAt(localDateInputValue());
                  }
                }}
                disabled={loading || Boolean(riskId)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Velg frekvens" />
                </SelectTrigger>
                <SelectContent>
                  {frequencyOptions
                    .filter((option) => !riskId || option.value !== NO_MEASURE_FOLLOW_UP)
                    .map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {noFurtherFollowUp ? (
                <p className="text-xs text-muted-foreground">
                  Tiltaket lagres som fullført. Det kommer ikke i forfalt oppfølging. Brukes når saken allerede er håndtert, for eksempel meldt til forsikring. ISO 9001 kap. 10.2.
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="costEstimate">Kostnadsestimat (NOK)</Label>
              <Input
                id="costEstimate"
                name="costEstimate"
                placeholder="F.eks. 15000"
                type="number"
                min={0}
                disabled={loading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="benefitEstimate">Forventet effekt (poeng)</Label>
              <Input
                id="benefitEstimate"
                name="benefitEstimate"
                placeholder="F.eks. 30"
                type="number"
                min={0}
                disabled={loading}
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="responsibleId">Ansvarlig person *</Label>
              <Select name="responsibleId" required disabled={loading}>
                <SelectTrigger>
                  <SelectValue placeholder="Velg ansvarlig" />
                </SelectTrigger>
                <SelectContent>
                  {users.map((user) => (
                    <SelectItem key={user.id} value={user.id}>
                      {user.name || user.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="dueAt">{noFurtherFollowUp ? "Dato for håndtering *" : "Frist *"}</Label>
              <Input
                id="dueAt"
                name="dueAt"
                type="date"
                required
                readOnly={Boolean(riskId)}
                disabled={loading}
                value={riskId ? localDateInputValue(riskAssessmentMeasureDueAt()) : dueAt}
                onChange={(event) => setDueAt(event.target.value)}
                min={noFurtherFollowUp || riskId ? undefined : localDateInputValue()}
              />
              {riskId ? (
                <p className="text-xs text-muted-foreground">
                  Tiltak i risikovurderingen får frist om ett år, status pågår og årlig oppfølging.
                </p>
              ) : null}
            </div>
          </div>

          <div className="rounded-lg bg-blue-50 border border-blue-200 p-4">
            <p className="text-sm font-medium text-blue-900 mb-2">ℹ️ ISO 9001 Compliance</p>
            <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
              <li>Alle tiltak må ha en <strong>ansvarlig person</strong></li>
              <li>Tiltak må ha en realistisk <strong>tidsplan/frist</strong></li>
              <li>Tiltak må <strong>dokumenteres</strong> og følges opp</li>
              <li>Tiltak må <strong>evalueres</strong> når de er fullført</li>
            </ul>
          </div>

          <div className="flex justify-end gap-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={loading}
            >
              Avbryt
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Oppretter..." : "Opprett tiltak"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

