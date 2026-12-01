import type { Metadata } from "next";
import { getCanonicalUrl, getOpenGraphDefaults, getTwitterDefaults } from "@/lib/seo-config";

const title = "HMS-lover og regler";
const description =
  "Oversikt over arbeidsmiljøloven, internkontrollforskriften og de HMS-kravene arbeidsgiver må kjenne. HMS Nova følger disse kravene i systemet.";

export const metadata: Metadata = {
  title,
  description,
  keywords: [
    "hms lover",
    "hms lover og regler",
    "arbeidsmiljøloven",
    "internkontrollforskriften",
    "hms lovkrav",
  ],
  openGraph: getOpenGraphDefaults(title, description, "/hms-lover-regler"),
  twitter: getTwitterDefaults(title, description),
  robots: {
    index: true,
    follow: true,
  },
  alternates: {
    canonical: getCanonicalUrl("/hms-lover-regler"),
  },
};

export default function HMSLoverReglerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <main className="min-h-screen">{children}</main>
    </>
  );
}

