import type { Metadata } from "next";
import Link from "next/link";

import { MiljofyrtarnLeadForm } from "@/components/miljofyrtarn-lead-form";
import { MultipleStructuredData } from "@/components/seo/structured-data";
import { ECO_LIGHTHOUSE_THEMES, ECO_THEME_LABELS, type EcoLighthouseTheme } from "@/lib/eco-lighthouse-criteria";
import {
  getBreadcrumbSchema,
  getCanonicalUrl,
  getOpenGraphDefaults,
  getTwitterDefaults,
  ROBOTS_CONFIG,
  SITE_CONFIG,
} from "@/lib/seo-config";

const PATH = "/miljofyrtarn";
const TITLE = "Miljøfyrtårn for bedrift og konsulent";
const DESCRIPTION =
  "HMS Nova samler Miljøfyrtårn-felleskriteriene, så bedrift og konsulent ser hva som gjenstår. Sertifikatet utstedes av uavhengig sertifisør. Be om kontakt.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    "Miljøfyrtårn",
    "Miljøfyrtårn sertifisering",
    "Miljøfyrtårn konsulent",
    "Miljøfyrtårn felleskriterier",
    "miljøledelse",
    "HMS Nova",
  ].join(", "),
  alternates: { canonical: getCanonicalUrl(PATH) },
  robots: ROBOTS_CONFIG,
  openGraph: getOpenGraphDefaults(TITLE, DESCRIPTION, PATH),
  twitter: getTwitterDefaults(TITLE, DESCRIPTION),
};

const THEME_TEXT: Record<EcoLighthouseTheme, string> = {
  LEADERSHIP: "Ansvar, policy, vesentlige forhold, mål og årlig evaluering.",
  WORKING_ENVIRONMENT: "Vernerunde, psykososialt arbeidsmiljø, førstehjelp og brannøvelse.",
  PROCUREMENT: "Innkjøp som tar hensyn til klima, miljø og arbeidsmiljø, og krav til leverandører.",
  WASTE: "Sortering, ombruk og en skriftlig avfallsplan som passer driften.",
  TRANSPORT: "Reise til jobb og reiser i arbeidet, med mål om lavere utslipp.",
  ENERGY: "Oversikt over energibruk, mål, tiltak og en navngitt ansvarlig.",
  BIODIVERSITY: "Uteområder, naturmangfold og sjekk av fremmede arter. Ikke relevant merkes av.",
  OPENNESS: "Miljøarbeidet er synlig utad, og kunder kan komme med innspill.",
};

const FAQS = [
  {
    question: "Hva er Miljøfyrtårn?",
    answer:
      "Miljøfyrtårn er en norsk sertifiseringsordning for miljøledelse, eid av Stiftelsen Miljøfyrtårn. Virksomheten sertifiseres etter felleskriterier, og ofte også bransjekriterier. Sertifikatet gjelder i tre år. En uavhengig sertifisør verifiserer at kriteriene er oppfylt.",
  },
  {
    question: "Sertifiserer HMS Nova bedriften som Miljøfyrtårn?",
    answer:
      "Nei. HMS Nova er verktøyet. Sertifiseringen gjøres av en uavhengig sertifisør tilknyttet Certnor. Stiftelsen Miljøfyrtårn eier ordningen. HMS Nova utsteder ikke sertifikatet.",
  },
  {
    question: "Hva får bedriften og konsulenten i HMS Nova?",
    answer:
      "Felleskriteriene for privat og statlig ligger inne med status, frist og kommentar. Bedriften og konsulenten ser hva som er dokumentert, hva som pågår, og hva som gjenstår. Den offisielle ordlyden og bransjekriteriene ligger i LUMA.",
  },
  {
    question: "Erstatter HMS Nova LUMA?",
    answer:
      "Nei. Årlig klima- og miljødata, med frist 1. april for fjoråret, rapporteres i LUMA hos Stiftelsen Miljøfyrtårn. HMS Nova er arbeidsflaten der kriterier, ansvar og dokumentasjon samles før og mellom sertifisørbesøkene.",
  },
  {
    question: "Hvordan kommer jeg i kontakt med en konsulent?",
    answer:
      "Skjemaet på denne siden går til post@hmsnova.no og er merket Miljøfyrtårn. En konsulent tar kontakt. Skjemaet er for bedrifter som vil bli Miljøfyrtårn, og for konsulenter som vil bruke verktøyet.",
  },
  {
    question: "Hva koster HMS Nova?",
    answer:
      "HMS-systemet koster 300 kr/mnd eks. mva per bedrift, med ubegrenset antall brukere. Konsulentens arbeid og sertifisørens honorar avtales separat. HMS Nova oppgir ikke pris på Stiftelsens eller sertifisørens gebyrer.",
  },
];

