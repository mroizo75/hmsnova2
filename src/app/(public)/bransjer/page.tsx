import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollReveal } from "@/components/scroll-reveal";
import { RegisterDialog } from "@/components/register-dialog";
import { TrustBadges } from "@/components/trust-badges";
import {
  BookOpen,
  AlertCircle,
  ShieldCheck,
  GraduationCap,
  Flame,
  ListChecks,
  Target,
  FileText,
} from "lucide-react";
import { BRANSJE_PUBLIC_DATA, MODULE_DESCRIPTIONS } from "@/lib/bransje-public-data";
import { BASE_SIMPLE_MODULES } from "@/lib/bransje-modules";
import {
  getCanonicalUrl,
  getOpenGraphDefaults,
  getTwitterDefaults,
  getBreadcrumbSchema,
  ROBOTS_CONFIG,
} from "@/lib/seo-config";
import { MultipleStructuredData } from "@/components/seo/structured-data";

export const metadata: Metadata = {
  title: "HMS-system for alle bransjer",
  description: "Samme HMS-system og samme pris, 300 kr/mnd eks. mva. Bransjen styrer hvilke lover, moduler og standardtekster veiviseren legger inn. Velg bransje og se hva som gjelder.",
  keywords: "hms system bransjer, hms bygg, hms helse, hms restaurant, hms transport, hms industri, hms kontor, bransjetilpasset hms",
  alternates: { canonical: getCanonicalUrl("/bransjer") },
  robots: ROBOTS_CONFIG,
  openGraph: getOpenGraphDefaults(
    "HMS-system for alle bransjer",
    "Samme HMS-system og samme pris, 300 kr/mnd eks. mva. Bransjen styrer hvilke lover, moduler og standardtekster veiviseren legger inn.",
    "/bransjer",
  ),
  twitter: getTwitterDefaults(
    "HMS-system for alle bransjer",
    "Samme HMS-system og samme pris, 300 kr/mnd eks. mva. Bransjen styrer hvilke lover, moduler og standardtekster veiviseren legger inn.",
  ),
};

const BASE_MODULE_ICONS: Record<string, any> = {
  "/dashboard/hms-handbok": BookOpen,
  "/dashboard/incidents": AlertCircle,
  "/dashboard/risks": Target,
  "/dashboard/rutiner": FileText,
  "/dashboard/inspections": ShieldCheck,
  "/dashboard/training": GraduationCap,
  "/dashboard/fire-drills": Flame,
  "/dashboard/annual-hms-plan": ListChecks,
};

export default function BransjerPage() {
  const bransjer = BRANSJE_PUBLIC_DATA.filter((b) => b.key !== "other");
  const annenBransje = BRANSJE_PUBLIC_DATA.find((b) => b.key === "other");

  const baseModules = BASE_SIMPLE_MODULES
    .filter((path) => path !== "/dashboard" && path !== "/dashboard/settings")
    .map((path) => ({
      ...MODULE_DESCRIPTIONS[path],
      icon: BASE_MODULE_ICONS[path] ?? MODULE_DESCRIPTIONS[path]?.icon,
    }))
    .filter(Boolean);

  const structuredData = [
    getBreadcrumbSchema([
      { name: "Hjem", url: "/" },
      { name: "Bransjer", url: "/bransjer" },
    ]),
  ];

  return (
    <>
      <MultipleStructuredData dataArray={structuredData} />
      <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
        {/* Hero */}
        <section className="container mx-auto px-4 pt-16 pb-16">
          <ScrollReveal>
            <div className="max-w-4xl mx-auto text-center">
              <Badge variant="secondary" className="mb-6 text-sm px-4 py-1.5">
                16 bransjer tilpasset
              </Badge>
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold mb-6 tracking-tight leading-tight">
                HMS-system for din bransje
              </h1>
              <p className="text-xl text-muted-foreground mb-8 leading-relaxed max-w-3xl mx-auto">
                Systemet og prisen er den samme: 300 kr/mnd eks. mva, ubegrenset antall brukere.
                Veiviseren legger inn lovene, modulene og standardteksten for bransjen du velger.
                Under ser du hva som skiller dem, så du kan velge før du registrerer.
              </p>
              <TrustBadges variant="compact" />
            </div>
          </ScrollReveal>
        </section>

        {/* Bransjegrid */}
        <section className="container mx-auto px-4 pb-20">
          <div className="max-w-6xl mx-auto">
            <div className="grid gap-4 md:grid-cols-2">
              {[...bransjer, ...(annenBransje ? [annenBransje] : [])].map((bransje) => (
                <article key={bransje.slug} className="flex h-full flex-col rounded-3xl bg-white p-6">
                  <h2 className="text-2xl font-extrabold">{bransje.label}</h2>
                  <p className="mt-2 text-sm font-medium text-[#0B6E4F]">
                    {bransje.legalRefs.slice(0, 3).map((ref) => ref.law).join(" · ")}
                  </p>
                  <ul className="mt-4 space-y-2 text-sm leading-relaxed text-[#46534D]">
                    {bransje.usps.slice(0, 3).map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                  <Link href={`/bransjer/${bransje.slug}`} className="mt-5 text-sm font-semibold text-[#0B6E4F]">
                    Se {bransje.label.toLowerCase()}
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Fellesfunksjoner */}
        <section className="bg-muted/30 py-20">
          <div className="container mx-auto px-4">
            <div className="max-w-5xl mx-auto">
              <ScrollReveal>
                <div className="text-center mb-12">
                  <h2 className="text-3xl md:text-4xl font-bold mb-4">
                    Kjernefunksjoner i alle bransjer
                  </h2>
                  <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
                    Uansett bransje får du disse funksjonene som dekker grunnkravene i internkontrollforskriften og Arbeidsmiljøloven.
                  </p>
                </div>
              </ScrollReveal>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {baseModules.map((mod, i) => {
                  const ModIcon = mod.icon;
                  return (
                    <ScrollReveal key={mod.path} delay={i * 50}>
                      <Card className="h-full">
                        <CardContent className="p-5 text-center">
                          <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-3">
                            <ModIcon className="h-6 w-6 text-primary" />
                          </div>
                          <h3 className="font-semibold text-sm mb-1">{mod.shortName ?? mod.name}</h3>
                          <p className="text-xs text-muted-foreground">{mod.description}</p>
                        </CardContent>
                      </Card>
                    </ScrollReveal>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section className="container mx-auto px-4 py-20">
          <div className="max-w-3xl rounded-3xl bg-[#0F1C17] p-8 text-white md:p-12">
            <h2 className="text-3xl font-bold">Samme system, uansett bransje</h2>
            <p className="mt-4 text-lg text-white/80">
              300 kr/mnd eks. mva. Ubegrenset antall brukere. 14 dagers angrefrist, deretter 12 måneders binding.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <RegisterDialog>
                <button type="button" className="h-12 rounded-full bg-white px-6 font-semibold text-[#0F1C17]">
                  Registrer bedrift
                </button>
              </RegisterDialog>
              <Link
                href="/priser"
                className="inline-flex h-12 items-center justify-center rounded-full border border-white/30 px-6 font-semibold"
              >
                Se priser
              </Link>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
