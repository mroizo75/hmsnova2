/**
 * AI-modul for HMS Nova
 * Bruker OpenAI API for BHT-analyser og andre AI-funksjoner
 */

import { createHash } from "crypto";
import { Redis } from "@upstash/redis";
import { prisma } from "@/lib/db";
import { retrieveRelevantContext, formatContextForPrompt } from "@/lib/ai-knowledge-base";
import { composeHmsSystemPrompt, resolveAiCacheScope, sanitizeChatHistory } from "@/lib/hms-ai-policy";
import { appendTenantLearningContext } from "@/lib/tenant-hms-memory";

const OPENAI_API_URL = "https://api.openai.com/v1/chat/completions";
const hasUpstashConfig = Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
const redisClient = hasUpstashConfig ? Redis.fromEnv() : null;

const AI_CACHE_TTL_SECONDS = Number(process.env.AI_CACHE_TTL_SECONDS || 1800);
const AI_MAX_CALLS_PER_MINUTE = Number(process.env.AI_MAX_CALLS_PER_MINUTE || 120);
const AI_MONTHLY_BUDGET_USD = Number(process.env.AI_MONTHLY_BUDGET_USD || 300);
const AI_GUARD_ENABLED = process.env.AI_GUARD_ENABLED !== "false";

const INPUT_COST_PER_MILLION = 0.15;
const OUTPUT_COST_PER_MILLION = 0.6;

const memoryCache = new Map<string, { value: string; expiresAt: number }>();
const memoryRateCounter = new Map<string, { count: number; expiresAt: number }>();
const memoryBudgetCounter = new Map<string, number>();
const memoryAiEnabledCache = new Map<string, { enabled: boolean; expiresAt: number }>();
const AI_ENABLED_CACHE_TTL_MS = 30_000;

/**
 * Kastes når en tenant ikke har aktivert betalt AI-tillegg.
 * Fanges opp ved server actions-grensen og vises som en nøytral melding i UI.
 */
export class AiDisabledError extends Error {
  readonly code = "AI_DISABLED" as const;
  constructor(message = "AI er deaktivert for denne virksomheten") {
    super(message);
    this.name = "AiDisabledError";
  }
}

export function invalidateAiEnabledCache(tenantId: string): void {
  memoryAiEnabledCache.delete(tenantId);
}

/**
 * Sentralt knutepunkt: sjekker om betalt AI-tillegg er slått på (tenant.aiEnabled).
 * Fail-closed: manglende tenant eller DB-feil gir av.
 */
export async function isAiEnabledForTenant(tenantId: string): Promise<boolean> {
  const cached = memoryAiEnabledCache.get(tenantId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.enabled;
  }

  try {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { aiEnabled: true },
    });
    const enabled = tenant?.aiEnabled ?? false;
    memoryAiEnabledCache.set(tenantId, { enabled, expiresAt: Date.now() + AI_ENABLED_CACHE_TTL_MS });
    return enabled;
  } catch {
    return false;
  }
}

export async function assertAiEnabledForTenant(tenantId?: string): Promise<void> {
  if (!tenantId) return;
  const enabled = await isAiEnabledForTenant(tenantId);
  if (!enabled) {
    throw new AiDisabledError();
  }
}

type VisionContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string; detail?: "low" | "high" | "auto" } };

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string | VisionContentPart[];
}

interface OpenAIResponse {
  choices: {
    message: {
      content: string;
    };
  }[];
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
}

interface GenerateAIResponseOptions {
  cacheScope?: string;
  rateLimitScope?: string;
  budgetScope?: string;
  bypassCache?: boolean;
  /** Tenant-ID for AI-av/på-sjekk (tenant.aiEnabled). Utelates kallet fra gaten hvis ikke satt. */
  tenantId?: string;
  /** Hopp over tenant.aiEnabled. Brukes kun av interne kall som har egen autorisering. */
  skipTenantAiGate?: boolean;
  /** Oppgaveprompt. Det faste HMS-gjerdet legges alltid foran og kan ikke fjernes. */
  systemPrompt?: string;
  /** Søkefritekst mot AI-kunnskapsbasen (RAG - lovtekst/rutinemaler). Gir mer presise, lovforankrede svar. Utelates hvis ikke satt. */
  ragQuery?: string;
  /** Tidligere bruker- og assistantsvar. Systemrolle fra klienten tas ikke med. */
  history?: unknown;
  /** Svaret bygger på data fra én tenant og skal ikke deles via global cache. */
  includesTenantContext?: boolean;
}

