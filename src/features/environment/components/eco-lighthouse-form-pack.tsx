"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { giveEcoFormsToClient, giveEcoFormsToOwnTenant } from "@/server/actions/eco-lighthouse-forms.actions";
import type { EcoFormStatus } from "@/server/eco-lighthouse-forms";

interface EcoLighthouseFormPackProps {
  forms: EcoFormStatus[];
  canGive: boolean;
  tenantId?: string;
  fillLinks: boolean;
}

export function EcoLighthouseFormPack({ forms, canGive, tenantId, fillLinks }: EcoLighthouseFormPackProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const missing = forms.filter((form) => !form.formId).length;

  async function give() {
    setPending(true);
    setError(null);
    const result = tenantId ? await giveEcoFormsToClient(tenantId) : await giveEcoFormsToOwnTenant();
    setPending(false);
    if (!result.success) {
      setError("error" in result ? result.error : "Skjemaene ble ikke lagt inn");
      return;
    }
    router.refresh();
  }

  return (
    <section className="rounded-lg border p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-semibold">Skjemaer for godkjenning</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Skjemaene ligger hos bedriften. Innsendt skjema teller på kriteriene det dekker.
          </p>
        </div>
        {canGive && missing > 0 ? (
          <Button type="button" onClick={give} disabled={pending}>
            {pending ? "Legger inn…" : tenantId ? "Gi skjemaene til bedriften" : "Legg inn skjemaene"}
          </Button>
        ) : null}
      </div>
      {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}
      <ul className="mt-4 space-y-3">
        {forms.map((form) => (
          <li key={form.title} className="rounded-md border px-3 py-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-medium">{form.title}</p>
                <p className="text-sm text-muted-foreground">{form.description}</p>
              </div>
              <p className="text-sm">
                {form.submitted ? "Innsendt" : form.formId ? "Klar til utfylling" : "Ikke gitt ennå"}
              </p>
            </div>
            {fillLinks && form.formId ? (
              <Link href={`/dashboard/forms/${form.formId}/fill`} className="mt-2 inline-block text-sm underline">
                Fyll ut skjemaet
              </Link>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
