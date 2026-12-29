/**
 * AML § 3-1 første ledd og IK-HMS § 5 nr. 3: risikovurdering skjer i samarbeid med arbeidstakerne.
 * AML § 3-2 første ledd bokstav a: arbeidstaker skal gjøres kjent med farene.
 * AML § 2-2: arbeidsgiverplikter gjelder også andre enn egne arbeidstakere på arbeidsplassen.
 * Signatur er ikke et selvstendig lovkrav, men dokumenterer at gjennomgangen er gjort før arbeidet.
 */

export const SJA_SIGNATURE_PNG_PREFIX = "data:image/png;base64,";
export const SJA_SIGNATURE_MAX_LENGTH = 400_000;

export interface SjaSignatureParticipant {
  id?: string;
  userId?: string | null;
  name: string;
  isExternal: boolean;
  acknowledgedAt?: Date | string | null;
  acknowledgedVersion?: Date | string | null;
  signatureData?: string | null;
  signedAt?: Date | string | null;
}

export function isSameSjaContentVersion(
  version: Date | string | null | undefined,
  contentVersion: Date | string,
): boolean {
  if (!version) return false;
  return new Date(version).getTime() === new Date(contentVersion).getTime();
}

export function isPngSignatureDataUrl(value: string): boolean {
  if (!value.startsWith(SJA_SIGNATURE_PNG_PREFIX)) return false;
  if (value.length <= SJA_SIGNATURE_PNG_PREFIX.length + 20) return false;
  return value.length <= SJA_SIGNATURE_MAX_LENGTH;
}

export function isSjaParticipantSigned(
  participant: SjaSignatureParticipant,
  contentVersion: Date | string,
): boolean {
  if (!isSameSjaContentVersion(participant.acknowledgedVersion, contentVersion)) {
    return false;
  }
  if (participant.isExternal) {
    return Boolean(participant.signatureData && participant.signedAt);
  }
  return Boolean(participant.acknowledgedAt);
}

export function getUnsignedSjaParticipants(
  participants: SjaSignatureParticipant[],
  contentVersion: Date | string,
): SjaSignatureParticipant[] {
  return participants.filter((participant) => !isSjaParticipantSigned(participant, contentVersion));
}

export function allSjaParticipantsSigned(
  participants: SjaSignatureParticipant[],
  contentVersion: Date | string,
): boolean {
  return participants.length > 0 && getUnsignedSjaParticipants(participants, contentVersion).length === 0;
}

export function formatSjaParticipantNames(participants: Array<{ name: string }>): string {
  return participants
    .map((participant) => participant.name.trim())
    .filter(Boolean)
    .join(", ");
}

export function unsignedSjaParticipantsMessage(
  participants: SjaSignatureParticipant[],
  contentVersion: Date | string,
): string {
  const unsigned = getUnsignedSjaParticipants(participants, contentVersion);
  if (unsigned.length === 0) {
    return "Alle deltakere har godkjent SJA-en";
  }
  const names = unsigned.map((participant) => participant.name).join(", ");
  return `SJA kan ikke sendes inn før alle har godkjent. Mangler: ${names}`;
}