/** Henter RAG-kontekst trygt - feil her skal aldri stoppe selve AI-kallet, kun gi mindre presist svar. */
async function buildRagContextBlock(ragQuery?: string): Promise<string> {
  if (!ragQuery) return "";
  try {
    const results = await retrieveRelevantContext(ragQuery, 4);
    return formatContextForPrompt(results);
  } catch {
    return "";
  }
}

function getMinuteKey(now: Date): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-${String(
    now.getUTCDate()
  ).padStart(2, "0")}T${String(now.getUTCHours()).padStart(2, "0")}:${String(now.getUTCMinutes()).padStart(
    2,
    "0"
  )}`;
}

function getMonthKey(now: Date): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

function hashValue(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function estimatePromptTokens(prompt: string): number {
  return Math.max(1, Math.round(prompt.length / 4));
}

function estimateUsdCost(promptTokens: number, completionTokens: number): number {
  return (promptTokens / 1_000_000) * INPUT_COST_PER_MILLION + (completionTokens / 1_000_000) * OUTPUT_COST_PER_MILLION;
}

async function getCachedResponse(cacheKey: string): Promise<string | null> {
  const now = Date.now();
  const memoryEntry = memoryCache.get(cacheKey);
  if (memoryEntry && memoryEntry.expiresAt > now) {
    return memoryEntry.value;
  }
  if (memoryEntry && memoryEntry.expiresAt <= now) {
    memoryCache.delete(cacheKey);
  }

  if (!redisClient) return null;
  try {
    const value = await redisClient.get<string>(cacheKey);
    return value || null;
  } catch {
    return null;
  }
}

async function setCachedResponse(cacheKey: string, value: string): Promise<void> {
  const expiresAt = Date.now() + AI_CACHE_TTL_SECONDS * 1000;
  memoryCache.set(cacheKey, { value, expiresAt });
  if (!redisClient) return;
  try {
    await redisClient.set(cacheKey, value, { ex: AI_CACHE_TTL_SECONDS });
  } catch {
    // cache-fail skal ikke stoppe brukerflyt
  }
}

async function checkAiRateLimit(scope: string): Promise<void> {
  const now = new Date();
  const minuteKey = getMinuteKey(now);
  const key = `ai:rate:${scope}:${minuteKey}`;

  const memoryItem = memoryRateCounter.get(key);
  if (!memoryItem || memoryItem.expiresAt <= Date.now()) {
    memoryRateCounter.set(key, { count: 1, expiresAt: Date.now() + 65_000 });
  } else {
    memoryItem.count += 1;
    memoryRateCounter.set(key, memoryItem);
    if (memoryItem.count > AI_MAX_CALLS_PER_MINUTE) {
      throw new Error("AI er midlertidig travelt. Prøv igjen om et minutt.");
    }
  }

  if (!redisClient) return;
  try {
    const count = await redisClient.incr(key);
    if (count === 1) {
      await redisClient.expire(key, 70);
    }
    if (count > AI_MAX_CALLS_PER_MINUTE) {
      throw new Error("AI er midlertidig travelt. Prøv igjen om et minutt.");
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes("AI er midlertidig travelt")) {
      throw error;
    }
    // fail-open ved redis-feil
  }
}

async function checkAndTrackBudget(scope: string, estimatedCostUsd: number): Promise<void> {
  if (AI_MONTHLY_BUDGET_USD <= 0) return;

  const monthKey = getMonthKey(new Date());
  const budgetKey = `ai:budget:${scope}:${monthKey}`;
  const currentMemoryCost = memoryBudgetCounter.get(budgetKey) || 0;
  const nextMemoryCost = currentMemoryCost + estimatedCostUsd;
  memoryBudgetCounter.set(budgetKey, nextMemoryCost);

  if (nextMemoryCost > AI_MONTHLY_BUDGET_USD) {
    throw new Error("Månedlig AI-budsjett er nådd. Kontakt administrator.");
  }

  if (!redisClient) return;
  try {
    const cents = Math.max(1, Math.round(estimatedCostUsd * 100));
    const totalCents = await redisClient.incrby(budgetKey, cents);
    const ttlSeconds = 60 * 60 * 24 * 35;
    if (totalCents === cents) {
      await redisClient.expire(budgetKey, ttlSeconds);
    }
    if (totalCents / 100 > AI_MONTHLY_BUDGET_USD) {
      throw new Error("Månedlig AI-budsjett er nådd. Kontakt administrator.");
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes("Månedlig AI-budsjett er nådd")) {
      throw error;
    }
    // fail-open ved redis-feil
  }
}

function defaultHmsTaskPrompt(ragContext: string): string {
  return `Du er en erfaren HMS-rådgiver og yrkeshygieniker som jobber for en godkjent bedriftshelsetjeneste i Norge. 
