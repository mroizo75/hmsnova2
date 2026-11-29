import type { Metadata } from "next";
import Link from "next/link";
import { FAQSection } from "@/components/faq-section";
import { RegisterDialog } from "@/components/register-dialog";
import { MultipleStructuredData } from "@/components/seo/structured-data";
import {
  SITE_CONFIG,
  getBreadcrumbSchema,
  getCanonicalUrl,
  getOpenGraphDefaults,
  getTwitterDefaults,
  ROBOTS_CONFIG,
} from "@/lib/seo-config";

const PATH = "/integrasjoner";
const TITLE = "Integrasjoner";
const DESCRIPTION =
  "Tripletex tar imot godkjente timer, prosjekt og fakturagrunnlag fra HMS Nova. Ansatte kan importeres fra en PowerOffice-fil. Fiken-integrasjon kommer. Integrasjonene følger med i 300 kr/mnd eks. mva.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    "hms integrasjoner",
    "tripletex integrasjon",
    "timeføring tripletex",
    "poweroffice import ansatte",
    "fiken integrasjon",
    "hms tripletex",
  ].join(", "),
  alternates: { canonical: getCanonicalUrl(PATH) },
  robots: ROBOTS_CONFIG,
  openGraph: getOpenGraphDefaults(TITLE, DESCRIPTION, PATH),
  twitter: getTwitterDefaults(TITLE, DESCRIPTION),
};

const TRIPLETEX_STEPS = [
  {
    nr: "1",
    title: "Koble bedriften én gang",
    text: "Administrator limer inn Tripletex-nøkkelen i HMS Nova. Kunder, ansatte, aktiviteter og varer hentes inn.",
  },
  {
    nr: "2",
    title: "Opprett prosjekt i HMS Nova",
    text: "Prosjektet opprettes i Tripletex med kunde og prosjektnummer. Timer og varer føres på det samme prosjektet.",
  },
  {
    nr: "3",
    title: "Før timer, km og varer",
    text: "Ansatte registrerer ordinær tid, 50 % og 100 % overtid, kilometer, maskintimer og varer på prosjektet.",
  },
  {
    nr: "4",
    title: "Godkjenn i HMS Nova",
    text: "Når leder godkjenner, sendes timene og ordrelinjene til Tripletex. Dere fører det ikke på nytt.",
  },
];

const faqs = [
  {
    question: "Må vi overføre timer til Tripletex manuelt?",
    answer:
      "Nei. Ansatte fører timer i HMS Nova, og leder godkjenner der. Godkjente timer, kilometer, maskintimer og varer sendes til Tripletex av seg selv.",
  },
  {
    question: "Kan vi opprette prosjekt i HMS Nova og få dem i Tripletex?",
    answer:
      "Ja. Prosjekt opprettet i HMS Nova opprettes i Tripletex med kunde. Senere timeføring og varer knyttes til det samme prosjektet.",
  },
  {
    question: "Hva kan brukes som fakturagrunnlag?",
    answer:
      "Godkjente timer på prosjekt, kilometer, maskintimer og varer fra Tripletex-varekatalogen. Linjene blir ordre i Tripletex. Fakturaen opprettes usendt, og sendes fra Tripletex.",
  },
  {
    question: "Hvordan kommer ansatte fra PowerOffice inn?",
    answer:
      "Dere laster opp en fil eksportert fra PowerOffice. HMS Nova viser treffene, og dere bekrefter importen før ansatte lagres. Det er ikke en løpende synkronisering.",
  },
  {
    question: "Når kommer Fiken?",
    answer:
      "Fiken-integrasjonen er ikke klar ennå. Den kommer, og siden oppdateres når koblingen kan slås på. Inntil da er Tripletex den aktive regnskapskoblingen.",
  },
  {
    question: "Hva koster integrasjonene?",
    answer:
      "Tripletex-koblingen og filimporten følger med i 300 kr/mnd eks. mva. Ubegrenset antall brukere. Tripletex-abonnementet deres er eget.",
  },
];

