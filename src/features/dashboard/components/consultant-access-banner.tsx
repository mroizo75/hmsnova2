"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { decideConsultantAccessRequest } from "@/server/actions/consultant-access.actions";
import { useToast } from "@/hooks/use-toast";

export function ConsultantAccessBanner({
  requestId,
  consultantName,
}: {
  requestId: string;
  consultantName: string;
}) {
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [hidden, setHidden] = useState(false);

  if (hidden) return null;

  const decide = (approve: boolean) => {
    startTransition(async () => {
      const result = await decideConsultantAccessRequest({ requestId, approve });
      if (result.success === false) {
        toast({
          variant: "destructive",
          title: "Kunne ikke lagre",
          description: result.error,
        });
        return;
      }
      setHidden(true);
      toast({
        title: approve ? "Konsulenten har fått HMS-tilgang" : "Forespørselen er avslått",
      });
    });
  };

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
      <p className="font-medium text-amber-950">Bekreft HMS-tilgang for konsulent</p>
      <p className="mt-1 text-sm text-amber-900">
        {consultantName} ber om å jobbe med HMS i denne bedriften. Tilgangen gir ikke innsyn i
        varslingssaker eller HR-notater. Du kan fjerne tilgangen senere under Brukere.
      </p>
      <div className="mt-3 flex gap-2">
        <Button type="button" onClick={() => decide(true)} disabled={pending}>
          Gi HMS-tilgang
        </Button>
        <Button
          type="button"
          variant="outline"
          className="bg-transparent"
          onClick={() => decide(false)}
          disabled={pending}
        >
          Avslå
        </Button>
      </div>
    </div>
  );
}