Du gir faglige råd basert på norsk arbeidsmiljølovgivning (AML), forskrift om organisering, ledelse og medvirkning, 
internkontrollforskriften, og BHT-forskriften. Svar alltid på norsk. Vær konkret og praktisk orientert.${
    ragContext ? `\n\n${ragContext}` : ""
  }`;
}

function guardedSystemPrompt(taskPrompt: string | undefined, ragContext: string): string {
  const task = taskPrompt?.trim()
    ? `${taskPrompt.trim()}${ragContext ? `\n\n${ragContext}` : ""}`
    : defaultHmsTaskPrompt(ragContext);
  return composeHmsSystemPrompt(task);
}

/**
 * Generer AI-respons via OpenAI API
 */
export async function generateAIResponse(
  prompt: string,
  model: string = "gpt-4o-mini",
  options?: GenerateAIResponseOptions
): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    console.warn("OPENAI_API_KEY ikke konfigurert - AI-funksjoner deaktivert");
    throw new Error("AI er ikke konfigurert");
  }

  if (!options?.skipTenantAiGate) {
    await assertAiEnabledForTenant(options?.tenantId);
  }

  const ragContext = await buildRagContextBlock(options?.ragQuery);
  const systemPrompt = guardedSystemPrompt(options?.systemPrompt, ragContext);
  const history = sanitizeChatHistory(options?.history);

  const messages: ChatMessage[] = [
    {
      role: "system",
      content: systemPrompt,
    },
    ...history.map((turn) => ({ role: turn.role, content: turn.content })),
    {
      role: "user",
      content: prompt,
    },
  ];

  const cacheScope = resolveAiCacheScope({
    cacheScope: options?.cacheScope,
    tenantId: options?.tenantId,
    includesTenantContext: options?.includesTenantContext,
  });
  const rateLimitScope = options?.rateLimitScope || "global";
  const budgetScope = options?.budgetScope || "global";
  const payloadFingerprint = `${model}:${prompt}:${options?.ragQuery ?? ""}:${JSON.stringify(history)}`;
  const payloadHash = hashValue(payloadFingerprint);
  const cacheKey = `ai:cache:${cacheScope}:${payloadHash}`;

  if (AI_GUARD_ENABLED && !options?.bypassCache) {
    const cached = await getCachedResponse(cacheKey);
    if (cached) {
      return cached;
    }
    await checkAiRateLimit(rateLimitScope);
  }

  try {
    const response = await fetch(OPENAI_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.7,
        max_tokens: 2000,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error("OpenAI API error:", error);
      throw new Error(`OpenAI API feil: ${response.status}`);
    }

    const data: OpenAIResponse = await response.json();
    const content = data.choices[0]?.message?.content || "";

    if (AI_GUARD_ENABLED) {
      const promptTokens = data.usage?.prompt_tokens ?? estimatePromptTokens(prompt);
      const completionTokens = data.usage?.completion_tokens ?? Math.max(1, Math.round(content.length / 4));
      const estimatedUsdCost = estimateUsdCost(promptTokens, completionTokens);
      await checkAndTrackBudget(budgetScope, estimatedUsdCost);
      if (!options?.bypassCache) {
        await setCachedResponse(cacheKey, content);
      }
    }

    return content;
  } catch (error) {
    console.error("AI generation error:", error);
    throw error;
  }
}

/**
 * Multimodal kall (tekst + bilder som base64 data-URL) for årsaksanalyse m.m.
 * Bilder begrenses av app-laget før kall (antall/størrelse).
 */
export async function generateAIResponseWithVision(
  textPrompt: string,
  images: Array<{ mime: string; base64: string }>,
  model: string = "gpt-4o-mini",
  options?: GenerateAIResponseOptions
): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    console.warn("OPENAI_API_KEY ikke konfigurert - AI-funksjoner deaktivert");
    throw new Error("AI er ikke konfigurert");
  }

  await assertAiEnabledForTenant(options?.tenantId);

  const userParts: VisionContentPart[] = [{ type: "text", text: textPrompt }];
  for (const img of images) {
    const url = `data:${img.mime};base64,${img.base64}`;
    userParts.push({
      type: "image_url",
      image_url: { url, detail: "low" },
    });
  }

  const ragContext = await buildRagContextBlock(options?.ragQuery);
  const systemPrompt = guardedSystemPrompt(options?.systemPrompt, ragContext);

  const messages: ChatMessage[] = [
    {
      role: "system",
      content: systemPrompt,
    },
    {
      role: "user",
      content: userParts,
    },
  ];

  const cacheScope = resolveAiCacheScope({
    cacheScope: options?.cacheScope,
    tenantId: options?.tenantId,
    includesTenantContext: options?.includesTenantContext,
  });
  const rateLimitScope = options?.rateLimitScope || "global";
  const budgetScope = options?.budgetScope || "global";
  const visionFingerprint = `${model}:${textPrompt}:${options?.ragQuery ?? ""}:${images.map((i) => `${i.mime}:${i.base64.length}:${hashValue(i.base64.slice(0, 4096))}`).join("|")}`;
  const payloadHash = hashValue(visionFingerprint);
  const cacheKey = `ai:cache:${cacheScope}:${payloadHash}`;

  if (AI_GUARD_ENABLED && !options?.bypassCache) {
    const cached = await getCachedResponse(cacheKey);
    if (cached) {
      return cached;
    }
    await checkAiRateLimit(rateLimitScope);
  }

  try {
    const response = await fetch(OPENAI_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.5,
        max_tokens: 2000,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error("OpenAI API error:", error);
      throw new Error(`OpenAI API feil: ${response.status}`);
    }

    const data: OpenAIResponse = await response.json();
    const content = data.choices[0]?.message?.content || "";

    if (AI_GUARD_ENABLED) {
      const promptTokens =
        data.usage?.prompt_tokens ?? estimatePromptTokens(textPrompt + images.map((i) => i.base64).join(""));
      const completionTokens = data.usage?.completion_tokens ?? Math.max(1, Math.round(content.length / 4));
      const estimatedUsdCost = estimateUsdCost(promptTokens, completionTokens);
      await checkAndTrackBudget(budgetScope, estimatedUsdCost);
      if (!options?.bypassCache) {
        await setCachedResponse(cacheKey, content);
      }
    }

    return content;
  } catch (error) {
    console.error("AI generation error:", error);
    throw error;
  }
}

/** Kategorier fra Prisma sin RiskCategory-enum - brukes for å holde alle AI-risikoforslag konsistente med datamodellen. */
const RISK_CATEGORY_ENUM_LIST =
  "STRATEGIC|OPERATIONAL|SAFETY|HEALTH|ENVIRONMENTAL|LEGAL|INFORMATION_SECURITY|PSYCHOSOCIAL|ERGONOMIC|ORGANISATIONAL|PHYSICAL";

/**
 * Generer HMS-risikoanalyse (bulk-forslag for en hel årlig risikovurdering).
 *
 * ISO 45001 kap. 6.1.2 krever at farer identifiseres og risiko vurderes for sannsynlighet,
 * konsekvens, eksisterende barrierer og gjenværende (rest)risiko. Derfor ber vi AI om full
 * kontekst per forslag - ikke bare en risikotittel - slik at hvert punkt kan lagres direkte
 * som et fullverdig Risk-objekt uten manuell etterutfylling.
 */
export async function generateRiskAnalysis(
  industry: string,
  employeeCount: number,
  existingRisks: string[],
  existingIncidents: string[],
  options?: GenerateAIResponseOptions
): Promise<{
  suggestedRisks: {
    risk: string;
    description: string;
    riskStatement: string;
    existingControls: string;
    severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    category: string;
    rationale: string;
    suggestedMeasures: string[];
  }[];
}> {
  const prompt = `Du er HMS-rådgiver og skal utarbeide grunnlag for en årlig risikovurdering (ISO 45001 kap. 6.1.2 og 8.1.2) for en norsk bedrift.
