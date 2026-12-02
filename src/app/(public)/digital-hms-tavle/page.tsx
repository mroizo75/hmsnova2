"use client";

import Link from "next/link";
import Image from "next/image";
import {
  Monitor,
  QrCode,
  Users,
  FileText,
  AlertTriangle,
  Shield,
  Building2,
  CheckCircle2,
  Cloud,
  Smartphone,
  LayoutGrid,
  Link as LinkIcon,
  ClipboardList,
  Thermometer,
  BarChart2,
  HardHat,
} from "lucide-react";
import { useState } from "react";
import { PLAN_PRICES, PLAN_LABELS } from "@/features/hms-tavle/lib/tavle-plan-limits";

/* ─── Steg-sekvens ─── */
const STEPS = [
  {
    nr: 1,
    icon: Building2,
    title: "Registrer bedriften",
    desc: "Opprett konto på 2 minutter med org.nr.-oppslag mot Brreg. Velg plan og prosjektvarighet.",
    color: "bg-blue-100 text-blue-700",
  },
  {
    nr: 2,
    icon: LayoutGrid,
    title: "Bygg tavlen din",
    desc: "Velg hvilke seksjoner som skal vises: HMS-plan, mannskap, avvik, beredskap, dokumenter og mer.",
    color: "bg-indigo-100 text-indigo-700",
  },
  {
    nr: 3,
    icon: QrCode,
    title: "Del QR-koden",
    desc: "Heng opp QR-koden på byggeplassen. Mannskapet skanner og ser tavlen direkte – uten innlogging.",
    color: "bg-violet-100 text-violet-700",
  },
  {
    nr: 4,
    icon: Monitor,
    title: "Kiosk på storskjerm",
    desc: "Koble til en skjerm i brakkeriggen. Tavlen roterer automatisk mellom seksjonene i fullskjerm.",
    color: "bg-purple-100 text-purple-700",
  },
  {
    nr: 5,
    icon: Users,
    title: "UE-portal for underentreprenører",
    desc: "UE-er sender avvik, RUH og SJA direkte via portalen – uten eget HMS-system.",
    color: "bg-fuchsia-100 text-fuchsia-700",
  },
];

/* ─── Seksjon-typer ─── */
const SECTION_TYPES = [
  { icon: Shield, label: "Kontaktinfo og beredskap", desc: "Verneombud, nødetater og ansvarlige" },
  { icon: FileText, label: "HMS-plan", desc: "Planen som henger på plassen. For bygg er grunnlaget SHA etter byggherreforskriften § 7 og § 8." },
  { icon: Users, label: "Oversiktsliste", desc: "QR-innsjekk med navn, fødselsdato, arbeidsgiver og HMS-kort (§ 15)" },
  { icon: AlertTriangle, label: "Avvik og RUH", desc: "Live-statistikk fra systemet" },
  { icon: ClipboardList, label: "SJA-oversikt", desc: "Aktive sikker jobb-analyser" },
  { icon: LinkIcon, label: "Dokumenthub", desc: "Excel, PDF, egne systemer" },
  { icon: Thermometer, label: "Lokal værvarsling", desc: "Værmelding fra MET Norway for byggeplassen" },
  { icon: HardHat, label: "Lovkrav-sjekkliste", desc: "HMS-plan, SHA (§ 7 og § 8), forhåndsmelding (§ 10) og oversiktsliste (§ 15)" },
  { icon: BarChart2, label: "KPI-dashboard", desc: "Nøkkeltall og trender" },
  { icon: Cloud, label: "Beredskapsplan", desc: "Manuell eller hentet fra HMS Nova" },
];

