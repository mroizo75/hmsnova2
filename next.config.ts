import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      // Cloudflare R2 presigned URLs
      {
        protocol: "https",
        hostname: "*.r2.cloudflarestorage.com",
      },
      // Valgfritt: eget R2-domene om satt opp
      ...(process.env.NEXT_PUBLIC_R2_PUBLIC_URL
        ? [{ protocol: "https" as const, hostname: new URL(process.env.NEXT_PUBLIC_R2_PUBLIC_URL).hostname }]
        : []),
    ],
  },
  // jsPDF → fflate bruker dynamisk Worker-sti; Turbopack klarer ikke å bundle det. Last fra node_modules på serveren.
  serverExternalPackages: [
    "@adobe/pdfservices-node-sdk",
    "fflate",
    "file-type",
    "jspdf",
    "jspdf-autotable",
    "log4js",
  ],
  async redirects() {
    return [
      { source: "/gratis-hms-system", destination: "/registrer-bedrift", permanent: true },
      { source: "/gratis-hms-system/:path*", destination: "/registrer-bedrift", permanent: true },
      { source: "/komplett-pakke", destination: "/bedriftshelsetjeneste", permanent: true },
      {
        source: "/digital-hms-tavle-hotell",
        destination: "/digital-hms-tavle#gjesteservice",
        permanent: true,
      },
      { source: "/beste-hms-system-bygg", destination: "/bransjer/bygg-og-anlegg", permanent: true },
      { source: "/beste-hms-system-helse", destination: "/bransjer/helse-og-omsorg", permanent: true },
      { source: "/beste-hms-system-transport", destination: "/bransjer/transport-og-logistikk", permanent: true },
      { source: "/beste-hms-system-kontor", destination: "/bransjer/teknologi-og-it", permanent: true },
      { source: "/beste-hms-system-sma-bedrifter", destination: "/hms-system-for-sma-bedrifter", permanent: true },
      { source: "/anmeldelser", destination: "/", permanent: true },
      { source: "/beste-hms-system-iso-9001", destination: "/hms-system/iso-9001", permanent: true },
      { source: "/tripletex-integrasjon", destination: "/integrasjoner", permanent: true },
    ];
  },
  outputFileTracingExcludes: {
    "/*": ["**/node_modules/@swc/**", "**/storage/**"],
  },
  // Standalone-traceren utelater interne jsdom-filer (bl.a. webstorage/Storage-impl.js).
  // isomorphic-dompurify laster jsdom i felles server-chunk, også på sider som ikke sanitizer HTML.
  outputFileTracingIncludes: {
    "/*": ["./node_modules/jsdom/**/*"],
  },
  experimental: {
    staleTimes: {
      dynamic: 0,
      static: 180,
    },
    serverActions: {
      bodySizeLimit: "50mb",
    },
    // Avvik med mobilbilder går gjennom proxy.ts. Standardgrensen er 10 MB,
    // og to kamerabilder fra telefon overskrider den slik at innsendingen feiler.
    proxyClientMaxBodySize: "50mb",
    workerThreads: false,
  },
  output: process.platform === "win32" ? undefined : "standalone",
};

export default withNextIntl(nextConfig);
