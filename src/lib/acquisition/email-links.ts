export const PUBLIC_SITE_ORIGIN = "https://www.hmsnova.no";

export const MANUAL_EMAIL_SENDERS = [
  { id: "kai-arne", label: "Kai Arne" },
  { id: "kenneth", label: "Kenneth" },
  { id: "hms-nova", label: "HMS Nova" },
] as const;

export const MANUAL_EMAIL_DESTINATIONS = [
  { path: "/", label: "Forsiden" },
  { path: "/priser", label: "Priser" },
  { path: "/registrer-bedrift", label: "Registrer bedrift" },
  { path: "/hms-system", label: "HMS-system" },
] as const;

export function newsletterCampaignName(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `nyhetsbrev-${year}-${month}-${day}`;
}

export function slugifyCampaign(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .replace(/å/g, "a")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function withEmailCampaignParams(
  url: string,
  campaign: string,
  content?: string,
  source = "nyhetsbrev",
): string {
  const parsed = new URL(url);
  parsed.searchParams.set("utm_source", source);
  parsed.searchParams.set("utm_medium", "email");
  parsed.searchParams.set("utm_campaign", campaign);
  if (content) parsed.searchParams.set("utm_content", content);
  return parsed.toString();
}

export function buildManualEmailLink(input: {
  path: string;
  campaign: string;
  sender: string;
  content?: string;
}): string {
  const path = input.path.startsWith("/") ? input.path : `/${input.path}`;
  const campaign = slugifyCampaign(input.campaign);
  const sender = slugifyCampaign(input.sender) || "hms-nova";
  if (!campaign) {
    throw new Error("Kampanjenavn mangler");
  }
  return withEmailCampaignParams(`${PUBLIC_SITE_ORIGIN}${path}`, campaign, input.content, sender);
}

export function chatGptTrackingPrompt(input: {
  campaign: string;
  sender: string;
  links: Array<{ label: string; url: string }>;
}): string {
  const campaign = slugifyCampaign(input.campaign);
  const sender = slugifyCampaign(input.sender) || "hms-nova";
  const linkLines = input.links.map((link) => `- ${link.label}: ${link.url}`).join("\n");
  return [
    "Når du lager e-posten, bruk kun disse sporingslenkene til HMS Nova. Ikke fjern parameterne etter spørsmålstegnet.",
    `Avsender: ${sender}`,
    `Kampanje: ${campaign}`,
    linkLines,
    "Hvis du legger inn andre sider på www.hmsnova.no, behold samme utm_source, utm_medium=email og utm_campaign.",
  ].join("\n");
}