/* ─── Bransjer ─── */
const BRANSJER = [
  { emoji: "🏗️", label: "Byggherre og prosjekt", desc: "HMS-planen på plassen, med SHA som grunnlag. Oversiktsliste, forhåndsmelding og avvik fra underentreprenører." },
  { emoji: "🏭", label: "Industri og produksjon", desc: "HMS-plan, beredskap, avvik og vernerunde synlig der skiftet starter." },
  { emoji: "📦", label: "Lager og logistikk", desc: "Instrukser, beredskap og avvik på tavlen i lageret." },
  { emoji: "🔧", label: "Verksted", desc: "SJA, vernerunde og beredskap samlet på ett sted." },
  { emoji: "🏢", label: "Eiendom og drift", desc: "Én tavle per bygg, med kontakt, beredskap og driftsavvik." },
];

/* ─── Hvem passer det for ─── */
const TARGETS = [
  { icon: Building2, title: "Byggherre", desc: "HMS-planen henger på plassen. SHA etter byggherreforskriften § 7 og § 8 er grunnlaget. En tavle per prosjekt." },
  { icon: HardHat, title: "Underentreprenører", desc: "Send inn avvik og SJA via portal – uten eget system." },
  { icon: Shield, title: "Verneombud og HMS-ledere", desc: "Full oversikt over status, avvik og mannskap i sanntid." },
  { icon: Smartphone, title: "Eksisterende HMS Nova-kunder", desc: "Aktiver som tilleggsmodul (kr 290/mnd). All data hentet live." },
];

/* ─── FAQ ─── */
const FAQ = [
  {
    q: "Trenger vi et HMS Nova-abonnement?",
    a: "Nei. Digital HMS Tavle kan kjøpes som et selvstendig produkt per lokasjon eller prosjekt. Eksisterende HMS Nova-kunder kan aktivere det som et tillegg.",
  },
  {
    q: "Hvem er tavlen laget for?",
    a: "Byggherre på prosjekt, og faste arbeidsplasser som industri, lager, verksted og eiendom. Der har folk nytte av å se HMS-planen, beredskap og avvik uten å logge inn. Virksomheten er selv ansvarlig for at innholdet er riktig.",
  },
  {
    q: "Hvilke lovkrav støttes?",
    a: "Tavlen viser og dokumenterer. Den skriver ikke planen. På byggeplassen henger HMS-planen, med SHA etter byggherreforskriften § 7 og § 8 som grunnlag. Forhåndsmeldingen skal stå synlig (§ 10). Oversiktslisten føres elektronisk med navn, fødselsdato, arbeidsgiver og HMS-kortnummer (§ 15 bokstav e). Ansatte og verneombud skal ha informasjonen (§ 19). På andre arbeidsplasser er grunnlaget internkontrollforskriften § 5 og arbeidsmiljøloven § 3-1. Personopplysninger i mannskapslisten behandles etter GDPR artikkel 5, 6 og 9.",
  },
  {
    q: "Hva skjer med dataene etter prosjektet er ferdig?",
    a: "Dataene beholdes i 90 dager etter abonnementet utløper. Du kan eksportere alt som PDF eller CSV.",
  },
  {
    q: "Kan vi ha tavlen på flere lokasjoner?",
    a: "Standard-planen gir 3 tavler, Avansert gir ubegrenset. Enkel er for én lokasjon.",
  },
  {
    q: "Fungerer det på storskjerm/TV?",
    a: "Ja. Avansert-plan inkluderer kiosk-modus med automatisk rotasjon mellom seksjoner – optimalisert for store skjermer og velkomstskjermer.",
  },
  {
    q: "Kan vi bruke tavlen uten internett?",
    a: "Tavlen krever internettilgang for å hente live-data og værvarsling. Den kan vises på alle enheter med nettleser – PC, nettbrett, TV eller storskjerm.",
  },
];

