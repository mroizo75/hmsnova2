import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RegisterDialog } from "@/components/register-dialog";
import { MultipleStructuredData } from "@/components/seo/structured-data";
import {
  BRANSJE_PUBLIC_DATA,
  MODULE_DESCRIPTIONS,
  getAllBransjeSlugs,
  getBransjeBySlug,
} from "@/lib/bransje-public-data";
import {
  ROBOTS_CONFIG,
  SITE_CONFIG,
  getBreadcrumbSchema,
  getCanonicalUrl,
  getOpenGraphDefaults,
  getTwitterDefaults,
} from "@/lib/seo-config";

interface PageProps {
  params: Promise<{ slug: string }>;
}

const CORE = [
  { name: "Avvik", href: "/hms-system/avvikshandtering" },
  { name: "Risikovurdering", href: "/hms-system/risikovurdering" },
  { name: "HMS-håndbok", href: "/hms-handbok" },
  { name: "Vernerunde", href: "/hms-system/vernerunde" },
];

const GENERIC_WORDS = new Set([
  "arbeid",
  "arbeidet",
  "ansvarlig",
  "ansatt",
  "ansatte",
  "etter",
  "dette",
  "systemet",
  "frist",
  "bedriften",
  "skriver",
  "ligger",
  "viser",
  "før",
  "godkjenning",
]);

function topicWords(value: string): string[] {
  return value
    .toLowerCase()
    .split(/[^a-z0-9æøå]+/)
    .filter((word) => word.length >= 5 && !GENERIC_WORDS.has(word));
}

function overlaps(value: string, texts: string[]): boolean {
  const haystack = texts.join(" ").toLowerCase();
  return topicWords(value).some((word) => haystack.includes(word));
}

function namedIn(name: string, texts: string[]): boolean {
  const haystack = texts.join(" ").toLowerCase();
  const token = name.toLowerCase().split("/")[0].replace(/\(.*\)/, "").trim();
  return token.length >= 3 && haystack.includes(token);
}

export async function generateStaticParams() {
  return getAllBransjeSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const bransje = getBransjeBySlug(slug);
  if (!bransje) return {};

  const title = `HMS-system for ${bransje.label}`;
  const description = bransje.heroDescription;

  return {
    title,
    description,
    keywords: [
      `hms system ${bransje.label.toLowerCase()}`,
      `hms ${bransje.label.toLowerCase()}`,
      `internkontroll ${bransje.label.toLowerCase()}`,
    ].join(", "),
    alternates: { canonical: getCanonicalUrl(`/bransjer/${slug}`) },
    robots: ROBOTS_CONFIG,
    openGraph: getOpenGraphDefaults(title, description, `/bransjer/${slug}`),
    twitter: getTwitterDefaults(title, description),
  };
}

