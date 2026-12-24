export const ACQUISITION_CHANNELS = [
  "organic_google",
  "organic_bing",
  "organic_other",
  "paid_google",
  "paid_microsoft",
  "paid_meta",
  "paid_other",
  "social",
  "ai",
  "email",
  "referral",
  "consultant",
  "direct",
  "internal",
  "unknown",
] as const;

export type AcquisitionChannel = (typeof ACQUISITION_CHANNELS)[number];

export const CHANNEL_LABELS: Record<AcquisitionChannel, string> = {
  organic_google: "Google organisk",
  organic_bing: "Bing organisk",
  organic_other: "Annet søk",
  paid_google: "Google Ads",
  paid_microsoft: "Microsoft Ads",
  paid_meta: "Meta Ads",
  paid_other: "Betalt annet",
  social: "Sosiale medier",
  ai: "AI-verktøy",
  email: "E-post",
  referral: "Henvisning",
  consultant: "Konsulent",
  direct: "Direkte",
  internal: "Intern",
  unknown: "Ukjent",
};

const SEARCH_HOSTS: Array<{ match: string; channel: AcquisitionChannel; source: string }> = [
  { match: "google.", channel: "organic_google", source: "google" },
  { match: "bing.com", channel: "organic_bing", source: "bing" },
  { match: "yahoo.", channel: "organic_other", source: "yahoo" },
  { match: "duckduckgo.com", channel: "organic_other", source: "duckduckgo" },
  { match: "ecosia.org", channel: "organic_other", source: "ecosia" },
  { match: "startpage.com", channel: "organic_other", source: "startpage" },
];

const AI_HOSTS: Array<{ match: string; source: string }> = [
  { match: "chatgpt.com", source: "chatgpt" },
  { match: "chat.openai.com", source: "chatgpt" },
  { match: "perplexity.ai", source: "perplexity" },
  { match: "claude.ai", source: "claude" },
  { match: "gemini.google.com", source: "gemini" },
  { match: "bard.google.com", source: "gemini" },
  { match: "copilot.microsoft.com", source: "copilot" },
  { match: "you.com", source: "you" },
  { match: "phind.com", source: "phind" },
];

const SOCIAL_HOSTS: Array<{ match: string; source: string }> = [
  { match: "facebook.com", source: "facebook" },
  { match: "fb.com", source: "facebook" },
  { match: "instagram.com", source: "instagram" },
  { match: "linkedin.com", source: "linkedin" },
  { match: "lnkd.in", source: "linkedin" },
  { match: "twitter.com", source: "twitter" },
  { match: "x.com", source: "twitter" },
  { match: "t.co", source: "twitter" },
  { match: "youtube.com", source: "youtube" },
  { match: "tiktok.com", source: "tiktok" },
];

const PAID_MEDIUMS = new Set(["cpc", "ppc", "paid", "paidsearch", "paid_search", "display", "cpm"]);

export type AttributionInput = {
  path: string;
  query?: string | null;
  referrer?: string | null;
  host?: string | null;
};

export type AttributionSnapshot = {
  channel: AcquisitionChannel;
  source: string;
  medium: string | null;
  campaign: string | null;
  term: string | null;
  content: string | null;
  gclid: string | null;
  fbclid: string | null;
  msclkid: string | null;
  referrerHost: string | null;
  referrerUrl: string | null;
  landingPath: string;
  landingQuery: string | null;
};

export function channelLabel(channel: string): string {
  return CHANNEL_LABELS[channel as AcquisitionChannel] ?? channel;
}

export function parseQueryParams(query?: string | null): URLSearchParams {
  if (!query) return new URLSearchParams();
  const trimmed = query.startsWith("?") ? query.slice(1) : query;
  return new URLSearchParams(trimmed);
}