- Bransje: ${industry}
- Antall ansatte: ${employeeCount}
- Eksisterende risikoer i systemet: ${existingRisks.join(", ") || "Ingen registrert"}
- Tidligere avvik/hendelser: ${existingIncidents.join(", ") || "Ingen registrert"}
${options?.tenantId ? await appendTenantLearningContext("", options.tenantId) : ""}

Foreslå 4-8 konkrete, bransjerelevante risikoer. For HVER risiko skal du gi FULLSTENDIG innhold - ikke bare en overskrift - slik at HMS-ansvarlig kan lagre punktet direkte uten å måtte skrive noe selv først.

Svar KUN med gyldig JSON i formatet:
{
  "suggestedRisks": [
    {
      "risk": "kort, konkret tittel på risikoen (maks 10 ord)",
      "description": "2-4 setninger som beskriver situasjonen/scenarioet: hvor det skjer, hvem som er utsatt, og under hvilke forhold risikoen oppstår",
      "riskStatement": "én setning på formen «Dersom [scenario], kan det medføre [konsekvens]» - konkret konsekvensbeskrivelse, ikke en gjentakelse av tittelen",
      "existingControls": "1-3 setninger om hvilke barrierer/rutiner/verneutstyr som normalt bør være på plass i denne bransjen for denne risikoen (bruk kunnskapsbasen under hvis relevant)",
      "severity": "LOW|MEDIUM|HIGH|CRITICAL",
      "category": "${RISK_CATEGORY_ENUM_LIST}",
      "rationale": "kort begrunnelse for hvorfor akkurat denne bedriften (bransje/størrelse/historikk) bør vurdere denne risikoen",
      "suggestedMeasures": ["konkret tiltak 1", "konkret tiltak 2", "konkret tiltak 3"]
    }
  ]
}

