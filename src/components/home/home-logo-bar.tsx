import { listCustomerLogos } from "@/lib/customer-logos";

export function HomeLogoBar() {
  const logos = listCustomerLogos();
  if (logos.length === 0) return null;

  return (
    <section className="home-logo-bar border-y border-[#E2E1DA] bg-white" aria-label="Noen av dem som bruker Nova">
      <p className="home-logo-bar-caption px-4 pt-6 text-xs font-semibold uppercase tracking-[0.16em] text-[#5A665F]">
        Noen av dem som bruker Nova
      </p>
      <div className="home-logo-row px-6 pb-6 pt-4">
        {logos.map((logo) => (
          <img
            key={logo.src}
            src={logo.src}
            alt={logo.alt}
            className="h-9 w-auto max-w-[160px] object-contain opacity-70 grayscale"
          />
        ))}
      </div>
    </section>
  );
}