export default function IntegrasjonerPage() {
  const structuredData = [
    getBreadcrumbSchema([
      { name: "Hjem", url: "/" },
      { name: "Integrasjoner", url: PATH },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: `${TITLE} | HMS Nova`,
      description: DESCRIPTION,
      url: `${SITE_CONFIG.url}${PATH}`,
      inLanguage: "nb-NO",
    },
  ];

  return (
    <>
      <MultipleStructuredData dataArray={structuredData} />
      <section className="container mx-auto px-4 py-16 lg:py-24">
        <p className="text-sm text-[#46534D]">
          <Link href="/" className="hover:text-[#0B6E4F]">
            Hjem
          </Link>
          <span className="mx-2">/</span>
          Integrasjoner
        </p>
        <h1 className="mt-4 max-w-3xl text-[40px] font-extrabold leading-[1.05] lg:text-[56px]">
          Integrasjoner. <span className="text-[#0B6E4F]">Tripletex tar imot det som er godkjent.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[#46534D]">
          HMS Nova er systemet dere jobber i. Tripletex får prosjekt, timer og fakturagrunnlag.
          Ansatte kan tas inn fra en PowerOffice-fil. Fiken-integrasjon kommer. Det som er klart, følger med i 300 kr/mnd eks. mva.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <RegisterDialog>
            <button type="button" className="h-12 rounded-full bg-[#0B6E4F] px-6 font-semibold text-white">
              Registrer bedrift
            </button>
          </RegisterDialog>
          <Link
            href="/priser"
            className="inline-flex h-12 items-center justify-center rounded-full border border-[#D5D4CC] bg-transparent px-6 font-semibold text-[#0F1C17]"
          >
            Se priser
          </Link>
        </div>
      </section>

      <section className="container mx-auto grid gap-4 px-4 pb-8 md:grid-cols-3">
        <article className="rounded-3xl bg-white p-7">
          <img src="/logoer/tripeltex-logo.png" alt="Tripletex" className="h-12 w-auto object-contain" />
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#0B6E4F]">Klar</p>
          <h2 className="mt-3 text-[28px] font-extrabold leading-tight">Timer, prosjekt og fakturagrunnlag</h2>
          <p className="mt-3 leading-relaxed text-[#46534D]">
            Godkjente timer, nye prosjekt, varer og kjøring går over som linjer. Fakturaen opprettes usendt i Tripletex og sendes derfra.
          </p>
        </article>
        <article className="rounded-3xl bg-white p-7">
          <img src="/logoer/PowerOffice%20logo-1.webp" alt="PowerOffice" className="h-16 w-auto max-w-full object-contain" />
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#0B6E4F]">Filimport</p>
          <h2 className="mt-3 text-[28px] font-extrabold leading-tight">Ansatte fra en fil</h2>
          <p className="mt-3 leading-relaxed text-[#46534D]">
            Eksporter ansatte fra PowerOffice og last opp filen. Dere ser treffene og bekrefter før noe lagres. Det er import, ikke en løpende kobling.
          </p>
        </article>
        <article className="rounded-3xl bg-white p-7">
          <img src="/logoer/fiken-hovedlogo3x.png" alt="Fiken" className="h-16 w-auto max-w-full object-contain" />
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#0B6E4F]">Kommer</p>
          <h2 className="mt-3 text-[28px] font-extrabold leading-tight">Fiken-integrasjon kommer</h2>
          <p className="mt-3 leading-relaxed text-[#46534D]">
            Koblingen mot Fiken er under arbeid. Den er ikke aktiv ennå, og siden sier ifra når den kan slås på.
          </p>
        </article>
      </section>

      <section className="container mx-auto px-4 py-12">
        <h2 className="max-w-xl text-[32px] font-extrabold leading-tight">Slik henger HMS Nova og Tripletex sammen</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-2">
          {TRIPLETEX_STEPS.map((step) => (
            <li key={step.nr} className="rounded-3xl bg-white p-6">
              <p className="text-sm font-semibold text-[#0B6E4F]">Steg {step.nr}</p>
              <h3 className="mt-2 text-xl font-bold">{step.title}</h3>
              <p className="mt-2 leading-relaxed text-[#46534D]">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="container mx-auto px-4 py-8">
        <div className="max-w-3xl rounded-3xl bg-[#0F1C17] p-8 text-white">
          <h2 className="text-[28px] font-extrabold">Inkludert i abonnementet</h2>
          <p className="mt-3 text-white/75">
            Tripletex-koblingen og filimporten koster ikke ekstra. 300 kr/mnd eks. mva per bedrift, ubegrenset antall brukere.
          </p>
          <ul className="mt-6 space-y-2 text-sm text-white/85">
            <li>Ordinær tid, 50 % og 100 % overtid på egne aktiviteter</li>
            <li>Kilometer, maskintimer og varer fra Tripletex-katalogen</li>
            <li>Usendt faktura klar til utsending fra Tripletex</li>
            <li>Ansatte fra PowerOffice-fil, CSV eller Excel, etter at dere bekrefter</li>
          </ul>
        </div>
      </section>

      <FAQSection
        faqs={faqs}
        title="Spørsmål om integrasjonene"
        description="Tripletex tar imot det som er godkjent. PowerOffice brukes til å hente inn ansatte fra fil."
      />
    </>
  );
}