/* ─── Prisplaner ─── */
const PLANS = [
  {
    key: "ENKEL",
    highlight: false,
    badge: null,
    features: [
      "1 digital tavle",
      "Kontaktinfo og beredskap",
      "HMS-plan som lenke",
      "Dokumenthub (Excel, PDF)",
      "QR-tilgang for mannskap",
      "Offentlig tilgangslenke",
    ],
    missing: ["QR-innsjekk (§ 15)", "UE-portal", "Kiosk-modus"],
  },
  {
    key: "STANDARD",
    highlight: true,
    badge: "Mest populær",
    features: [
      "3 digitale tavler",
      "Alt i Enkel",
      "QR-innsjekk av mannskap (§ 15)",
      "UE-portal (avvik, RUH, SJA)",
      "UE melder avvik, RUH og SJA direkte",
      "Mannskapsliste live + avviksstatistikk",
      "Lokal værvarsling",
    ],
    missing: ["Kiosk-modus storskjerm", "KPI-dashboard"],
  },
  {
    key: "AVANSERT",
    highlight: false,
    badge: "Komplett",
    features: [
      "Ubegrenset antall tavler",
      "Alt i Standard",
      "Kiosk-modus (auto-rotasjon)",
      "Lovkrav-sjekkliste (§ 7+8, § 10, § 15)",
      "KPI-dashboard",
    ],
    missing: [],
  },
];

const SCREENSHOTS = [
  {
    src: "/images/hms-tavle-dashboard.png",
    alt: "HMS-tavle, oversikt over HMS-plan, mannskap, avvik og vær",
    title: "Oversikt",
    text: "HMS-plan, mannskap, avvik, dokumenter og vær på ett sted.",
  },
  {
    src: "/images/hms-tavle-kiosk.png",
    alt: "HMS-tavle i kioskmodus på storskjerm",
    title: "Kiosk på storskjerm",
    text: "Tavlen roterer mellom seksjonene. Følger med i Avansert.",
  },
  {
    src: "/images/hms-tavle-innsjekk.png",
    alt: "QR-innsjekk på mobil etter byggherreforskriften § 15",
    title: "QR-innsjekk",
    text: "Mannskapet skanner og sjekker inn. Oversiktslisten føres etter byggherreforskriften § 15.",
  },
];

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <article className="rounded-3xl bg-white p-6">
      <button type="button" className="w-full text-left text-lg font-bold" onClick={() => setOpen(!open)} aria-expanded={open}>
        {q}
      </button>
      {open ? <p className="mt-2 leading-relaxed text-[#46534D]">{a}</p> : null}
    </article>
  );
}

