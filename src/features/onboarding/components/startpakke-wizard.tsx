"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Hotel,
  Mountain,
  Bus,
  Building2,
  ChevronRight,
  ChevronLeft,
  Check,
  Loader2,
  BookOpen,
  AlertTriangle,
  ClipboardList,
  ShieldCheck,
  GraduationCap,
  FileText,
  X,
  Hammer,
  Zap,
  Anchor,
  Ship,
  Fuel,
  Fish,
  Pickaxe,
  Heart,
  School,
  Factory,
  ShoppingCart,
  Tractor,
  Monitor,
  Users,
  Wrench,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { completeStartpakkeSetup, skipStartpakke } from "@/server/actions/onboarding.actions";
import { BRANSJE_MODULES } from "@/lib/bransje-modules";
import { isAdminOnlyIndustry, normalizeIndustryValue } from "@/lib/industry-packages";
import { AUTOMOTIVE_WORKSHOP_TYPES } from "@/lib/automotive-workshop-types";

type Bransje = string;
type WizardStep = 1 | 2 | 3;

const BRANSJE_OPTIONS: { id: string; label: string; description: string; icon: React.ReactNode }[] = [
  { id: "construction", label: "Bygg og anlegg", description: "Byggeplasser, entreprenører, håndverkere og anleggsarbeid", icon: <Hammer className="h-6 w-6" /> },
  { id: "elektro", label: "Elektro og energi", description: "Elektrisk installasjon, energiselskap og nettselskap", icon: <Zap className="h-6 w-6" /> },
  { id: "offshore", label: "Offshore og petroleum", description: "Offshore-installasjoner, rigg og vedlikehold", icon: <Anchor className="h-6 w-6" /> },
  { id: "marine", label: "Maritim og sjøfart", description: "Skip, verft, havnevirksomhet og maritim service", icon: <Ship className="h-6 w-6" /> },
  { id: "oil_gas", label: "Olje og gass", description: "Raffineri, petrokjemi og gassanlegg", icon: <Fuel className="h-6 w-6" /> },
  { id: "fiskeri", label: "Fiskeri og havbruk", description: "Fiske, oppdrett, foredling og havbruk", icon: <Fish className="h-6 w-6" /> },
  { id: "bergverk", label: "Bergverk og gruvedrift", description: "Gruver, steinbrudd, pukkverk og mineralutvinning", icon: <Pickaxe className="h-6 w-6" /> },
  { id: "healthcare", label: "Helse og omsorg", description: "Sykehus, legekontor, sykehjem, hjemmetjeneste og omsorg", icon: <Heart className="h-6 w-6" /> },
  { id: "education", label: "Utdanning", description: "Barnehager, skoler, høyskoler og universiteter", icon: <School className="h-6 w-6" /> },
  { id: "hospitality", label: "Hotell og restaurant", description: "Hoteller, restauranter, kafeer, catering og kantine", icon: <Hotel className="h-6 w-6" /> },
  { id: "aktivitet", label: "Aktivitet og opplevelse", description: "Aktivitetsparker, guider, sport og friluftsliv", icon: <Mountain className="h-6 w-6" /> },
  { id: "transport", label: "Transport og logistikk", description: "Busser, båter, taxier, gods og reisearrangører", icon: <Bus className="h-6 w-6" /> },
  { id: "manufacturing", label: "Industri og produksjon", description: "Fabrikker, produksjonsanlegg og verksted", icon: <Factory className="h-6 w-6" /> },
  { id: "automotive", label: "Bilverksted og kjøretøy", description: "Mekanisk, skade/lakk, EU-kontroll, dekk og elbil", icon: <Wrench className="h-6 w-6" /> },
  { id: "retail", label: "Handel og service", description: "Butikker, kjeder, service og kundebehandling", icon: <ShoppingCart className="h-6 w-6" /> },
  { id: "agriculture", label: "Landbruk", description: "Gårdsdrift, skogbruk, dyrehold og planteproduksjon", icon: <Tractor className="h-6 w-6" /> },
  { id: "technology", label: "Teknologi og IT", description: "Programvare, IT-drift, konsulentvirksomhet og kontor", icon: <Monitor className="h-6 w-6" /> },
  { id: "staffing", label: "Bemanning og vikar", description: "Utleie av medarbeidere, med oppdrag, kompetanse og innføring hos innleier", icon: <Users className="h-6 w-6" /> },
  { id: "other", label: "Annen bransje", description: "Øvrige virksomheter – standard HMS-moduler aktiveres", icon: <Building2 className="h-6 w-6" /> },
];