Krav:
- Ikke gjenta risikoer som allerede finnes i listen over.
- Bruk severity CRITICAL kun for risiko som kan medføre død eller varig alvorlig skade.
- category skal være EN av verdiene i listen over - ikke oversett til norsk.
- Maks 4 tiltak per risiko, konkrete og gjennomførbare (ikke generiske som "følg rutiner").
- Norsk språk, presist og praktisk - ikke fyllord.`;

  const response = await generateAIResponse(prompt, "gpt-4o-mini", {
    ...options,
    includesTenantContext: Boolean(options?.tenantId) || options?.includesTenantContext,
    ragQuery: options?.ragQuery ?? `Risikovurdering og HMS-tiltak for bransje ${industry}`,
  });
  const jsonMatch = response.match(/\{[\s\S]*\}/);

  if (jsonMatch) {
    return JSON.parse(jsonMatch[0]);
  }

  return { suggestedRisks: [] };
}

export async function generateRiskAssessmentItemDraft(
  industry: string,
  riskType: string,
  preferredCategory: string,
  existingRisks: string[],
  businessContext?: string,
  options?: GenerateAIResponseOptions
): Promise<{
  title: string;
  beskrivelse: string;
  konsekvens: string;
  eksisterendeKontroller: string;
  level: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  category: string;
  suggestedMeasures: string[];
}> {
  const prompt = `Du er HMS-rådgiver og skal lage ETT konkret, fullstendig risikopunkt for HMS-risikovurdering i Norge (ISO 45001 kap. 6.1.2).
