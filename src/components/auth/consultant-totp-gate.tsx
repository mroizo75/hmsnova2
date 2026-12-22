"use client";

import { TotpSetup } from "@/features/whistleblowing/components/totp-setup";

export function ConsultantTotpGate() {
  return (
    <div className="rounded-lg border bg-white p-4">
      <h2 className="text-lg font-semibold">Totrinnsbekreftelse</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Du har HMS-tilgang til flere kunder. Aktiver totrinnsbekreftelse før du åpner en kundebedrift.
      </p>
      <div className="mt-4">
        <TotpSetup onVerified={() => window.location.reload()} />
      </div>
    </div>
  );
}