const MODULE_ICONS: Record<string, React.ReactNode> = {
  "/dashboard/hms-handbok": <BookOpen className="h-4 w-4" />,
  "/dashboard/incidents": <AlertTriangle className="h-4 w-4" />,
  "/dashboard/risks": <ShieldCheck className="h-4 w-4" />,
  "/dashboard/rutiner": <ClipboardList className="h-4 w-4" />,
  "/dashboard/training": <GraduationCap className="h-4 w-4" />,
  "/dashboard/inspections": <FileText className="h-4 w-4" />,
};

const MODULE_LABELS: Record<string, string> = {
  "/dashboard/hms-handbok": "Kvalitet, HMS og personal",
  "/dashboard/incidents": "Avvik og hendelser",
  "/dashboard/risks": "Risikovurderinger",
  "/dashboard/rutiner": "Rutiner og prosedyrer",
  "/dashboard/training": "Kompetanse og opplæring",
  "/dashboard/inspections": "Vernerunde",
  "/dashboard/fire-drills": "Brannøvelser",
  "/dashboard/chemicals": "Stoffkartotek",
  "/dashboard/exposure-register": "Eksponeringsregister",
  "/dashboard/environment": "Ytre miljø",
  "/dashboard/complaints": "Kundeklage og kvalitet",
  "/dashboard/ik-mat": "IK-mat og mattrygghet",
  "/dashboard/skjenking": "Internkontroll skjenking",
  "/dashboard/sja": "SJA",
  "/dashboard/aktivitetssikkerhet": "Aktivitetssikkerhet",
  "/dashboard/transport": "Transport",
  "/dashboard/utstyr": "Utstyr med godkjenning",
  "/dashboard/bht-nattarbeid": "BHT og nattarbeid",
  "/dashboard/oppdrag": "Oppdrag",
  "/dashboard/time-registration": "Timeregistrering",
  "/dashboard/onboarding": "Onboarding",
  "/dashboard/personalarkiv": "Personalarkiv",
  "/dashboard/hr": "HR",
  "/dashboard/fravaer": "Fravær og ferie",
  "/dashboard/annual-hms-plan": "Årlig HMS-plan",
  "/dashboard/goals": "HMS-mål",
  "/dashboard/settings": "Innstillinger",
};

const CORE_MODULES = [
  "/dashboard/hms-handbok",
  "/dashboard/incidents",
  "/dashboard/risks",
  "/dashboard/rutiner",
  "/dashboard/training",
  "/dashboard/inspections",
];

const DEFAULT_AUTOMOTIVE_TYPES = ["mekanisk", "elbil"];

interface StartpakkeWizardProps {
  tenantId: string;
  tenantName: string;
  lockedIndustry?: string | null;
}

function bransjeLabel(id: string): string {
  if (normalizeIndustryValue(id) === "frimurerloge") return "Frimurerloge";
  return BRANSJE_OPTIONS.find((item) => item.id === id)?.label ?? id;
}