export function hostFromUrl(value?: string | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function includesHost(host: string, match: string): boolean {
  return host === match || host.endsWith(`.${match}`) || host.includes(match);
}

function clip(value: string | null, max: number): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

export function classifyAttribution(input: AttributionInput): AttributionSnapshot {
  const params = parseQueryParams(input.query);
  const referrerUrl = clip(input.referrer ?? null, 2000);
  const referrerHost = hostFromUrl(referrerUrl);
  const landingPath = input.path.slice(0, 500) || "/";
  const landingQuery = clip(input.query ?? null, 2000);
  const gclid = clip(params.get("gclid"), 191);
  const fbclid = clip(params.get("fbclid"), 191);
  const msclkid = clip(params.get("msclkid"), 191);
  const utmSource = clip(params.get("utm_source"), 128);
  const utmMedium = clip(params.get("utm_medium"), 128);
  const utmCampaign = clip(params.get("utm_campaign"), 191);
  const utmTerm = clip(params.get("utm_term"), 191);
  const utmContent = clip(params.get("utm_content"), 191);
  const consultant = clip(params.get("konsulent"), 64);
  const currentHost = (input.host ?? "").toLowerCase();

  const base = {
    campaign: utmCampaign,
    term: utmTerm,
    content: utmContent,
    gclid,
    fbclid,
    msclkid,
    referrerHost,
    referrerUrl,
    landingPath,
    landingQuery,
  };

  if (consultant) {
    return { ...base, channel: "consultant", source: "konsulent", medium: "invite" };
  }

  if (gclid || (utmSource === "google" && utmMedium && PAID_MEDIUMS.has(utmMedium.toLowerCase()))) {
    return {
      ...base,
      channel: "paid_google",
      source: utmSource || "google",
      medium: utmMedium || "cpc",
    };
  }

  if (msclkid || (utmSource === "bing" && utmMedium && PAID_MEDIUMS.has(utmMedium.toLowerCase()))) {
    return {
      ...base,
      channel: "paid_microsoft",
      source: utmSource || "bing",
      medium: utmMedium || "cpc",
    };
  }

  if (
    fbclid ||
    ((utmSource === "facebook" || utmSource === "instagram" || utmSource === "meta") &&
      utmMedium &&
      PAID_MEDIUMS.has(utmMedium.toLowerCase()))
  ) {
    return {
      ...base,
      channel: "paid_meta",
      source: utmSource || "facebook",
      medium: utmMedium || "paid",
    };
  }

  if (utmMedium && PAID_MEDIUMS.has(utmMedium.toLowerCase())) {
    return {
      ...base,
      channel: "paid_other",
      source: utmSource || "paid",
      medium: utmMedium,
    };
  }

  const emailMedium = utmMedium?.toLowerCase() ?? "";
  const emailSource = utmSource?.toLowerCase() ?? "";
  if (
    ["email", "newsletter", "e-post", "nyhetsbrev"].includes(emailMedium) ||
    ["email", "newsletter", "e-post", "nyhetsbrev"].includes(emailSource)
  ) {
    return {
      ...base,
      channel: "email",
      source: utmSource || "email",
      medium: utmMedium || "email",
    };
  }

  if (utmSource) {
    const medium = utmMedium?.toLowerCase() ?? null;
    if (medium === "social" || medium === "social-media") {
      return { ...base, channel: "social", source: utmSource, medium: utmMedium };
    }
    if (medium === "organic") {
      const organic = SEARCH_HOSTS.find((item) => utmSource.includes(item.source));
      return {
        ...base,
        channel: organic?.channel ?? "organic_other",
        source: utmSource,
        medium: utmMedium,
      };
    }
    return {
      ...base,
      channel: "referral",
      source: utmSource,
      medium: utmMedium || "campaign",
    };
  }

  if (referrerHost && currentHost && (referrerHost === currentHost || referrerHost.endsWith(`.${currentHost}`))) {
    return { ...base, channel: "internal", source: currentHost, medium: "internal" };
  }

  if (referrerHost) {
    const ai = AI_HOSTS.find((item) => includesHost(referrerHost, item.match));
    if (ai) {
      return { ...base, channel: "ai", source: ai.source, medium: "referral" };
    }
    const search = SEARCH_HOSTS.find((item) => includesHost(referrerHost, item.match));
    if (search) {
      return { ...base, channel: search.channel, source: search.source, medium: "organic" };
    }
    const social = SOCIAL_HOSTS.find((item) => includesHost(referrerHost, item.match));
    if (social) {
      return { ...base, channel: "social", source: social.source, medium: "social" };
    }
    return { ...base, channel: "referral", source: referrerHost, medium: "referral" };
  }

  return { ...base, channel: "direct", source: "direct", medium: null };
}

export function isPublicMarketingPath(path: string): boolean {
  if (!path.startsWith("/")) return false;
  const blocked = [
    "/admin",
    "/dashboard",
    "/ansatt",
    "/api",
    "/login",
    "/konsern",
    "/select-tenant",
    "/konfidensielt",
    "/aktiver-konto",
    "/reset-password",
    "/glemt-passord",
  ];
  return !blocked.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}