export default async function BransjeSlugPage({ params }: PageProps) {
  const { slug } = await params;
  const bransje = getBransjeBySlug(slug);
  if (!bransje) notFound();

  const index = BRANSJE_PUBLIC_DATA.findIndex((item) => item.slug === slug);
  const related = [1, 2, 3, 4].map(
    (step) => BRANSJE_PUBLIC_DATA[(index + step) % BRANSJE_PUBLIC_DATA.length],
  );

  const said = [
    bransje.heroTitle,
    ...bransje.legalRefs.flatMap((ref) => [ref.law, ref.description]),
    ...bransje.scenarios.flatMap((scenario) => [scenario.title, scenario.description]),
  ];
  const usps = bransje.usps.filter((point) => !overlaps(point, said));
  const saidWithUsps = [...said, ...usps];
  const extraModules = bransje.extraModulePaths
    .map((path) => MODULE_DESCRIPTIONS[path])
    .filter((mod) => mod !== undefined)
    .filter(
      (mod) =>
        !namedIn(mod.shortName, saidWithUsps) &&
        !namedIn(mod.name, saidWithUsps) &&
        !overlaps(mod.name, saidWithUsps),
    );

  const path = `/bransjer/${slug}`;
  const title = `HMS-system for ${bransje.label}`;

  const structuredData = [
    getBreadcrumbSchema([
      { name: "Hjem", url: "/" },
      { name: "Bransjer", url: "/bransjer" },
      { name: bransje.label, url: path },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: `${title} | HMS Nova`,
      description: bransje.heroDescription,
      url: `${SITE_CONFIG.url}${path}`,
      inLanguage: "nb-NO",
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: bransje.faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: { "@type": "Answer", text: faq.answer },
      })),
    },
  ];

  return (
    <>
      <MultipleStructuredData dataArray={structuredData} />

      <section className="container mx-auto px-4 py-16 lg:py-24">
        <p className="text-sm text-[#46534D]">
          <Link href="/" className="hover:text-[#0B6E4F]">Hjem</Link>
          <span className="mx-2">/</span>
          <Link href="/bransjer" className="hover:text-[#0B6E4F]">Bransjer</Link>
          <span className="mx-2">/</span>
          {bransje.label}
        </p>
        <h1 className="mt-4 max-w-3xl text-[40px] font-extrabold leading-[1.05] lg:text-[56px]">
          {title}. <span className="text-[#0B6E4F]">{bransje.heroTitle}</span>
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[#46534D]">
          {bransje.description}. Prisen er 300 kr/mnd eks. mva, uansett bransje.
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

      <section className="container mx-auto px-4 pb-8">
        <h2 className="max-w-xl text-[32px] font-extrabold leading-tight">Det som gjelder for {bransje.label.toLowerCase()}</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {bransje.legalRefs.map((ref) => (
            <article key={ref.law} className="rounded-3xl bg-white p-6">
              <h3 className="text-lg font-bold">{ref.law}</h3>
              <p className="mt-2 leading-relaxed text-[#46534D]">{ref.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="container mx-auto px-4 py-12">
        <h2 className="max-w-xl text-[32px] font-extrabold leading-tight">Slik brukes det</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {bransje.scenarios.map((scenario, scenarioIndex) => (
            <li key={scenario.title} className="rounded-3xl bg-white p-6">
              <p className="text-sm font-semibold text-[#0B6E4F]">Steg {scenarioIndex + 1}</p>
              <h3 className="mt-2 text-xl font-bold">{scenario.title}</h3>
              <p className="mt-2 leading-relaxed text-[#46534D]">{scenario.description}</p>
            </li>
          ))}
        </ol>
      </section>

      {(usps.length > 0 || extraModules.length > 0) && (
        <section className="container mx-auto px-4 py-8">
          <h2 className="max-w-xl text-[32px] font-extrabold leading-tight">Det som følger med denne bransjen</h2>
          {usps.length > 0 && (
            <ul className="mt-8 grid gap-4 md:grid-cols-2">
              {usps.map((point) => (
                <li key={point} className="rounded-3xl bg-white p-6 leading-relaxed">{point}</li>
              ))}
            </ul>
          )}
          {extraModules.length > 0 && (
            <div className={`grid gap-4 md:grid-cols-2 ${usps.length > 0 ? "mt-4" : "mt-8"}`}>
              {extraModules.map((mod) => (
                <article key={mod.path} className="rounded-3xl bg-white p-6">
                  <h3 className="text-lg font-bold">{mod.name}</h3>
                  <p className="mt-2 leading-relaxed text-[#46534D]">{mod.description}</p>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="container mx-auto px-4 py-12">
        <h2 className="max-w-xl text-[32px] font-extrabold leading-tight">Samme kjerne i alle bransjer</h2>
        <p className="mt-4 max-w-2xl leading-relaxed text-[#46534D]">
          Håndbok, avvik, risiko, rutiner, vernerunde, opplæring, brannøvelse og årlig plan følger med uansett.
          Veiviseren legger inn lovene og standardteksten for bransjen. De fleste er ferdige på 1–2 timer.
        </p>
        <ul className="mt-6 flex flex-wrap gap-2">
          {CORE.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="inline-flex rounded-full bg-white px-4 py-2 text-sm font-semibold hover:text-[#0B6E4F]">
                {item.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="container mx-auto px-4 py-8">
        <h2 className="max-w-xl text-[32px] font-extrabold leading-tight">Spørsmål om {bransje.label.toLowerCase()}</h2>
        <div className="mt-8 grid gap-4">
          {bransje.faqs.map((faq) => (
            <article key={faq.question} className="rounded-3xl bg-white p-6">
              <h3 className="text-lg font-bold">{faq.question}</h3>
              <p className="mt-2 leading-relaxed text-[#46534D]">{faq.answer}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="container mx-auto px-4 py-12">
        <h2 className="text-2xl font-extrabold">Andre bransjer</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {related.map((item) => (
            <li key={item.slug}>
              <Link href={`/bransjer/${item.slug}`} className="block h-full rounded-3xl bg-white p-5 hover:text-[#0B6E4F]">
                <p className="font-bold">{item.label}</p>
                <p className="mt-2 text-sm leading-relaxed text-[#46534D]">{item.description}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="container mx-auto px-4 py-16">
        <div className="max-w-3xl rounded-3xl bg-[#0F1C17] p-8 text-white md:p-12">
          <h2 className="text-3xl font-extrabold">300 kr/mnd eks. mva</h2>
          <p className="mt-4 text-lg text-white/80">
            Ubegrenset antall brukere. 14 dagers angrefrist, deretter 12 måneders binding og 3 måneders oppsigelse.
          </p>
          <div className="mt-8">
            <RegisterDialog>
              <button type="button" className="h-12 rounded-full bg-white px-6 font-semibold text-[#0F1C17]">
                Registrer bedrift
              </button>
            </RegisterDialog>
          </div>
        </div>
      </section>
    </>
  );
}