- Bransje: ${industry}
- Risikotype valgt av bruker: ${riskType}
- Foretrukket kategori: ${preferredCategory}
- Underbransje/arbeidstype: ${businessContext?.trim() || "Ikke oppgitt"}
- Eksisterende risikoer: ${existingRisks.join(", ") || "Ingen registrert"}
${options?.tenantId ? await appendTenantLearningContext("", options.tenantId) : ""}

Innholdet skal være fyldig nok til at HMS-ansvarlig kan lagre risikopunktet direkte i risikovurderingen uten å måtte skrive noe selv - dette brukes som reelt journalført grunnlag, ikke et forslag til overskrift.

Svar KUN med gyldig JSON i formatet:
{
  "title": "kort, konkret tittel (maks 10 ord)",
  "beskrivelse": "3-5 setninger: beskriv konkret arbeidssituasjon/scenario, hvor og når det oppstår, hvem som er utsatt, og hvorfor risikoen er reell for denne bransjen",
  "konsekvens": "2-3 setninger om hva som konkret kan skje dersom risikoen materialiserer seg (skadetype, alvorlighet, evt. driftskonsekvens)",
  "eksisterendeKontroller": "2-4 setninger om hvilke barrierer, rutiner, verneutstyr eller opplæring som normalt bør være på plass for denne risikotypen i denne bransjen",
  "level": "LOW|MEDIUM|HIGH|CRITICAL",
  "category": "PSYCHOSOCIAL|ERGONOMIC|ORGANISATIONAL|PHYSICAL|SAFETY|HEALTH|OPERATIONAL|ENVIRONMENTAL",
  "suggestedMeasures": ["konkret tiltak 1", "konkret tiltak 2", "konkret tiltak 3", "konkret tiltak 4"]
}

Krav:
- Skal være praktisk, konkret og bransjetilpasset - ikke generiske fraser.
- Maks 4 tiltak i suggestedMeasures, hvert tiltak skal være gjennomførbart og målbart.
- Bruk level CRITICAL kun for risiko som kan medføre død eller varig alvorlig skade.
- Ikke gjenta risikoer som allerede finnes.
- Norsk språk.`;

  const response = await generateAIResponse(prompt, "gpt-4o-mini", {
    ...options,
    includesTenantContext: Boolean(options?.tenantId) || options?.includesTenantContext,
    ragQuery: options?.ragQuery ?? `Risiko innen ${riskType} (${preferredCategory}) for bransje ${industry}`,
  });
  const jsonMatch = response.match(/\{[\s\S]*\}/);

  if (jsonMatch) {
    return JSON.parse(jsonMatch[0]);
  }

  return {
    title: "",
    beskrivelse: "",
    konsekvens: "",
    eksisterendeKontroller: "",
    level: "MEDIUM",
    category: preferredCategory,
    suggestedMeasures: [],
  };
}

/**
 * Utkast til prosjektets egen risikovurdering.
 * IK-HMS § 5 nr. 6 og AML § 3-1. På byggeplass også byggherreforskriften § 18:
 * arbeidsgiver vurderer eget arbeid. SHA-planen kopieres ikke.
 */
export async function generateProjectRiskDrafts(
  projectContext: string,
  existingTitles: string[],
  options?: GenerateAIResponseOptions,
): Promise<
  Array<{
    title: string;
    description: string;
    consequence: string;
    existingControls: string;
    severity: string;
    category: string;
    measures: string[];
  }>
> {
  const prompt = `Du er HMS-rådgiver og skal lage utkast til virksomhetens egen risikovurdering for ÉTT konkret prosjekt (IK-HMS § 5 nr. 6, AML § 3-1).
På bygge- eller anleggsplass skal utkastet også dekke arbeidsgiverens plikt etter byggherreforskriften § 18: planlegge arbeidet ut fra egne risikovurderinger og følge opp risikoområder i SHA-planen.
SHA-planen er byggherrens dokument. Ikke skriv en SHA-plan, og ikke kopier den som ferdig vurdering.

