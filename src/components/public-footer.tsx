import Link from "next/link";
import { Facebook, Linkedin } from "lucide-react";
import Image from "next/image";
import { SITE_CONFIG } from "@/lib/seo-config";

const PRODUCT = [
  { href: "/funksjoner", label: "Alle funksjoner" },
  { href: "/bransjer", label: "Bransjer" },
  { href: "/priser", label: "Priser" },
  { href: "/integrasjoner", label: "Integrasjoner" },
  { href: "/digital-hms-tavle", label: "Digital HMS-tavle" },
  { href: "/hms-system", label: "HMS-system" },
  { href: "/bedriftshelsetjeneste", label: "Bedriftshelsetjeneste" },
  { href: "/hms-kurs", label: "HMS-kurs" },
];

const RESOURCES = [
  { href: "/blogg", label: "HMS-blogg" },
  { href: "/hms-handbok", label: "HMS-håndbok" },
  { href: "/risikovurdering-mal", label: "Risikovurdering" },
  { href: "/vernerunde-guide", label: "Vernerunde" },
  { href: "/iso-9001-sjekkliste", label: "ISO 9001-sjekkliste" },
  { href: "/miljofyrtarn", label: "Miljøfyrtårn" },
  { href: "/hms-lover-regler", label: "HMS-lover og regler" },
  { href: "/hva-er-hms-nova", label: "Om HMS Nova" },
  { href: "/team", label: "Team" },
];

export function PublicFooter() {
  return (
    <footer className="bg-[#0F1C17] text-white">
      <div className="container mx-auto px-4 py-14">
        <div className="grid gap-10 md:grid-cols-4">
          <div>
            <Link href="/" className="inline-block rounded-2xl bg-[#F6F5F1] px-3 py-2">
              <Image src="/logo-nova.png" alt="HMS Nova" width={140} height={70} className="h-10 w-auto" style={{ width: "auto", height: "2.5rem" }} />
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/70">
              Internkontroll, kvalitet og personal i samme system. 300 kr/mnd eks. mva per bedrift, ubegrenset antall brukere.
            </p>
            <div className="mt-4 flex gap-3">
              <a
                href={SITE_CONFIG.socialMedia.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="text-white/70 hover:text-white"
                aria-label="HMS Nova på Facebook"
              >
                <Facebook className="h-5 w-5" />
              </a>
              <a
                href={SITE_CONFIG.socialMedia.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="text-white/70 hover:text-white"
                aria-label="HMS Nova på LinkedIn"
              >
                <Linkedin className="h-5 w-5" />
              </a>
            </div>
          </div>

          <div>
            <h2 className="text-sm font-semibold">Produkt</h2>
            <ul className="mt-4 space-y-2 text-sm">
              {PRODUCT.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-white/70 hover:text-white">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-semibold">Ressurser</h2>
            <ul className="mt-4 space-y-2 text-sm">
              {RESOURCES.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-white/70 hover:text-white">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-semibold">Kontakt</h2>
            <ul className="mt-4 space-y-2 text-sm text-white/70">
              <li>
                <span
                  dangerouslySetInnerHTML={{
                    __html: `<!--email_off--><a class="hover:text-white" href="mailto:${SITE_CONFIG.contactEmail}">${SITE_CONFIG.contactEmail}</a><!--/email_off-->`,
                  }}
                />
              </li>
              <li>
                <a href="tel:+4741874010" className="hover:text-white">
                  {SITE_CONFIG.contactPhone}
                </a>
              </li>
              <li>HMS Nova AS</li>
              <li>
                <Link href="/login" className="hover:text-white">
                  Logg inn
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-white/15 pt-6 text-sm text-white/60 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} HMS Nova AS</p>
          <div className="flex gap-5">
            <Link href="/personvern" className="hover:text-white">
              Personvern
            </Link>
            <Link href="/vilkar" className="hover:text-white">
              Vilkår
            </Link>
            <Link href="/cookies" className="hover:text-white">
              Cookies
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
