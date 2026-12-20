import { notFound } from "next/navigation";
import { FormFiller } from "@/components/shared/form-filler";
import { loadWellbeingFill } from "@/features/wellbeing/lib/load-wellbeing-fill";

export async function WellbeingFillView({
  formId,
  tenantId,
  userId,
  roundId,
  returnUrl,
}: {
  formId: string;
  tenantId: string;
  userId: string;
  roundId?: string;
  returnUrl: string;
}) {
  const loaded = await loadWellbeingFill({ formId, tenantId, userId, roundId });

  if (loaded.status === "missing") {
    notFound();
  }

  if (loaded.status === "not-recipient") {
    return (
      <div className="mx-auto max-w-lg space-y-2 py-10">
        <h1 className="text-2xl font-bold">Kartleggingen er ikke sendt til deg</h1>
        <p className="text-muted-foreground">
          Administrator, HR eller HMS velger hvem som skal svare. Svarene som sendes inn, lagres uten navn.
        </p>
      </div>
    );
  }

  if (loaded.status === "answered") {
    return (
      <div className="mx-auto max-w-lg space-y-2 py-10">
        <h1 className="text-2xl font-bold">Du har svart</h1>
        <p className="text-muted-foreground">Svaret er lagret uten navn.</p>
      </div>
    );
  }

  return (
    <FormFiller
      form={loaded.form}
      userId={userId}
      tenantId={tenantId}
      roundId={loaded.roundId}
      returnUrl={returnUrl}
    />
  );
}
