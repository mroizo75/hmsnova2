"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RANGE_PRESETS, type RangePreset } from "@/lib/acquisition/dates";

const PRESET_LABELS: Record<RangePreset, string> = {
  "7d": "7 dager",
  "28d": "28 dager",
  "3m": "3 måneder",
  "6m": "6 måneder",
  "12m": "12 måneder",
  custom: "Egendefinert",
};

export function AcquisitionRangeForm({
  preset,
  from,
  to,
}: {
  preset: string;
  from: string;
  to: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function push(next: Record<string, string>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(next)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    router.push(`/admin/trafikk?${params.toString()}`);
  }

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <div className="flex flex-wrap gap-2">
        {RANGE_PRESETS.filter((item) => item !== "custom").map((item) => (
          <Button
            key={item}
            type="button"
            size="sm"
            variant={preset === item ? "default" : "outline"}
            className={preset === item ? undefined : "bg-transparent"}
            onClick={() => push({ preset: item, from: "", to: "" })}
          >
            {PRESET_LABELS[item]}
          </Button>
        ))}
      </div>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          push({
            preset: "custom",
            from: String(data.get("from") || ""),
            to: String(data.get("to") || ""),
          });
        }}
      >
        <div>
          <label className="mb-1 block text-xs text-muted-foreground" htmlFor="from">
            Fra
          </label>
          <Input id="from" name="from" type="date" defaultValue={from} className="h-9" />
        </div>
        <div>
          <label className="mb-1 block text-xs text-muted-foreground" htmlFor="to">
            Til
          </label>
          <Input id="to" name="to" type="date" defaultValue={to} className="h-9" />
        </div>
        <Button type="submit" size="sm" variant="outline" className="bg-transparent">
          Bruk periode
        </Button>
      </form>
    </div>
  );
}
