export function isUsableConsultantInvite(
  group: { kind: string; consultantApproved: boolean; inviteCode: string | null } | null,
  code: string,
) {
  const trimmed = code.trim();
  if (!trimmed || !group) return false;
  return group.kind === "CONSULTANT" && group.consultantApproved && group.inviteCode === trimmed;
}

/** Offentlig adresse uten intern lytteport. Lokal demo beholder localhost. */
export function publicSiteOrigin() {
  const raw = process.env.NEXT_PUBLIC_APP_URL || "https://www.hmsnova.no";
  try {
    const url = new URL(raw);
    if (url.hostname === "localhost" || url.hostname === "127.0.0.1") {
      return url.origin;
    }
  } catch {
    return "https://www.hmsnova.no";
  }
  return "https://www.hmsnova.no";
}

export function consultantInviteUrl(code: string) {
  return `${publicSiteOrigin()}/registrer-bedrift?konsulent=${encodeURIComponent(code)}`;
}
