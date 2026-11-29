"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function ConsultantInviteLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
  }

  return (
    <div className="rounded-lg border bg-white p-4">
      <h2 className="font-semibold">Inviter en bedrift</h2>
      <p className="mt-1 text-sm text-gray-500">
        Send lenken til kunden. Når de godtar avtalen og registrerer bedriften, legges den under dere og teller i provisjonen.
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          readOnly
          value={url}
          className="min-w-0 flex-1 rounded-md border bg-gray-50 px-3 py-2 text-sm"
          onFocus={(event) => event.currentTarget.select()}
        />
        <Button type="button" onClick={copy}>
          {copied ? "Kopiert" : "Kopier lenke"}
        </Button>
      </div>
    </div>
  );
}