Prosjekt:
${projectContext}

Risikopunkt som allerede ligger i denne vurderingen: ${existingTitles.join(", ") || "Ingen"}

Lag 6 til 8 risikopunkt som er spesifikke for akkurat denne jobben.
- Enebolig / småhus: graving, tak og stillas, el og våtrom, løft, støy og støv mot nabo.
- Leilighetsbygg: kran og løft over flere etasjer, fasadestillas, brannskiller, samtidige fag, arbeid over bebodde områder, rømning.
- Rehabilitering: skjulte installasjoner, asbest/støv der det er relevant, bæring i eksisterende bygg, beboere som er igjen.
- Næringsbygg og anlegg: tunge løft, trafikk på området, grøfter, maskiner og samtidige entrepriser.
Bruk prosjektets sted, beskrivelse og type arbeid. Ikke skriv generelle punkter som passer enhver bedrift.

Svar KUN med gyldig JSON:
{
  "risks": [
    {
      "title": "kort konkret tittel, maks 12 ord",
      "description": "3-5 setninger om hvor på dette prosjektet faren oppstår, hvem som er utsatt, og under hvilket arbeid",
      "consequence": "2-3 setninger om skade eller driftskonsekvens dersom det skjer",
      "existingControls": "2-3 setninger om barrierer som normalt må være på plass for dette arbeidet",
      "severity": "LOW|MEDIUM|HIGH|CRITICAL",
      "category": "SAFETY|HEALTH|PHYSICAL|ERGONOMIC|ENVIRONMENTAL|OPERATIONAL|ORGANISATIONAL",
      "measures": ["konkret tiltak på denne jobben", "konkret tiltak 2", "konkret tiltak 3"]
    }
  ]
}

Krav:
- 3 eller 4 tiltak per punkt. Hvert tiltak skal kunne utføres på prosjektet, med utstyr, avsperring, rekkefølge eller kontroll. Ikke «følg rutinene».
- CRITICAL bare når det kan medføre død eller varig alvorlig skade.
- Ikke gjenta titler som allerede finnes.
- Norsk språk.
${options?.tenantId ? await appendTenantLearningContext("", options.tenantId) : ""}`;

  const response = await generateAIResponse(prompt, "gpt-4o-mini", {
    ...options,
    includesTenantContext: Boolean(options?.tenantId) || options?.includesTenantContext,
    ragQuery: options?.ragQuery ?? `Prosjektrisikovurdering ${projectContext.slice(0, 180)}`,
  });
  const jsonMatch = response.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return [];
  const parsed = JSON.parse(jsonMatch[0]) as { risks?: unknown };
  if (!Array.isArray(parsed.risks)) return [];
  return parsed.risks
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    .map((item) => ({
      title: typeof item.title === "string" ? item.title : "",
      description: typeof item.description === "string" ? item.description : "",
      consequence: typeof item.consequence === "string" ? item.consequence : "",
      existingControls: typeof item.existingControls === "string" ? item.existingControls : "",
      severity: typeof item.severity === "string" ? item.severity : "MEDIUM",
      category: typeof item.category === "string" ? item.category : "SAFETY",
      measures: Array.isArray(item.measures)
        ? item.measures.filter((measure): measure is string => typeof measure === "string")
        : [],
    }))
    .filter((item) => item.title.trim().length > 0)
    .slice(0, 8);
}

/**
 * Utkast til tiltak for én allerede registrert risiko.
 *
 * AML § 3-1 (2) c og internkontrollforskriften § 5 (2) c krever at arbeidsgiver
 * planlegger og iverksetter tiltak. ISO 45001 kap. 8.1.2 krever tiltakshierarkiet.
 * Svaret er et utkast — det blir ikke et tiltak før en person godkjenner det
 * og setter ansvarlig og frist (ISO 9001 kap. 10.2).
 */
export async function generateRiskMeasureSuggestions(
  input: {
    industry: string;
    title: string;
    context: string;
    riskStatement: string;
    existingControls: string;
    category: string;
    likelihood: number;
    consequence: number;
    location: string;
    existingMeasureTitles: string[];
  },
  options?: GenerateAIResponseOptions
): Promise<unknown> {
  const prompt = `Du er HMS-rådgiver og skal foreslå konkrete tiltak for ÉN allerede kartlagt risiko i en norsk virksomhet.
