import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

const LOGO_EXTENSIONS = new Set([".png", ".svg", ".webp", ".jpg", ".jpeg"]);

// Forsiden viser bare logoer som er lagt inn her. Tenant-logoer bak /api/files/
// skal ikke publiseres. Bruken krever samtykke etter varemerkeloven § 4 og
// abonnementsavtalen § 13, og skal vise kundeforhold, ikke samarbeid.

export type CustomerLogo = {
  src: string;
  alt: string;
};

export function customerLogoAlt(filename: string): string {
  const base = filename.replace(/\.[^.]+$/, "");
  const cleaned = base
    .replace(/[-_]+/g, " ")
    .replace(/\b(logo|bokstaver|hovedlogo)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  const label = cleaned.length > 0 ? cleaned : "Kunde";
  return label.replace(/(^|\s)\p{L}/gu, (letter) => letter.toUpperCase());
}

export function customerLogosFromFilenames(files: string[]): CustomerLogo[] {
  return files
    .filter((file) => LOGO_EXTENSIONS.has(path.extname(file).toLowerCase()))
    .sort((left, right) => left.localeCompare(right, "nb"))
    .map((file) => ({
      src: `/kunder/${encodeURIComponent(file)}`,
      alt: customerLogoAlt(file),
    }));
}

export function listCustomerLogos(): CustomerLogo[] {
  const directory = path.join(process.cwd(), "public", "kunder");
  if (!existsSync(directory)) return [];

  return customerLogosFromFilenames(readdirSync(directory));
}
