"use client";

import { Sparkles } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { AI_ADDON_NET_MONTHLY_NOK } from "@/lib/ai-addon";

interface AiAddonChoiceProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  id?: string;
}

export function AiAddonChoice({ checked, onCheckedChange, id = "aiAddon" }: AiAddonChoiceProps) {
  return (
    <div className="rounded-lg border border-primary/25 bg-primary/5 p-3 sm:p-4">
      <div className="flex items-start gap-3">
        <Checkbox
          id={id}
          checked={checked}
          onCheckedChange={(value) => onCheckedChange(value === true)}
          className="mt-0.5"
        />
        <input type="hidden" name="aiAddon" value={checked ? "true" : "false"} />
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor={id} className="cursor-pointer text-sm font-medium leading-snug">
            <Sparkles className="mr-1.5 inline h-4 w-4 align-text-bottom text-primary" aria-hidden="true" />
            Slå på AI-assistent
            <span className="ml-1.5 font-normal text-muted-foreground">
              +{AI_ADDON_NET_MONTHLY_NOK} kr/mnd eks. mva
            </span>
          </Label>
          <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
            Risikovurdering, SJA og avvik blir ofte liggende fordi skjemaet er tomt. Assistenten
            skriver et første utkast dere kan rette, så saken blir ferdig. Dere godkjenner teksten
            før den lagres.
          </p>
          {checked ? (
            <p className="text-xs font-medium text-primary">
              Slås på med en gang bedriften er registrert. Kan slås av senere under Innstillinger.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