const STEPS = [
  {
    title: "Send skjemaet",
    text: "Fortell om bedriften, eller at du er konsulent. Forespørselen merkes Miljøfyrtårn.",
  },
  {
    title: "Konsulenten tar kontakt",
    text: "Vi avklarer hvilke kriterier som gjelder, og hva som allerede er dokumentert i driften.",
  },
  {
    title: "Kriteriene følges i HMS Nova",
    text: "Status, frist og ansvar ligger på samme sted som resten av HMS-arbeidet. Mindre leting i mapper.",
  },
  {
    title: "Sertifisøren verifiserer",
    text: "Når grunnlaget er klart, er det sertifisøren som avgjør om virksomheten blir Miljøfyrtårn.",
  },
];

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQS.map((faq) => ({
    "@type": "Question",
    name: faq.question,
    acceptedAnswer: { "@type": "Answer", text: faq.answer },
  })),
};

const serviceSchema = {
  "@context": "https://schema.org",
  "@type": "Service",
  name: "Miljøfyrtårn-verktøy i HMS Nova",
  serviceType: "Verktøy for Miljøfyrtårn-felleskriterier",
  url: getCanonicalUrl(PATH),
  description: DESCRIPTION,
  areaServed: { "@type": "Country", name: "Norway" },
  provider: {
    "@type": "Organization",
    name: SITE_CONFIG.name,
    url: SITE_CONFIG.url,
    email: SITE_CONFIG.contactEmail,
  },
};