Tiltakene skal kunne inngå i handlingsplanen etter AML § 3-1 (2) bokstav c og internkontrollforskriften § 5 andre ledd bokstav c.
Prioriter etter tiltakshierarkiet i ISO 45001:2018 kap. 8.1.2:
1. eliminere faren
2. erstatte med noe mindre farlig
3. tekniske eller fysiske barrierer
4. administrative tiltak (rutine, opplæring, skilting, tilsyn)
5. personlig verneutstyr bare som siste barriere, aldri som eneste tiltak

Virksomhet:
- Bransje: ${input.industry}
- Risiko: ${input.title}
- Kategori: ${input.category}
- Sannsynlighet ${input.likelihood} av 5, konsekvens ${input.consequence} av 5
- Situasjon: ${input.context || "Ikke beskrevet"}
- Konsekvens dersom risikoen inntreffer: ${input.riskStatement || "Ikke beskrevet"}
- Eksisterende barrierer: ${input.existingControls || "Ingen beskrevet"}
- Sted/område: ${input.location || "Ikke oppgitt"}
- Tiltak som allerede er registrert (ikke gjenta disse): ${input.existingMeasureTitles.join("; ") || "Ingen"}

Foreslå 3 eller 4 nye, gjennomførbare tiltak. Ikke foreslå «følg rutinene» eller andre generiske fraser.

Vurder også restrisiko etter at de foreslåtte tiltakene er gjennomført (ISO 45001:2018 kap. 6.1.2).
Bruk samme skala 1–5 som dagens vurdering. Restrisiko skal være lik eller lavere. Sett den bare lavt når tiltakene faktisk fjerner eller tydelig reduserer faren.

Svar KUN med gyldig JSON:
{
  "residualLikelihood": 2,
  "residualConsequence": 3,
  "residualRationale": "én setning om hvilken risiko som gjenstår etter tiltakene",
  "measures": [
    {
      "title": "kort imperativ, maks 12 ord",
      "description": "2-4 setninger: hva som skal gjøres, hvordan det reduserer risikoen, og hva som er ferdig når tiltaket er gjennomført",
      "category": "MITIGATION|PREVENTIVE|CORRECTIVE|IMPROVEMENT",
      "followUpFrequency": "WEEKLY|MONTHLY|QUARTERLY|ANNUAL|BIENNIAL",
      "suggestedDueDays": 30,
      "rationale": "én setning om hvorfor tiltaket treffer denne risikoen, og hvilket trinn i tiltakshierarkiet det tilhører"
    }
  ]
}

Krav:
- category MITIGATION reduserer kjent risiko, PREVENTIVE hindrer at faren oppstår, CORRECTIVE retter en manglende barriere, IMPROVEMENT er forbedring utover minimum.
- followUpFrequency er hvor ofte effekten skal kontrolleres etter at tiltaket er gjennomført, ikke implementeringsfristen.
- suggestedDueDays er et heltall mellom 14 og 90.
- residualLikelihood og residualConsequence er heltall fra 1 til 5, og ikke høyere enn dagens vurdering (${input.likelihood} og ${input.consequence}).
- Norsk språk, presist og praktisk.`;

  const learningPrompt = options?.tenantId
    ? await appendTenantLearningContext(prompt, options.tenantId)
    : prompt;

  const response = await generateAIResponse(learningPrompt, "gpt-4o-mini", {
    ...options,
    includesTenantContext: Boolean(options?.tenantId) || options?.includesTenantContext,
    ragQuery:
      options?.ragQuery ??
      `Risikoreduserende tiltak og tiltakshierarki for ${input.category}: ${input.title}`,
  });
  const jsonMatch = response.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error("AI-svaret kunne ikke leses. Prøv igjen.");
  }

  try {
    return JSON.parse(jsonMatch[0]) as unknown;
  } catch {
    throw new Error("AI-svaret kunne ikke leses. Prøv igjen.");
  }
}

