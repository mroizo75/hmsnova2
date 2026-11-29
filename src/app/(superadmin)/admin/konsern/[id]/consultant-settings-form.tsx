"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { updateConsultantSettings } from "@/server/actions/admin-corporate-group.actions";

interface ConsultantSettingsFormProps {
  groupId: string;
  kind: "STANDARD" | "CONSULTANT";
  commissionKr: number;
  consultantApproved: boolean;
}

export function ConsultantSettingsForm({
  groupId,
  kind,
  commissionKr,
  consultantApproved,
}: ConsultantSettingsFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(formData: FormData) {
    setSaving(true);
    setError(null);
    try {
      await updateConsultantSettings({
        groupId,
        kind: String(formData.get("kind")) === "CONSULTANT" ? "CONSULTANT" : "STANDARD",
        commissionKr: Number(formData.get("commissionKr")),
        consultantApproved: formData.get("consultantApproved") === "on",
      });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Kunne ikke lagre");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form action={onSubmit} className="space-y-4 rounded-lg border bg-white p-4">
      <div>
        <h2 className="font-semibold">Type og provisjon</h2>
        <p className="text-sm text-gray-500">
          Konsulent får en andel av de 300 kr kunden betaler. AI-tillegget holdes utenfor.
        </p>
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <label className="block text-sm">
        Type
        <select
          name="kind"
          defaultValue={kind}
          className="mt-1 block w-full rounded-md border px-3 py-2"
        >
          <option value="STANDARD">Konsern</option>
          <option value="CONSULTANT">Konsulent</option>
        </select>
      </label>
      <label className="block text-sm">
        Provisjon per betalende bedrift, kr/mnd
        <input
          name="commissionKr"
          type="number"
          min="0"
          step="1"
          defaultValue={commissionKr}
          className="mt-1 block w-full rounded-md border px-3 py-2"
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="consultantApproved" defaultChecked={consultantApproved} />
        Godkjent partner
      </label>
      <Button type="submit" disabled={saving}>{saving ? "Lagrer..." : "Lagre"}</Button>
    </form>
  );
}
