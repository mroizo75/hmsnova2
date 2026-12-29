"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SignaturePad } from "@/components/shared/signature-pad";
import { useToast } from "@/hooks/use-toast";
import {
  allSjaParticipantsSigned,
  isSjaParticipantSigned,
} from "@/features/sja/lib/sja-signatures";
import {
  signExternalSjaParticipant,
  submitSjaAnalysis,
} from "@/server/actions/sja.actions";
import { SjaAcknowledgeButton } from "@/components/sja/sja-acknowledge-button";

interface SignatureParticipant {
  id: string;
  userId: string | null;
  name: string;
  isExternal: boolean;
  acknowledgedAt: string | Date | null;
  acknowledgedVersion: string | Date | null;
  signatureData: string | null;
  signedAt: string | Date | null;
}

interface SjaSignaturePanelProps {
  analysisId: string;
  contentVersion: string | Date;
  submittedAt: string | Date | null;
  createdById: string;
  currentUserId: string;
  canSubmit: boolean;
  participants: SignatureParticipant[];
}

export function SjaSignaturePanel({
  analysisId,
  contentVersion,
  submittedAt,
  createdById,
  currentUserId,
  canSubmit,
  participants,
}: SjaSignaturePanelProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [activeExternalId, setActiveExternalId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const myParticipation = participants.find((participant) => participant.userId === currentUserId);
  const allSigned = allSjaParticipantsSigned(participants, contentVersion);
  const canRegisterExternal = currentUserId === createdById || canSubmit;
  const canSendIn = !submittedAt && allSigned && (currentUserId === createdById || canSubmit);

  async function handleExternalSignature(participantId: string, signatureData: string) {
    const result = await signExternalSjaParticipant({
      analysisId,
      participantId,
      signatureData,
    });
    if (!result.success) {
      toast({
        variant: "destructive",
        title: "Kunne ikke lagre signatur",
        description: result.error,
      });
      return;
    }
    setActiveExternalId(null);
    toast({ title: "Signatur lagret" });
    router.refresh();
  }

  async function handleSubmit() {
    setIsSubmitting(true);
    try {
      const result = await submitSjaAnalysis(analysisId);
      if (!result.success) throw new Error(result.error);
      toast({
        title: "SJA innsendt",
        description: result.approvalRequired
          ? "Sikker jobb-analysen er registrert og venter på godkjenning."
          : "Sikker jobb-analysen er registrert og klar til bruk.",
      });
      router.refresh();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Kunne ikke sende inn SJA",
        description: error instanceof Error ? error.message : "Ukjent feil",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  if (participants.length === 0) return null;

  return (
    <Card className={allSigned ? "border-green-300" : "border-amber-300"}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Godkjenning og signatur før innsending</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Interne deltakere godkjenner i HMS Nova-profilen. Eksterne deltakere signerer i SJA-skjemaet.
          Alle må være ferdige før SJA-en kan sendes inn.
        </p>
        <div className="space-y-3">
          {participants.map((participant) => {
            const signed = isSjaParticipantSigned(participant, contentVersion);
            return (
              <div key={participant.id} className="rounded-lg border p-3 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{participant.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {participant.isExternal ? "Ekstern deltaker" : "Intern deltaker"}
                      {signed ? " · Godkjent" : " · Venter"}
                    </p>
                  </div>
                  {signed ? <CheckCircle2 className="h-5 w-5 text-green-600" /> : null}
                </div>
                {participant.signatureData && signed ? (
                  <img
                    src={participant.signatureData}
                    alt={`Signatur ${participant.name}`}
                    className="max-h-20 rounded border bg-white"
                  />
                ) : null}
                {!signed && participant.isExternal && canRegisterExternal && !submittedAt ? (
                  activeExternalId === participant.id ? (
                    <SignaturePad
                      onSave={(signatureData) => handleExternalSignature(participant.id, signatureData)}
                    />
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setActiveExternalId(participant.id)}
                    >
                      <PenLine className="mr-2 h-4 w-4" />
                      Signer for {participant.name}
                    </Button>
                  )
                ) : null}
              </div>
            );
          })}
        </div>
        {myParticipation && !isSjaParticipantSigned(myParticipation, contentVersion) ? (
          <SjaAcknowledgeButton analysisId={analysisId} />
        ) : null}
        {canSendIn ? (
          <Button onClick={handleSubmit} disabled={isSubmitting} className="w-full">
            {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Send inn SJA
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
