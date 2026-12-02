import type { Metadata } from "next";
import { SITE_CONFIG } from "@/lib/seo-config";
import { PLAN_PRICES } from "@/features/hms-tavle/lib/tavle-plan-limits";

const title = "HMS-tavle for byggherre og arbeidsplass";
const description =
  "Digital HMS-tavle med HMS-plan, QR og mannskapsliste. For byggherre er SHA etter byggherreforskriften § 7 og § 8 grunnlaget. Også for industri, lager, verksted og eiendom.";
const url = `${SITE_CONFIG.url}/digital-hms-tavle`;

export const metadata: Metadata = {
  title,
  description,
  keywords: [
    "digital hms tavle",
    "hms tavle byggeplass",
    "hms plan byggeplass",
    "sha plan",
    "elektronisk mannskapsliste",
    "hms tavle industri",
  ],
  alternates: { canonical: url },
  openGraph: {
    title,
    description,
    url,
    type: "website",
    locale: SITE_CONFIG.locale,
    siteName: SITE_CONFIG.name,
  },
  twitter: { card: "summary_large_image", title, description },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      name: "Digital HMS Tavle",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description,
      url,
      provider: { "@type": "Organization", name: SITE_CONFIG.name, url: SITE_CONFIG.url },
      offers: {
        "@type": "Offer",
        price: String(PLAN_PRICES.ENKEL),
        priceCurrency: "NOK",
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: String(PLAN_PRICES.ENKEL),
          priceCurrency: "NOK",
          unitText: "MONTH",
        },
      },
      audience: {
        "@type": "Audience",
        audienceType:
          "Byggherre, industri, lager, verksted og eiendom",
      },
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "Trenger vi et HMS Nova-abonnement?",
          acceptedAnswer: {
            "@type": "Answer",
            text: `Nei. Digital HMS Tavle kan kjøpes som selvstendig produkt per lokasjon eller prosjekt fra kr ${PLAN_PRICES.ENKEL} per måned. Eksisterende HMS Nova-kunder aktiverer det som tillegg fra kr ${PLAN_PRICES.ADDON} per måned.`,
          },
        },
        {
          "@type": "Question",
          name: "Hvem er tavlen laget for?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Byggherre på prosjekt, og faste arbeidsplasser som industri, lager, verksted og eiendom. Der har folk nytte av å se HMS-planen, beredskap og avvik uten å logge inn.",
          },
        },
        {
          "@type": "Question",
          name: "Hvilke lovkrav støttes?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Tavlen viser og dokumenterer. Den skriver ikke planen. På byggeplassen henger HMS-planen, med SHA etter byggherreforskriften § 7 og § 8 som grunnlag. Forhåndsmeldingen skal stå synlig (§ 10). Oversiktslisten føres elektronisk med navn, fødselsdato, arbeidsgiver og HMS-kortnummer (§ 15 bokstav e). Ansatte og verneombud skal ha informasjonen (§ 19). På andre arbeidsplasser er grunnlaget internkontrollforskriften § 5 og arbeidsmiljøloven § 3-1.",
          },
        },
      ],
    },
  ],
};

export default function DigitalHmsTavleLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {children}
    </>
  );
}