export default function DigitalHmsTavlePage() {
  return (
    <>
      <section className="container mx-auto px-4 py-16 lg:py-24">
        <p className="text-sm text-[#46534D]">
          <Link href="/" className="hover:text-[#0B6E4F]">Hjem</Link>
          <span className="mx-2">/</span>
          HMS-tavle
        </p>
        <h1 className="mt-4 max-w-3xl text-[40px] font-extrabold leading-[1.05] lg:text-[56px]">
          HMS-tavle. <span className="text-[#0B6E4F]">HMS-planen på plassen.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[#46534D]">
          For byggherren heter det HMS-plan. Grunnlaget er SHA etter byggherreforskriften § 7 og § 8.
          Samme tavle brukes i industri, lager, verksted og eiendom. Fra kr {PLAN_PRICES.ENKEL}/mnd, uten HMS Nova-abonnement.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href="/tavle-registrering" className="inline-flex h-12 items-center justify-center rounded-full bg-[#0B6E4F] px-6 font-semibold text-white">
            Bestill nå
          </Link>
          <a href="#slik-ser-det-ut" className="inline-flex h-12 items-center justify-center rounded-full border border-[#D5D4CC] bg-transparent px-6 font-semibold text-[#0F1C17]">
            Se bildene
          </a>
        </div>
      </section>

      <section className="container mx-auto px-4 pb-8">
        <div className="overflow-hidden rounded-3xl">
          <Image
            src="/images/hms-tavle-hero.png"
            alt="Byggarbeider med HMS-tavle på nettbrett"
            width={1600}
            height={900}
            priority
            className="h-[min(70vh,640px)] w-full object-cover"
          />
        </div>
      </section>

      <section className="container mx-auto px-4 py-8">
        <h2 className="max-w-xl text-[32px] font-extrabold leading-tight">Det tavlen skal kunne vise</h2>
        <ul className="mt-6 flex flex-wrap gap-2">
          {[
            "HMS-plan på plassen",
            "Byggherreforskriften § 7 og § 8, SHA som grunnlag",
            "§ 10, forhåndsmelding",
            "§ 15, elektronisk oversiktsliste",
            "§ 19, informasjon til ansatte og verneombud",
            "IK-HMS § 5 og AML § 3-1",
            "GDPR artikkel 5, 6 og 9",
          ].map((item) => (
            <li key={item} className="rounded-full bg-white px-4 py-2 text-sm font-medium">{item}</li>
          ))}
        </ul>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#46534D]">
          Tavlen viser og dokumenterer. Virksomheten er selv ansvarlig for at innholdet er korrekt og oppdatert.
        </p>
      </section>

      <section id="slik-ser-det-ut" className="container mx-auto px-4 py-12">
        <h2 className="max-w-xl text-[32px] font-extrabold leading-tight">Slik ser tavlen ut</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {SCREENSHOTS.map((shot) => (
            <article key={shot.src} className="overflow-hidden rounded-3xl bg-white">
              <Image src={shot.src} alt={shot.alt} width={800} height={500} className="h-56 w-full object-cover" />
              <div className="p-6">
                <h3 className="text-xl font-bold">{shot.title}</h3>
                <p className="mt-2 leading-relaxed text-[#46534D]">{shot.text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section id="slik-virker-det" className="container mx-auto px-4 py-8">
        <h2 className="max-w-xl text-[32px] font-extrabold leading-tight">Slik kommer tavlen opp</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-2">
          {STEPS.map((step) => (
            <li key={step.nr} className="rounded-3xl bg-white p-6">
              <p className="text-sm font-semibold text-[#0B6E4F]">Steg {step.nr}</p>
              <h3 className="mt-2 text-xl font-bold">{step.title}</h3>
              <p className="mt-2 leading-relaxed text-[#46534D]">{step.desc}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="container mx-auto px-4 py-12">
        <h2 className="max-w-xl text-[32px] font-extrabold leading-tight">Seksjonene dere velger selv</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SECTION_TYPES.map((section) => (
            <article key={section.label} className="rounded-3xl bg-white p-6">
              <h3 className="text-lg font-bold">{section.label}</h3>
              <p className="mt-2 leading-relaxed text-[#46534D]">{section.desc}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="container mx-auto px-4 py-12">
        <h2 className="max-w-xl text-[32px] font-extrabold leading-tight">Alene, eller koblet til HMS Nova</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <article className="rounded-3xl bg-white p-6">
            <h3 className="text-xl font-bold">For seg selv</h3>
            <ul className="mt-4 space-y-2 text-[#46534D]">
              {["HMS-plan som lenke", "Kontaktpersoner", "Beredskapsplan", "Dokumenter og lenker", "Fremmøte via QR"].map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </article>
          <article className="rounded-3xl bg-white p-6">
            <h3 className="text-xl font-bold">Tillegg for HMS Nova-kunder</h3>
            <p className="mt-2 text-sm font-semibold text-[#0B6E4F]">kr {PLAN_PRICES.ADDON}/mnd</p>
            <ul className="mt-4 space-y-2 text-[#46534D]">
              {["Avvik og RUH hentes inn", "SJA-oversikt", "Mannskap fra prosjektet", "Status på HMS-planen", "Tiltak og statistikk"].map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <Link href="/dashboard/hms-tavle" className="mt-5 inline-block text-sm font-semibold text-[#0B6E4F]">
              Aktiver i systemet
            </Link>
          </article>
        </div>
      </section>

      <section className="container mx-auto px-4 py-8">
        <h2 className="max-w-xl text-[32px] font-extrabold leading-tight">Der tavlen har nytte</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {BRANSJER.map((item) => (
            <article key={item.label} className="rounded-3xl bg-white p-6">
              <p className="text-2xl" aria-hidden="true">{item.emoji}</p>
              <h3 className="mt-3 text-lg font-bold">{item.label}</h3>
              <p className="mt-2 leading-relaxed text-[#46534D]">{item.desc}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="container mx-auto px-4 py-12">
        <h2 className="max-w-xl text-[32px] font-extrabold leading-tight">Hvem den er laget for</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {TARGETS.map((item) => (
            <article key={item.title} className="rounded-3xl bg-white p-6">
              <h3 className="text-lg font-bold">{item.title}</h3>
              <p className="mt-2 leading-relaxed text-[#46534D]">{item.desc}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="priser" className="container mx-auto px-4 py-8">
        <h2 className="max-w-xl text-[32px] font-extrabold leading-tight">Pris per tavle</h2>
        <p className="mt-4 max-w-2xl leading-relaxed text-[#46534D]">Varighet fra 1 til 24 måneder. Ingen binding etter at perioden er ute.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {PLANS.map((plan) => (
            <article key={plan.key} className={`flex flex-col rounded-3xl bg-white p-6 ${plan.highlight ? "ring-2 ring-[#0B6E4F]" : ""}`}>
              {plan.badge ? <p className="text-sm font-semibold text-[#0B6E4F]">{plan.badge}</p> : null}
              <h3 className="mt-2 text-xl font-bold">{PLAN_LABELS[plan.key as keyof typeof PLAN_LABELS]}</h3>
              <p className="mt-2 text-3xl font-extrabold">kr {PLAN_PRICES[plan.key as keyof typeof PLAN_PRICES]}<span className="text-base font-medium text-[#46534D]">/mnd</span></p>
              <ul className="mt-4 flex-1 space-y-2 text-sm leading-relaxed">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0B6E4F]" />{feature}</li>
                ))}
              </ul>
              <Link href={`/tavle-registrering?plan=${plan.key}`} className="mt-6 inline-flex h-12 items-center justify-center rounded-full bg-[#0B6E4F] px-6 font-semibold text-white">
                Bestill {PLAN_LABELS[plan.key as keyof typeof PLAN_LABELS]}
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="container mx-auto px-4 py-12">
        <h2 className="max-w-xl text-[32px] font-extrabold leading-tight">Spørsmål om tavlen</h2>
        <div className="mt-8 grid gap-4">
          {FAQ.map((item) => (
            <FaqItem key={item.q} q={item.q} a={item.a} />
          ))}
        </div>
      </section>

      <section className="container mx-auto px-4 py-16">
        <div className="max-w-3xl rounded-3xl bg-[#0F1C17] p-8 text-white md:p-12">
          <h2 className="text-3xl font-extrabold">Bestill tavlen</h2>
          <p className="mt-4 text-lg text-white">Fra kr {PLAN_PRICES.ENKEL}/mnd. HMS Nova-kunder aktiverer den for kr {PLAN_PRICES.ADDON}/mnd.</p>
          <p className="mt-4 text-white">
            <a href="tel:+4791556931" className="underline underline-offset-4">91 55 69 31</a>
            <span className="mx-2">·</span>
            <span dangerouslySetInnerHTML={{ __html: '<!--email_off--><a class="underline underline-offset-4" href="mailto:hei@hmsnova.no">hei@hmsnova.no</a><!--/email_off-->' }} />
          </p>
          <div className="mt-8">
            <Link href="/tavle-registrering" className="inline-flex h-12 items-center rounded-full bg-white px-6 font-semibold text-[#0F1C17]">
              Gå til bestilling
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