export default function MiljofyrtarnPage() {
  return (
    <div>
      <MultipleStructuredData
        dataArray={[
          getBreadcrumbSchema([
            { name: "Hjem", url: "/" },
            { name: "Miljøfyrtårn", url: PATH },
          ]),
          serviceSchema,
          faqSchema,
        ]}
      />

      <section className="container mx-auto px-4 pb-8 pt-10 lg:pt-16">
        <p className="text-sm text-[#46534D]">
          <Link href="/" className="hover:text-[#0F1C17]">
            Hjem
          </Link>
          <span aria-hidden="true"> / </span>
          <span className="text-[#0F1C17]">Miljøfyrtårn</span>
        </p>
        <div className="mt-6 max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-wide text-[#0B6E4F]">Miljøfyrtårn</p>
          <h1 className="mt-3 font-[family-name:var(--font-display)] text-4xl font-extrabold leading-[1.05] tracking-[-0.03em] text-[#0F1C17] sm:text-5xl">
            Kom fortere i mål med kriteriene
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-[#46534D]">
            HMS Nova gir bedriften og konsulenten ett sted å følge felleskriteriene. Dere ser hva som er dokumentert, hvem som eier punktet, og hva som gjenstår før sertifisøren kommer.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a
              href="#kontakt"
              className="inline-flex h-12 items-center justify-center rounded-full bg-[#0B6E4F] px-6 text-sm font-semibold text-white hover:bg-[#095c42]"
            >
              Be konsulenten ta kontakt
            </a>
            <Link
              href="/priser"
              className="inline-flex h-12 items-center justify-center rounded-full border border-[#0F1C17] bg-transparent px-6 text-sm font-semibold text-[#0F1C17] hover:bg-white"
            >
              Se pris på HMS-systemet
            </Link>
          </div>
        </div>
      </section>

      <section className="container mx-auto grid gap-4 px-4 py-8 md:grid-cols-2">
        <article className="rounded-3xl border border-[#E2E1DA] bg-white p-6 sm:p-8">
          <h2 className="font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-tight">Hva Miljøfyrtårn er</h2>
          <p className="mt-3 leading-relaxed text-[#46534D]">
            Ordningen eies av Stiftelsen Miljøfyrtårn. Alle virksomheter sertifiseres etter felleskriterier. Mange får i tillegg bransjekriterier som dekker de vesentlige miljøpåvirkningene. Sertifikatet gjelder i tre år, og klima- og miljødata for fjoråret skal inn innen 1. april.
          </p>
          <p className="mt-3 leading-relaxed text-[#46534D]">
            Stiftelsen oppgir at en enkeltvirksomhet i snitt bruker rundt tre måneder. Tiden avhenger av hvor mye som allerede er på plass, og hvilke bransjekriterier som gjelder. HMS Nova oppgir ikke en egen garantert tid.
          </p>
        </article>
        <article className="rounded-3xl border border-[#E2E1DA] bg-white p-6 sm:p-8">
          <h2 className="font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-tight">Hva HMS Nova gjør</h2>
          <p className="mt-3 leading-relaxed text-[#46534D]">
            Verktøyet er laget for begge sider av bordet. Bedriften samler dokumentasjon der HMS-arbeidet allerede ligger. Konsulenten ser status per kriterium, i stedet for å jakte på filer.
          </p>
          <p className="mt-3 leading-relaxed text-[#46534D]">
            Felleskriteriene for privat og statlig ligger inne, med kriterie-ID. Den offisielle ordlyden og bransjekriteriene ligger i LUMA. HMS Nova erstatter ikke LUMA, og vi er ikke sertifisør.
          </p>
        </article>
      </section>

      <section className="container mx-auto px-4 py-8">
        <h2 className="font-[family-name:var(--font-display)] text-3xl font-extrabold tracking-tight">Felleskriteriene i verktøyet</h2>
        <p className="mt-3 max-w-2xl text-[#46534D]">
          Hvert punkt kan stå som ikke startet, pågår, dokumentert eller ikke relevant. Kommentar og frist følger med.
        </p>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ECO_LIGHTHOUSE_THEMES.map((theme) => (
            <li key={theme} className="rounded-2xl border border-[#E2E1DA] bg-white p-4">
              <h3 className="font-semibold text-[#0F1C17]">{ECO_THEME_LABELS[theme]}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#46534D]">{THEME_TEXT[theme]}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="container mx-auto px-4 py-8">
        <h2 className="font-[family-name:var(--font-display)] text-3xl font-extrabold tracking-tight">Slik kommer dere videre</h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-2">
          {STEPS.map((step, index) => (
            <li key={step.title} className="rounded-3xl border border-[#E2E1DA] bg-white p-6">
              <p className="text-sm font-semibold text-[#0B6E4F]">Steg {index + 1}</p>
              <h3 className="mt-1 text-lg font-semibold">{step.title}</h3>
              <p className="mt-2 text-[#46534D]">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="kontakt" className="container mx-auto scroll-mt-24 px-4 py-10">
        <div className="mx-auto max-w-3xl">
          <h2 className="font-[family-name:var(--font-display)] text-3xl font-extrabold tracking-tight">Be om kontakt</h2>
          <p className="mt-3 text-[#46534D]">
            Skjemaet er eget for Miljøfyrtårn. Det sendes til post@hmsnova.no og merkes Miljøfyrtårn, så henvendelsen ikke blandes med vanlig support. En konsulent tar kontakt.
          </p>
          <div className="mt-6">
            <MiljofyrtarnLeadForm />
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-10">
        <h2 className="font-[family-name:var(--font-display)] text-3xl font-extrabold tracking-tight">Ofte stilte spørsmål</h2>
        <div className="mt-6 max-w-3xl space-y-4">
          {FAQS.map((faq) => (
            <article key={faq.question} className="rounded-3xl border border-[#E2E1DA] bg-white p-6">
              <h3 className="text-lg font-semibold">{faq.question}</h3>
              <p className="mt-2 leading-relaxed text-[#46534D]">{faq.answer}</p>
            </article>
          ))}
        </div>
        <p className="mt-8 text-sm text-[#46534D]">
          Les også om{" "}
          <Link href="/hms-system" className="font-medium text-[#0B6E4F] underline">
            HMS-systemet
          </Link>{" "}
          og{" "}
          <Link href="/priser" className="font-medium text-[#0B6E4F] underline">
            prisen
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