export function StartpakkeWizard({ tenantId, tenantName, lockedIndustry }: StartpakkeWizardProps) {
  const lockedBransje = isAdminOnlyIndustry(lockedIndustry)
    ? normalizeIndustryValue(lockedIndustry)
    : null;
  const [step, setStep] = useState<WizardStep>(lockedBransje ? 3 : 1);
  const [selectedBransje, setSelectedBransje] = useState<Bransje | null>(lockedBransje);
  const [selectedTypes, setSelectedTypes] = useState<string[]>(DEFAULT_AUTOMOTIVE_TYPES);
  const [loading, setLoading] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const { toast } = useToast();
  const router = useRouter();

  const isAutomotive = selectedBransje === "automotive";

  function toggleType(value: string) {
    setSelectedTypes((current) =>
      current.includes(value) ? current.filter((item) => item !== value) : [...current, value]
    );
  }

  function goNextFromBransje() {
    if (!selectedBransje) return;
    setStep(isAutomotive ? 2 : 3);
  }

  async function handleComplete() {
    if (!selectedBransje) return;
    if (isAutomotive && selectedTypes.length === 0) {
      toast({ title: "Velg minst én type", description: "Huk av hva verkstedet gjør.", variant: "destructive" });
      return;
    }
    setLoading(true);
    const result = await completeStartpakkeSetup({
      tenantId,
      bransje: selectedBransje,
      subIndustry: isAutomotive ? selectedTypes : undefined,
    });
    setLoading(false);
    if (result.success) {
      toast({
        title: "Oppsett fullført!",
        description: isAutomotive
          ? "Startpakken er aktivert. Tilpass kvalitet, HMS og personal, og sjekk årshjulet."
          : "Standardkapitler er lagt inn. Tilpass dem før systemet er deres dokumentasjon.",
      });
      router.push("/dashboard/hms-handbok");
      router.refresh();
    } else {
      toast({ title: "Feil", description: result.error, variant: "destructive" });
    }
  }

  async function handleSkip() {
    setSkipping(true);
    await skipStartpakke(tenantId);
    setSkipping(false);
    router.push("/dashboard");
    router.refresh();
  }

  const activeModules = selectedBransje ? BRANSJE_MODULES[selectedBransje]?.modules ?? [] : [];
  const optionalLabels = AUTOMOTIVE_WORKSHOP_TYPES.filter((item) => selectedTypes.includes(item.value)).map(
    (item) => item.label
  );

  return (
    <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        <div className="mb-6 text-center">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground font-black text-lg">
              H
            </div>
            <span className="text-xl font-bold">HMS Nova</span>
          </div>
          <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground flex-wrap">
            <span className={step === 1 ? "text-primary font-medium" : ""}>
              {lockedBransje ? "Ordenens oppsett" : "1. Velg bransje"}
            </span>
            {isAutomotive || step === 2 ? (
              <>
                <ChevronRight className="h-3 w-3" />
                <span className={step === 2 ? "text-primary font-medium" : ""}>2. Hva gjør dere</span>
                <ChevronRight className="h-3 w-3" />
                <span className={step === 3 ? "text-primary font-medium" : ""}>3. Bekreft</span>
              </>
            ) : (
              <>
                <ChevronRight className="h-3 w-3" />
                <span className={step === 3 ? "text-primary font-medium" : ""}>2. Bekreft oppsett</span>
              </>
            )}
          </div>
        </div>

        {step === 1 && !lockedBransje && (
          <Card>
            <CardHeader>
              <CardTitle className="text-xl">Hva slags virksomhet driver du?</CardTitle>
              <CardDescription>
                Velg bransje slik at vi kan vise de mest relevante HMS-modulene for deg.
                Du kan endre dette når som helst i innstillingene.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {BRANSJE_OPTIONS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBransje(b.id)}
                  className={`w-full flex items-center gap-4 rounded-lg border p-4 text-left transition-colors hover:bg-muted/50 ${
                    selectedBransje === b.id
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-border"
                  }`}
                >
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                    selectedBransje === b.id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                  }`}>
                    {b.icon}
                  </div>
                  <div className="flex-1">
                    <p className="font-medium">{b.label}</p>
                    <p className="text-sm text-muted-foreground">{b.description}</p>
                  </div>
                  {selectedBransje === b.id && (
                    <Check className="h-5 w-5 shrink-0 text-primary" />
                  )}
                </button>
              ))}

              <div className="flex items-center justify-between pt-2">
                <Button variant="ghost" size="sm" onClick={handleSkip} disabled={skipping} className="text-muted-foreground gap-1.5">
                  {skipping ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
                  Hopp over
                </Button>
                <Button
                  onClick={goNextFromBransje}
                  disabled={!selectedBransje}
                  className="gap-2"
                >
                  Neste
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {step === 2 && isAutomotive && (
          <Card>
            <CardHeader>
              <CardTitle className="text-xl">Hva gjør verkstedet?</CardTitle>
              <CardDescription>
                Huk av det som passer. Kjernen (løfter, avvik, kjemikalier, kvalitetsstyring) aktiveres for alle.
                Lakk, EU-kontroll og høyvolt-SJA kommer kun for det du huker av. Resten ligger i malbiblioteket.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {AUTOMOTIVE_WORKSHOP_TYPES.map((item) => {
                const checked = selectedTypes.includes(item.value);
                return (
                  <label
                    key={item.value}
                    className={`flex items-start gap-3 rounded-lg border p-4 cursor-pointer transition-colors hover:bg-muted/50 ${
                      checked ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border"
                    }`}
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={() => toggleType(item.value)}
                      className="mt-0.5"
                    />
                    <span>
                      <span className="block font-medium">{item.label}</span>
                      <span className="block text-sm text-muted-foreground">{item.description}</span>
                    </span>
                  </label>
                );
              })}
              <p className="text-xs text-muted-foreground bg-muted/50 rounded-lg p-3">
                Bilverksted (NACE 45.2) er BHT-pliktig. Avtal bedriftshelsetjeneste og helseundersøkelse ved støy/kjemikalier.
              </p>
              <div className="flex items-center justify-between pt-2">
                <Button variant="outline" onClick={() => setStep(1)} className="gap-2">
                  <ChevronLeft className="h-4 w-4" />
                  Tilbake
                </Button>
                <Button onClick={() => setStep(3)} disabled={selectedTypes.length === 0} className="gap-2">
                  Neste
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {step === 3 && selectedBransje && (
          <Card>
            <CardHeader>
              <CardTitle className="text-xl">Din startpakke er klar</CardTitle>
              <CardDescription>
                Disse modulene aktiveres i menyen for{" "}
                <strong>{bransjeLabel(selectedBransje)}</strong>.
                {" "}
                Styringssystemet får standardkapitler for kvalitet, HMS og personal. Det er et utgangspunkt dere må tilpasse, ikke ferdig dokumentasjon.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {isAutomotive && optionalLabels.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                    Valgte verkstedtyper
                  </p>
                  <p className="text-sm">{optionalLabels.join(", ")}</p>
                </div>
              )}

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                  Kjernemoduler
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {activeModules
                    .filter((m) => CORE_MODULES.includes(m))
                    .map((m) => (
                      <div key={m} className="flex items-center gap-2 rounded-md bg-primary/5 border border-primary/20 px-3 py-2">
                        <span className="text-primary">
                          {MODULE_ICONS[m] ?? <Check className="h-4 w-4" />}
                        </span>
                        <span className="text-sm font-medium">{MODULE_LABELS[m] ?? m}</span>
                      </div>
                    ))}
                </div>
              </div>

              {activeModules.filter((m) => !CORE_MODULES.includes(m) && m !== "/dashboard/settings" && m !== "/dashboard/annual-hms-plan").length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                    Bransje-moduler
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {activeModules
                      .filter((m) => !CORE_MODULES.includes(m) && m !== "/dashboard/settings" && m !== "/dashboard/annual-hms-plan")
                      .map((m) => (
                        <div key={m} className="flex items-center gap-2 rounded-md bg-muted px-3 py-2">
                          <span className="text-muted-foreground">
                            {MODULE_ICONS[m] ?? <Check className="h-4 w-4" />}
                          </span>
                          <span className="text-sm">
                            {selectedBransje === "automotive" && m === "/dashboard/annual-hms-plan"
                              ? "Hold verkstedet godkjent"
                              : MODULE_LABELS[m] ?? m}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              <p className="text-xs text-muted-foreground bg-muted/50 rounded-lg p-3">
                Kvalitet dekker policy, kunder og leverandører (ISO 9001). HMS dekker internkontrollforskriften § 5
                og arbeidsmiljøloven. Personal dekker arbeidsavtale, arbeidstid, ferie og sykefravær, men erstatter
                ikke den skriftlige arbeidsavtalen. Arbeidstilsynet fører tilsyn med HMS-delen, ikke med ISO-sertifisering.
              </p>

              {isAutomotive && (
                <p className="text-xs text-muted-foreground bg-muted/50 rounded-lg p-3">
                  Godkjent verksted må i tillegg ha kvalitetsstyring etter verkstedforskriften §§ 15–17.
                  Neste steg: teknisk leder fyller roller, kompetanse og kalibrering. Tilsynsrapporten
                  «Statens vegvesen» samler det som er registrert. Skaderapport og EU-kontroll meldes på vegvesen.no.
                </p>
              )}

              {lockedBransje && (
                <p className="text-xs text-muted-foreground bg-muted/50 rounded-lg p-3">
                  Oppsettet følger Ordenens HMS-struktur for loge og ordenshus. Roller, risiko og rutiner kan tilpasses lokale forhold etterpå.
                </p>
              )}

              <div className="flex items-center justify-between pt-2">
                {lockedBransje ? (
                  <span />
                ) : (
                <Button
                  variant="outline"
                  onClick={() => setStep(isAutomotive ? 2 : 1)}
                  className="gap-2 bg-transparent"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Tilbake
                </Button>
                )}
                <Button onClick={handleComplete} disabled={loading} className="gap-2">
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Start HMS Nova
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <p className="mt-4 text-center text-xs text-muted-foreground">
          {tenantName} · Systemet hjelper dere å dokumentere kravene. Det oppfyller dem ikke av seg selv.
        </p>
      </div>
    </div>
  );
}
